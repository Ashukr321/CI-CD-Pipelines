[English](README.md) | [Hinglish](README.hinglish.md) | **हिंदी**

# Node.js के लिए GitLab CI/CD (हिंदी)

यह गाइड आसान भाषा में बताती है कि **GitLab CI/CD** से Node.js ऐप को कैसे build, test, scan और deploy करते हैं।
पूरी pipeline फ़ाइल है [`.gitlab-ci.yml`](.gitlab-ci.yml)। ऐप, `Dockerfile` और सर्वर वाली फ़ाइलें वही हैं जो [Integration Guide](../current-stable-cicd-tools/INTEGRATION_GUIDE.md) में हैं।

---

## 1. GitLab CI/CD क्या है?

GitLab CI/CD एक टूल है जो **GitLab के अंदर ही आता है**। जब आप code push करते हैं, GitLab आपके repo के root में रखी `.gitlab-ci.yml` फ़ाइल पढ़ता है और उसमें लिखे steps चला देता है।

इसे एक **फ़ैक्टरी लाइन** समझिए: code एक तरफ़ से अंदर जाता है, और हर स्टेशन पर उसकी जाँच होती है (tests), निरीक्षण होता है (security), पैक होता है (Docker image), और भेजा जाता है (सर्वर पर deploy)।

कुछ भी install करने की ज़रूरत नहीं है। GitLab.com मुफ़्त में shared **runners** देता है (वे मशीनें जो आपके jobs चलाती हैं)।

---

## 2. ज़रूरी शब्द (आसान भाषा में)

| शब्द | मतलब |
|------|------|
| **Pipeline** | पूरी फ़ैक्टरी लाइन। हर push या merge request पर एक pipeline चलती है। |
| **Stage** | Jobs का समूह। Stages **एक के बाद एक** चलते हैं (`test` → `security` → `build` → `scan` → `deploy`)। |
| **Job** | एक काम, जैसे "tests चलाओ"। **एक ही stage के jobs साथ-साथ** चलते हैं। |
| **Runner** | वह मशीन जो job चलाती है। GitLab मुफ़्त shared runners देता है। |
| **Image** | वह Docker image जिसके अंदर job चलता है, जैसे `node:24-alpine`। |
| **Variables** | सेटिंग्स और secrets, जैसे `SSH_HOST`। इन्हें **Settings → CI/CD → Variables** में डालते हैं। |
| **Artifacts** | वे फ़ाइलें जो job बाद के लिए सेव करता है, जैसे `coverage/` रिपोर्ट। |
| **Cache** | Pipelines के बीच दोबारा इस्तेमाल होने वाली फ़ाइलें, ताकि समय बचे, जैसे npm cache। |
| **Rules** | शर्तें जो तय करती हैं कि job कब चलेगा, जैसे "सिर्फ़ `main` पर"। |
| **Environment** | जहाँ आप deploy करते हैं (`production`)। GitLab deploy का इतिहास दिखाता है और rollback करने देता है। |

---

## 3. Pipeline कैसे चलती है

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../diagrams/svg/gitlab-pipeline-dark.svg">
  <img src="../diagrams/svg/gitlab-pipeline-light.svg" alt="GitLab pipeline: test और security हर MR और main पर; build, scan और deploy सिर्फ़ main पर">
</picture>

<details>
<summary>टेक्स्ट रूप</summary>

```
push / merge request
        │
   ┌────▼────┐   ┌──────────┐   ┌───────┐   ┌──────┐   ┌────────┐
   │  test   │ → │ security │ → │ build │ → │ scan │ → │ deploy │
   │ lint    │   │ npm audit│   │ docker│   │trivy │   │ ssh +  │
   │ jest    │   │ gitleaks │   │ push  │   │      │   │ curl   │
   │ SAST    │   │          │   │       │   │      │   │        │
   └─────────┘   └──────────┘   └───────┘   └──────┘   └────────┘
   (हर MR और main पर)             (सिर्फ़ main branch पर)
```

</details>

- **Merge request** पर: सिर्फ़ `test` और `security` चलते हैं। इससे पता चलता है कि code merge करने लायक है या नहीं।
- **main** पर: सारे stages चलते हैं और ऐप live हो जाता है।
- अगर कोई भी job fail हुआ, तो आगे के stages **नहीं चलेंगे**। टूटा हुआ code कभी सर्वर तक नहीं पहुँचता।

---

## 4. एक बार का सेटअप

### Step 1: फ़ाइल जोड़ें
[`.gitlab-ci.yml`](.gitlab-ci.yml) को अपने repo के root में copy करें और push करें। GitLab अपने आप pipeline शुरू कर देगा।

### Step 2: CI/CD variables जोड़ें
**Settings → CI/CD → Variables → Add variable** पर जाएँ:

| Key | Type | Value | Protect | Mask |
|-----|------|-------|---------|------|
| `SSH_HOST` | Variable | सर्वर का IP | ✅ | — |
| `SSH_USER` | Variable | `deploy` | ✅ | — |
| `SSH_PRIVATE_KEY` | **File** | पूरी private key (BEGIN/END lines के साथ) | ✅ | — |
| `APP_DOMAIN` | Variable | `app.example.com` | — | — |

> **Protected** variables सिर्फ़ protected branches (जैसे `main`) को मिलते हैं। इसलिए कोई भी दूसरी branch आपकी SSH key नहीं चुरा सकती।

Registry login की जानकारी डालने की **ज़रूरत नहीं** है। GitLab हर job को `CI_REGISTRY`, `CI_REGISTRY_USER` और `CI_REGISTRY_PASSWORD` अपने आप देता है।

### Step 3: `main` को protect करें
**Settings → Repository → Protected branches**: `main` पर सीधे push के लिए **No one** चुनें, सिर्फ़ merge की अनुमति हो।
**Settings → Merge requests**: **Pipelines must succeed** पर टिक करें। अब fail होने वाला MR merge नहीं होगा।

### Step 4: सर्वर
[Integration Guide का Stage 6](../current-stable-cicd-tools/INTEGRATION_GUIDE.md#stage-6-deploy-server-setup) फ़ॉलो करें। GitLab के लिए दो बदलाव:

1. `docker-compose.yml` में अपनी GitLab image इस्तेमाल करें:
   ```yaml
   image: registry.gitlab.com/<group>/<project>:${IMAGE_TAG:-latest}
   ```
2. अगर project private है, तो एक **Deploy token** बनाएँ (**Settings → Repository → Deploy tokens**, scope `read_registry`) और सर्वर पर एक बार login करें:
   ```bash
   echo <token> | docker login registry.gitlab.com -u <token-username> --password-stdin
   ```

---

## 5. Pipeline को Job-दर-Job समझें

### `workflow:rules`
```yaml
workflow:
  rules:
    - if: $CI_PIPELINE_SOURCE == "merge_request_event"
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
```
Pipeline सिर्फ़ merge requests और `main` के लिए चलेगी। इससे feature branches पर दोहरी pipelines नहीं बनतीं।

### `test`
`npm ci` से packages install करता है, फिर lint, format check और tests चलाता है। `cache` npm का download फ़ोल्डर सेव रखता है, ताकि अगली बार जल्दी हो। `coverage/` फ़ोल्डर **artifact** के रूप में सेव होता है, जिसे job पेज से download कर सकते हैं।

### `include: Jobs/SAST.gitlab-ci.yml`
GitLab का मुफ़्त **SAST** (Static Application Security Testing)। यह आपका code पढ़ता है और असुरक्षित patterns ढूँढता है, जैसे SQL injection। यह GitHub के CodeQL जैसा काम करता है।

### `npm-audit` और `gitleaks`
- `npm audit` fail होता है अगर किसी package में **high** या **critical** ज्ञात bug है।
- `gitleaks` **पूरी git history** (`GIT_DEPTH: 0`) में गलती से commit हुए passwords या API keys ढूँढता है।

दोनों एक ही stage में हैं, इसलिए **साथ-साथ** चलते हैं।

### `build`
```yaml
image: docker:27
services: [docker:27-dind]
```
`dind` यानी "Docker-in-Docker": job के बगल में एक छोटा Docker engine चलता है ताकि `docker build` चल सके। Image पर **commit SHA** का tag लगता है, इसलिए हर version का अलग नाम होता है। फिर image GitLab Container Registry (**Deploy → Container Registry**) में push होती है।

### `container-scan`
Trivy अभी push हुई image download करता है और उसके अंदर के OS packages और npm packages जाँचता है। अगर कोई HIGH या CRITICAL bug मिला जिसका fix उपलब्ध है, तो job fail हो जाता है और **deploy नहीं चलता**।

### `deploy`
1. `ssh` और `curl` install करता है।
2. सर्वर पर SSH करता है और नए `IMAGE_TAG` के साथ `docker compose pull` + `up -d` चलाता है।
3. `https://APP_DOMAIN/health` को call करता है। अगर 5 कोशिशों के बाद भी ऐप जवाब नहीं देता, तो job fail होता है और आपको तुरंत पता चल जाता है।

`environment: production` से deploy **Operate → Environments** में दिखता है। वहाँ से **Rollback** क्लिक करके पुराना version दोबारा deploy कर सकते हैं।

Deploy से पहले manual approve बटन चाहिए? `when: manual` को uncomment कर दें।

---

## 6. आम Errors और उनके हल

| Error | कारण | हल |
|-------|------|-----|
| `Cannot connect to the Docker daemon` | `dind` service नहीं है या TLS mismatch | `services: [docker:27-dind]` और `DOCKER_TLS_CERTDIR: "/certs"` रखें |
| `Load key ...: invalid format` | Key गलत paste हुई | Type **File** रखें, पूरी key paste करें, आख़िर में एक नई line दें |
| `Permission denied (publickey)` | Public key सर्वर पर नहीं है | `SSH_USER` की `~/.ssh/authorized_keys` में जोड़ें |
| Job में variable खाली है | Variable **protected** है पर branch नहीं | Branch को protect करें, या "Protect variable" हटाएँ |
| `npm ci` fail | `package-lock.json` नहीं है | लोकल पर `npm install` चलाएँ और lock file commit करें |
| Trivy build fail करता है | Base image या package में vulnerability | Base image (`node:24-alpine`) या package update करें, फिर push करें |
| SAST jobs नहीं दिख रहे | Supported फ़ाइलें नहीं मिलीं | Repo में `.js` / `.ts` फ़ाइलें होनी चाहिए |

---

## 7. GitHub Actions बनाम GitLab CI (तुलना)

| GitHub Actions | GitLab CI |
|----------------|-----------|
| `.github/workflows/ci-cd.yml` | `.gitlab-ci.yml` |
| `jobs:` + `needs:` | `stages:` (क्रम से चलते हैं) + वैकल्पिक `needs:` |
| `runs-on: ubuntu-latest` | `image: node:24-alpine` |
| `uses: actions/checkout` | अपने आप (GitLab ख़ुद clone करता है) |
| Secrets & variables | Settings → CI/CD → Variables |
| GHCR + `GITHUB_TOKEN` | GitLab Registry + `CI_REGISTRY_PASSWORD` |
| CodeQL | SAST template |
| `if: github.ref == 'refs/heads/main'` | `rules: - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH` |
| `environment: production` | `environment: name: production` |

---

## 8. चेकलिस्ट

- [ ] `.gitlab-ci.yml` repo के root में है
- [ ] Variables `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY` (File), `APP_DOMAIN` जोड़ दिए
- [ ] `main` protected है और "Pipelines must succeed" चालू है
- [ ] सर्वर पर Docker है, `~/app/docker-compose.yml` GitLab image की ओर इशारा करता है
- [ ] सर्वर पर deploy token से login हो गया (private projects के लिए)
- [ ] `main` पर पहला push green है और `/health` जवाब देता है

---

**अभ्यास:** [Interview questions और जवाब](../interview-questions/gitlab-ci.hi.md)
