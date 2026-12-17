[English](README.md) | [Hinglish](README.hinglish.md) | **हिंदी**

# Node.js के लिए Jenkins CI/CD (हिंदी)

यह गाइड आसान भाषा में बताती है कि **Jenkins** से Node.js ऐप को कैसे build, test, scan और deploy करते हैं।
पूरी pipeline फ़ाइल है [`Jenkinsfile`](Jenkinsfile)। ऐप, `Dockerfile` और सर्वर वाली फ़ाइलें वही हैं जो [Integration Guide](../current-stable-cicd-tools/INTEGRATION_GUIDE.md) में हैं।

---

## 1. Jenkins क्या है?

Jenkins एक मुफ़्त, open-source **automation server** है। GitHub Actions या GitLab CI की तरह यह **आपके लिए host नहीं होता**: इसे आपको अपने सर्वर (या Docker container) पर ख़ुद install और manage करना पड़ता है।

Jenkins को एक **रोबोट कर्मचारी** समझिए जिसे आपने काम पर रखा है। आप उसे एक to-do list देते हैं (`Jenkinsfile`), और जब भी code push होता है, वह उस list को फ़ॉलो करता है: test, scan, build, deploy।

**लोग आज भी Jenkins क्यों इस्तेमाल करते हैं:**
- पूरा control: आपकी मशीन पर चलता है, किसी भी Git host के साथ काम करता है (GitHub, GitLab, Bitbucket)
- 1,800+ plugins
- प्रति-मिनट का बिल नहीं

**कीमत:** install, update, backup और security सब आपको ख़ुद करना पड़ता है।

---

## 2. ज़रूरी शब्द (आसान भाषा में)

| शब्द | मतलब |
|------|------|
| **Controller** | मुख्य Jenkins सर्वर जिसमें web UI होता है। यह काम की योजना बनाता है। |
| **Agent** (node) | वह मशीन जो काम चलाती है। Controller ख़ुद भी हो सकता है या कोई दूसरा सर्वर। |
| **Jenkinsfile** | To-do list, Groovy में लिखी, आपके repo में रखी। |
| **Pipeline** | Code से deploy तक के सारे steps। |
| **Stage** | नाम वाला block, जैसे `Test` या `Deploy`। UI में एक box की तरह दिखता है। |
| **Step** | Stage के अंदर एक command, जैसे `sh 'npm test'`। |
| **Declarative** | आसान, व्यवस्थित Jenkinsfile style (`pipeline { ... }`)। यही इस्तेमाल करें। |
| **Multibranch Pipeline** | एक job type जो हर branch में `Jenkinsfile` ढूँढकर build करता है। |
| **Credentials** | Passwords और keys के लिए Jenkins की सुरक्षित तिजोरी। Jobs इन्हें **ID** से पढ़ते हैं। |
| **Plugin** | Add-on जो Jenkins को नया feature देता है (Docker, SSH, Git...)। |
| **Webhook** | हर push पर GitHub/GitLab Jenkins को संदेश भेजता है, ताकि build तुरंत शुरू हो। |

---

## 3. Pipeline कैसे चलती है

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../diagrams/svg/jenkins-pipeline-dark.svg">
  <img src="../diagrams/svg/jenkins-pipeline-light.svg" alt="Jenkins pipeline: git push webhook controller तक जाता है, agent हर branch पर Test और Security चलाता है, फिर सिर्फ़ main पर Build & Push और Deploy">
</picture>

<details>
<summary>टेक्स्ट रूप</summary>

```
git push ──webhook──► Jenkins controller ──► agent Jenkinsfile चलाता है
                                              │
   ┌──────┐   ┌────────────────────┐   ┌──────────────────┐   ┌────────┐
   │ Test │ → │ Security (parallel)│ → │ Build & Push     │ → │ Deploy │
   │ lint │   │ npm audit │gitleaks│   │ docker build     │   │ ssh +  │
   │ jest │   │                    │   │ trivy scan, push │   │ curl   │
   └──────┘   └────────────────────┘   └──────────────────┘   └────────┘
   (हर branch पर)                      (सिर्फ़ main branch पर)
```

</details>

अगर कोई stage fail हुआ, तो Jenkins रुक जाता है और build को लाल (red) दिखाता है। आगे के stages नहीं चलते।

---

## 4. Jenkins install करें (Docker से, आसान तरीका)

इसे अपने CI सर्वर पर चलाएँ। अलग सर्वर सबसे अच्छा है, पर सीखने के लिए ऐप सर्वर भी चलेगा:

```bash
docker network create jenkins
docker volume create jenkins_home

docker run -d --name jenkins --restart unless-stopped \
  -p 8080:8080 -p 50000:50000 \
  -v jenkins_home:/var/jenkins_home \
  -v /var/run/docker.sock:/var/run/docker.sock \
  jenkins/jenkins:lts-jdk21
```

Jenkinsfile `docker` commands चलाता है, इसलिए Jenkins container को Docker CLI और socket का access चाहिए:

```bash
docker exec -u root jenkins bash -c "apt-get update && apt-get install -y docker.io curl openssh-client"
docker exec -u root jenkins bash -c "groupadd -f -g $(stat -c %g /var/run/docker.sock) dockerhost && usermod -aG dockerhost jenkins"
docker restart jenkins
```

> Jenkins को Docker socket देना उस मशीन का root access देने जैसा है। सिर्फ़ भरोसेमंद लोग ही Jenkinsfile बदल सकें।

`http://<server-ip>:8080` खोलें, फिर पहला password निकालें:

```bash
docker exec jenkins cat /var/jenkins_home/secrets/initialAdminPassword
```

**Install suggested plugins** चुनें, फिर अपना admin user बनाएँ।

---

## 5. एक बार का सेटअप

### Step 1: Plugins install करें
**Manage Jenkins → Plugins → Available** में जाकर install करें:
- **Docker Pipeline** (`agent { docker { ... } }` के लिए)
- **SSH Agent** (`sshagent` के लिए)
- **GitHub** या **GitLab** plugin (webhooks के लिए)

Pipeline, Git और Credentials Binding suggested plugins के साथ आ जाते हैं।

### Step 2: Credentials जोड़ें
**Manage Jenkins → Credentials → System → Global credentials → Add Credentials**:

| ID | Kind | Value |
|----|------|-------|
| `registry-creds` | Username with password | GitHub username + Personal Access Token (`write:packages` के साथ) |
| `deploy-ssh-key` | SSH Username with private key | Username `deploy` + private key |
| `github-creds` | Username with password | GitHub username + PAT (`repo` scope, private repo clone के लिए) |

**ID** बिल्कुल Jenkinsfile जैसी होनी चाहिए।

### Step 3: Job बनाएँ
1. **New Item → Multibranch Pipeline** → नाम दें `my-node-app`।
2. **Branch Sources → Add source → GitHub**, `github-creds` चुनें, repo URL paste करें।
3. **Build Configuration:** by Jenkinsfile, Script Path `Jenkinsfile`।
4. Save करें। Jenkins repo scan करके हर branch का build शुरू कर देगा।

### Step 4: Webhook (ताकि push पर build शुरू हो)
GitHub में: **Repo → Settings → Webhooks → Add webhook**
- Payload URL: `http://<jenkins-host>:8080/github-webhook/`
- Content type: `application/json`, event: **Just the push event**

### Step 5: `environment` block बदलें
[`Jenkinsfile`](Jenkinsfile) खोलें और अपना `IMAGE`, `APP_DOMAIN`, `SSH_HOST` और `SSH_USER` डालें।

### Step 6: सर्वर
[Integration Guide का Stage 6](../current-stable-cicd-tools/INTEGRATION_GUIDE.md#stage-6-deploy-server-setup) फ़ॉलो करें। `docker-compose.yml` की image Jenkinsfile के `IMAGE` से मेल खानी चाहिए।

---

## 6. Jenkinsfile को Block-दर-Block समझें

### `agent any`
किसी भी ख़ाली agent पर चलाएँ। कुछ stages अपना Docker agent इस्तेमाल करते हैं।

### `options`
- `timestamps()`: हर log line में समय जोड़ता है।
- `timeout(30 min)`: अटका हुआ build बंद कर देता है।
- `disableConcurrentBuilds()`: दो deploy कभी एक साथ नहीं चलेंगे।
- `buildDiscarder`: सिर्फ़ आख़िरी 20 builds रखता है, ताकि disk न भरे।

### `environment`
Values जिन्हें हर stage `$NAME` से पढ़ सकता है। `npm_config_cache` npm को workspace की ओर भेजता है, क्योंकि Docker container `/.npm` में नहीं लिख सकता।

### `stage('Test')`
```groovy
agent { docker { image 'node:24-alpine'; reuseNode true } }
```
Steps एक **नए Node.js container के अंदर** चलते हैं, इसलिए agent पर Node install करने की ज़रूरत नहीं। `reuseNode true` वही workspace फ़ोल्डर रखता है। `coverage/` फ़ोल्डर archive होता है, जिसे build पेज से download कर सकते हैं।

### `stage('Security')` with `parallel`
`npm audit` और Gitleaks **साथ-साथ** चलते हैं ताकि समय बचे। Gitleaks एक Docker container की तरह चलता है जो repo फ़ोल्डर scan करता है।

### `stage('Build & Push Image')`
- `when { branch 'main' }`: सिर्फ़ `main` पर चलता है (Multibranch jobs में काम करता है)।
- Image build होती है, `$GIT_COMMIT` tag के साथ (यह variable Jenkins देता है)।
- **Trivy** उसे scan करता है। HIGH/CRITICAL समस्या मिली तो image push होने से **पहले** ही build fail।
- `withCredentials` registry login को सिर्फ़ इस block के लिए `REG_USER` / `REG_PASS` में डालता है। Logs में Jenkins इन्हें `****` दिखाता है।

### `stage('Deploy')`
- `sshagent` SSH key सिर्फ़ इस block के लिए load करता है।
- सर्वर पर SSH, नई image pull, ऐप restart।
- `/health` URL पर `curl`। 5 बार fail हुआ तो build red।
- Deploy से पहले **Proceed / Abort** बटन चाहिए तो `input message: ...` को uncomment करें।

### `post`
सारे stages के बाद चलता है: `success`, `failure`, `always`। Slack या email संदेश भेजने की अच्छी जगह।

**Rollback:** कोई पुराना green build खोलें, फिर **Replay** क्लिक करें (या SSH करके `IMAGE_TAG=<old-sha> docker compose up -d app` चलाएँ)।

---

## 7. आम Errors और उनके हल

| Error | कारण | हल |
|-------|------|-----|
| `docker: not found` | Jenkins container में Docker CLI नहीं है | ऊपर वाला `apt-get install docker.io` step चलाएँ |
| `permission denied ... docker.sock` | `jenkins` user socket के group में नहीं | `groupadd`/`usermod` step चलाएँ, फिर Jenkins restart करें |
| `Invalid agent type "docker"` | Docker Pipeline plugin नहीं है | **Docker Pipeline** install करें |
| `No such DSL method 'sshagent'` | SSH Agent plugin नहीं है | **SSH Agent** install करें |
| `npm ERR! EACCES ... /.npm` | npm cache path में लिखने की अनुमति नहीं | `npm_config_cache = "${WORKSPACE}/.npm"` रखें |
| `when { branch 'main' }` वाला stage हमेशा skip | Job सामान्य Pipeline है, Multibranch नहीं | **Multibranch Pipeline** job इस्तेमाल करें |
| `could not find credentials 'registry-creds'` | ID में typo | Credential ID बिल्कुल एक जैसी होनी चाहिए |
| Push पर build शुरू नहीं होता | Webhook Jenkins तक नहीं पहुँच रहा | GitHub में **Recent Deliveries** देखें; Jenkins internet से पहुँचने लायक होना चाहिए |

---

## 8. GitHub Actions बनाम Jenkins (तुलना)

| GitHub Actions | Jenkins |
|----------------|---------|
| GitHub host करता है | आप ख़ुद host करते हैं |
| `.github/workflows/ci-cd.yml` (YAML) | `Jenkinsfile` (Groovy) |
| `jobs:` | `stages { stage('...') { } }` |
| `runs-on: ubuntu-latest` | `agent any` / `agent { docker { ... } }` |
| `needs: [test]` | Stages default रूप से क्रम में चलते हैं |
| Jobs default रूप से parallel | `parallel { }` इस्तेमाल करें |
| `secrets.NAME` | `withCredentials` / `sshagent` + credential ID |
| `if: github.ref == 'refs/heads/main'` | `when { branch 'main' }` |
| `environment` reviewers | `input message: 'Deploy?'` |
| Marketplace actions | Plugins |

---

## 9. चेकलिस्ट

- [ ] Jenkins चल रहा है, admin user बना, suggested plugins install हुए
- [ ] Jenkins के अंदर Docker CLI काम करता है (`docker exec jenkins docker ps`)
- [ ] Plugins: Docker Pipeline, SSH Agent, GitHub/GitLab
- [ ] Credentials `registry-creds`, `deploy-ssh-key`, `github-creds` जोड़े गए
- [ ] Multibranch Pipeline job बना, webhook जोड़ा गया
- [ ] `environment` block में अपनी image, domain और सर्वर डाला
- [ ] `main` पर पहला push green है और `/health` जवाब देता है
