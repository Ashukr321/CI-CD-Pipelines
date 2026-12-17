[English](README.md) | **Hinglish** | [हिंदी](README.hi.md)

# Jenkins CI/CD for Node.js (Hinglish)

Ye guide simple bhasha me batati hai ki **Jenkins** se Node.js app ko kaise build, test, scan aur deploy karte hain.
Poori pipeline file hai [`Jenkinsfile`](Jenkinsfile). App, `Dockerfile` aur server wali files wahi hain jo [Integration Guide](../current-stable-cicd-tools/INTEGRATION_GUIDE.md) me hain.

---

## 1. Jenkins kya hai?

Jenkins ek free, open-source **automation server** hai. GitHub Actions ya GitLab CI ki tarah ye **aapke liye host nahi hota**: isko aapko apne server (ya Docker container) pe khud install aur manage karna padta hai.

Jenkins ko ek **robot worker** samjho jise aapne kaam pe rakha hai. Aap use ek to-do list dete ho (`Jenkinsfile`), aur jab bhi code push hota hai, wo list follow karta hai: test, scan, build, deploy.

**Log aaj bhi Jenkins kyun use karte hain:**
- Full control: aapki machine pe chalta hai, kisi bhi Git host ke saath kaam karta hai (GitHub, GitLab, Bitbucket)
- 1,800+ plugins
- Per-minute ka bill nahi

**Kimat:** install, update, backup aur security sab aapko khud karna padta hai.

---

## 2. Important Words (aasan bhasha me)

| Word | Matlab |
|------|--------|
| **Controller** | Main Jenkins server jisme web UI hota hai. Ye kaam plan karta hai. |
| **Agent** (node) | Wo machine jo kaam chalati hai. Controller khud bhi ho sakta hai ya koi dusra server. |
| **Jenkinsfile** | To-do list, Groovy me likhi, aapke repo me rakhi. |
| **Pipeline** | Code se deploy tak ke saare steps. |
| **Stage** | Naam wala block, jaise `Test` ya `Deploy`. UI me ek box ki tarah dikhta hai. |
| **Step** | Stage ke andar ek command, jaise `sh 'npm test'`. |
| **Declarative** | Simple, structured Jenkinsfile style (`pipeline { ... }`). Yahi use karo. |
| **Multibranch Pipeline** | Ek job type jo har branch me `Jenkinsfile` dhoondh ke build karta hai. |
| **Credentials** | Passwords aur keys ke liye Jenkins ka safe locker. Jobs inhe **ID** se padhte hain. |
| **Plugin** | Add-on jo Jenkins ko naya feature deta hai (Docker, SSH, Git...). |
| **Webhook** | Har push pe GitHub/GitLab Jenkins ko message bhejta hai, taaki build turant start ho. |

---

## 3. Pipeline kaise chalti hai

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../diagrams/svg/jenkins-pipeline-dark.svg">
  <img src="../diagrams/svg/jenkins-pipeline-light.svg" alt="Jenkins pipeline: git push webhook controller tak jaata hai, agent har branch pe Test aur Security chalata hai, phir sirf main pe Build & Push aur Deploy">
</picture>

<details>
<summary>Text version</summary>

```
git push ──webhook──► Jenkins controller ──► agent Jenkinsfile chalata hai
                                              │
   ┌──────┐   ┌────────────────────┐   ┌──────────────────┐   ┌────────┐
   │ Test │ → │ Security (parallel)│ → │ Build & Push     │ → │ Deploy │
   │ lint │   │ npm audit │gitleaks│   │ docker build     │   │ ssh +  │
   │ jest │   │                    │   │ trivy scan, push │   │ curl   │
   └──────┘   └────────────────────┘   └──────────────────┘   └────────┘
   (har branch pe)                     (sirf main branch pe)
```

</details>

Agar koi stage fail hua, Jenkins ruk jaata hai aur build ko red mark karta hai. Aage ke stages nahi chalte.

---

## 4. Jenkins install karo (Docker se, aasan tareeka)

Ye apne CI server pe chalao. Alag server best hai, par seekhne ke liye app server bhi chalega:

```bash
docker network create jenkins
docker volume create jenkins_home

docker run -d --name jenkins --restart unless-stopped \
  -p 8080:8080 -p 50000:50000 \
  -v jenkins_home:/var/jenkins_home \
  -v /var/run/docker.sock:/var/run/docker.sock \
  jenkins/jenkins:lts-jdk21
```

Jenkinsfile `docker` commands chalata hai, isliye Jenkins container ko Docker CLI aur socket ka access chahiye:

```bash
docker exec -u root jenkins bash -c "apt-get update && apt-get install -y docker.io curl openssh-client"
docker exec -u root jenkins bash -c "groupadd -f -g $(stat -c %g /var/run/docker.sock) dockerhost && usermod -aG dockerhost jenkins"
docker restart jenkins
```

> Jenkins ko Docker socket dena matlab us machine ka root access dena. Sirf trusted log hi Jenkinsfile change kar paayein.

`http://<server-ip>:8080` kholo, phir pehla password nikalo:

```bash
docker exec jenkins cat /var/jenkins_home/secrets/initialAdminPassword
```

**Install suggested plugins** choose karo, phir apna admin user banao.

---

## 5. Ek baar ka Setup

### Step 1: Plugins install karo
**Manage Jenkins → Plugins → Available** me jaake install karo:
- **Docker Pipeline** (`agent { docker { ... } }` ke liye)
- **SSH Agent** (`sshagent` ke liye)
- **GitHub** ya **GitLab** plugin (webhooks ke liye)

Pipeline, Git aur Credentials Binding suggested plugins ke saath aa jaate hain.

### Step 2: Credentials add karo
**Manage Jenkins → Credentials → System → Global credentials → Add Credentials**:

| ID | Kind | Value |
|----|------|-------|
| `registry-creds` | Username with password | GitHub username + Personal Access Token (`write:packages` ke saath) |
| `deploy-ssh-key` | SSH Username with private key | Username `deploy` + private key |
| `github-creds` | Username with password | GitHub username + PAT (`repo` scope, private repo clone ke liye) |

**ID** bilkul Jenkinsfile jaisi honi chahiye.

### Step 3: Job banao
1. **New Item → Multibranch Pipeline** → naam do `my-node-app`.
2. **Branch Sources → Add source → GitHub**, `github-creds` select karo, repo URL paste karo.
3. **Build Configuration:** by Jenkinsfile, Script Path `Jenkinsfile`.
4. Save karo. Jenkins repo scan karke har branch ka build start kar dega.

### Step 4: Webhook (taaki push pe build start ho)
GitHub me: **Repo → Settings → Webhooks → Add webhook**
- Payload URL: `http://<jenkins-host>:8080/github-webhook/`
- Content type: `application/json`, event: **Just the push event**

### Step 5: `environment` block edit karo
[`Jenkinsfile`](Jenkinsfile) kholo aur apna `IMAGE`, `APP_DOMAIN`, `SSH_HOST` aur `SSH_USER` daalo.

### Step 6: Server
[Integration Guide ka Stage 6](../current-stable-cicd-tools/INTEGRATION_GUIDE.md#stage-6-deploy-server-setup) follow karo. `docker-compose.yml` ki image Jenkinsfile ke `IMAGE` se match honi chahiye.

---

## 6. Jenkinsfile ko Block-by-Block samjho

### `agent any`
Kisi bhi free agent pe chalao. Kuch stages apna Docker agent use karte hain.

### `options`
- `timestamps()`: har log line me time jodta hai.
- `timeout(30 min)`: atka hua build band kar deta hai.
- `disableConcurrentBuilds()`: do deploy kabhi ek saath nahi chalenge.
- `buildDiscarder`: sirf last 20 builds rakhta hai, taaki disk full na ho.

### `environment`
Values jo har stage `$NAME` se padh sakta hai. `npm_config_cache` npm ko workspace pe point karta hai, kyunki Docker container `/.npm` me likh nahi sakta.

### `stage('Test')`
```groovy
agent { docker { image 'node:24-alpine'; reuseNode true } }
```
Steps ek **fresh Node.js container ke andar** chalte hain, isliye agent pe Node install karne ki zarurat nahi. `reuseNode true` same workspace folder rakhta hai. `coverage/` folder archive hota hai, jo build page se download kar sakte ho.

### `stage('Security')` with `parallel`
`npm audit` aur Gitleaks **ek saath** chalte hain taaki time bache. Gitleaks ek Docker container ki tarah chalta hai jo repo folder scan karta hai.

### `stage('Build & Push Image')`
- `when { branch 'main' }`: sirf `main` pe chalta hai (Multibranch jobs me kaam karta hai).
- Image build hoti hai, `$GIT_COMMIT` tag ke saath (ye variable Jenkins deta hai).
- **Trivy** usko scan karta hai. HIGH/CRITICAL problem mili to image push hone se **pehle** hi build fail.
- `withCredentials` registry login ko sirf is block ke liye `REG_USER` / `REG_PASS` me daalta hai. Logs me Jenkins inhe `****` dikhata hai.

### `stage('Deploy')`
- `sshagent` SSH key sirf is block ke liye load karta hai.
- Server pe SSH, nayi image pull, app restart.
- `/health` URL pe `curl`. 5 baar fail hua to build red.
- Deploy se pehle **Proceed / Abort** button chahiye to `input message: ...` uncomment karo.

### `post`
Saare stages ke baad chalta hai: `success`, `failure`, `always`. Slack ya email message bhejne ki achhi jagah.

**Rollback:** koi purana green build kholo, phir **Replay** click karo (ya SSH karke `IMAGE_TAG=<old-sha> docker compose up -d app` chalao).

---

## 7. Common Errors aur Fix

| Error | Kyun aaya | Fix |
|-------|-----------|-----|
| `docker: not found` | Jenkins container me Docker CLI nahi hai | Upar wala `apt-get install docker.io` step chalao |
| `permission denied ... docker.sock` | `jenkins` user socket ke group me nahi | `groupadd`/`usermod` step chalao, phir Jenkins restart karo |
| `Invalid agent type "docker"` | Docker Pipeline plugin nahi hai | **Docker Pipeline** install karo |
| `No such DSL method 'sshagent'` | SSH Agent plugin nahi hai | **SSH Agent** install karo |
| `npm ERR! EACCES ... /.npm` | npm cache path writable nahi | `npm_config_cache = "${WORKSPACE}/.npm"` rakho |
| `when { branch 'main' }` wala stage hamesha skip | Job normal Pipeline hai, Multibranch nahi | **Multibranch Pipeline** job use karo |
| `could not find credentials 'registry-creds'` | ID me typo | Credential ID bilkul same honi chahiye |
| Push pe build start nahi hota | Webhook Jenkins tak nahi pahunch raha | GitHub me **Recent Deliveries** check karo; Jenkins internet se reachable hona chahiye |

---

## 8. GitHub Actions vs Jenkins (Quick Map)

| GitHub Actions | Jenkins |
|----------------|---------|
| GitHub host karta hai | Aap khud host karte ho |
| `.github/workflows/ci-cd.yml` (YAML) | `Jenkinsfile` (Groovy) |
| `jobs:` | `stages { stage('...') { } }` |
| `runs-on: ubuntu-latest` | `agent any` / `agent { docker { ... } }` |
| `needs: [test]` | Stages default me order se chalte hain |
| Jobs default me parallel | `parallel { }` use karo |
| `secrets.NAME` | `withCredentials` / `sshagent` + credential ID |
| `if: github.ref == 'refs/heads/main'` | `when { branch 'main' }` |
| `environment` reviewers | `input message: 'Deploy?'` |
| Marketplace actions | Plugins |

---

## 9. Checklist

- [ ] Jenkins chal raha hai, admin user bana, suggested plugins install hue
- [ ] Jenkins ke andar Docker CLI kaam karta hai (`docker exec jenkins docker ps`)
- [ ] Plugins: Docker Pipeline, SSH Agent, GitHub/GitLab
- [ ] Credentials `registry-creds`, `deploy-ssh-key`, `github-creds` add hue
- [ ] Multibranch Pipeline job bana, webhook add hua
- [ ] `environment` block me apni image, domain aur server daala
- [ ] `main` pe pehla push green hai aur `/health` jawab deta hai
