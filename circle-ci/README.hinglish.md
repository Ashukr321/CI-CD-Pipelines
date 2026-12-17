[English](README.md) | **Hinglish** | [हिंदी](README.hi.md)

# CircleCI for Node.js (Hinglish)

Ye guide simple bhasha me batati hai ki **CircleCI** se Node.js app ko kaise build, test, scan aur deploy karte hain.
Poori pipeline file hai [`.circleci/config.yml`](.circleci/config.yml). App, `Dockerfile` aur server wali files wahi hain jo [Integration Guide](../current-stable-cicd-tools/INTEGRATION_GUIDE.md) me hain.

---

## 1. CircleCI kya hai?

CircleCI ek **cloud CI/CD service** hai. Aap apna GitHub, GitLab ya Bitbucket repo connect karte ho, `.circleci/config.yml` naam ki file daalte ho, aur har push pe CircleCI usko apni machines pe chala deta hai.

Isko **kitchen kiraye pe lene** jaisa samjho: recipe aap laate ho (`config.yml`), chulha aur bartan CircleCI deta hai (machines, Docker, caching), aur paisa sirf utne time ka lagta hai jitna aap khana banate ho (credits). Free plan me har mahine kuch free credits milte hain, jo seekhne aur chhote projects ke liye kaafi hain.

**Log CircleCI kyun pasand karte hain:**
- Jaldi start, kuch install nahi karna
- Achha caching aur parallel jobs
- Manual **approval** step aasan
- GitHub, GitLab aur Bitbucket sab ke saath chalta hai

---

## 2. Important Words (aasan bhasha me)

| Word | Matlab |
|------|--------|
| **Pipeline** | Ek push ke liye jo kuch bhi chalta hai. |
| **Workflow** | Jobs ka order: kaun saath chalenge aur kaun dusron ka wait karega. |
| **Job** | Ek kaam, jaise "tests chalao". Har job ek **nayi, saaf machine** pe start hota hai. |
| **Step** | Job ke andar ek command, jaise `run: npm test`. |
| **Executor** | Job kis tarah ki machine pe chalega: `docker` (fast container) ya `machine` (poori VM). |
| **`cimg/node`** | CircleCI ki ready-made Node.js image. |
| **Orb** | Config ka reusable package (GitHub Action jaisa). Optional hai. |
| **Context** | Secrets ka naam wala group jo projects me share kar sakte ho, jaise `production`. |
| **`requires`** | "Pehle in jobs ke pass hone ka wait karo." |
| **`filters`** | Job sirf kuch branches pe chalao, jaise `main`. |
| **Approval job** | Aisa job jo workflow ko tab tak rokta hai jab tak koi **Approve** click na kare. |
| **Cache** | Pipelines ke beech save hone wali files (jaise `~/.npm`) taaki build jaldi ho. |
| **Artifacts** | Job se save hui files (jaise `coverage/`) jo UI me khol sakte ho. |

---

## 3. Pipeline kaise chalti hai

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../diagrams/svg/circleci-workflow-dark.svg">
  <img src="../diagrams/svg/circleci-workflow-light.svg" alt="CircleCI workflow: test, audit aur gitleaks har branch pe parallel chalte hain; phir build, Approve aur deploy sirf main pe">
</picture>

<details>
<summary>Text version</summary>

```
                 ┌──────────┐
            ┌──► │   test   │ ──┐
            │    └──────────┘   │
 git push ──┼──► │  audit   │ ──┼──► build ──► [Approve] ──► deploy
            │    └──────────┘   │   (docker,     (button)    (ssh +
            └──► │ gitleaks │ ──┘    trivy,                   curl)
                 └──────────┘        push)
   (har branch pe, parallel me)      (sirf main branch pe)
```

</details>

- `test`, `audit` aur `gitleaks` **ek saath** start hote hain, isliye result jaldi milta hai.
- `build` teeno ka wait karta hai (`requires`).
- `main` pe workflow **approve-deploy** pe ruk jaata hai. CircleCI UI me **Approve** click karo, phir `deploy` chalega.

---

## 4. Ek baar ka Setup

### Step 1: Repo connect karo
1. [circleci.com](https://circleci.com) pe GitHub (ya GitLab/Bitbucket) se sign in karo.
2. Apne repo ke saamne **Projects → Set Up Project** click karo.
3. **"I already have a config"** choose karo, branch `main`.

### Step 2: Config add karo
[`.circleci/`](.circleci/) folder ko apne repo ke root me copy karo. Path bilkul `.circleci/config.yml` hona chahiye. Phir `build` job me `IMAGE` edit karo.

### Step 3: Contexts banao (secrets)
**Organization Settings → Contexts → Create Context**:

| Context | Variable | Value |
|---------|----------|-------|
| `ghcr` | `GHCR_USER` | Aapka GitHub username |
| `ghcr` | `GHCR_TOKEN` | GitHub PAT (`write:packages` ke saath) |
| `production` | `SSH_HOST` | Server ka IP |
| `production` | `SSH_USER` | `deploy` |
| `production` | `APP_DOMAIN` | `app.example.com` |

> `production` context pe **security groups** laga sakte ho, taaki sirf kuch log hi deploy job chala (aur approve kar) sakein.

### Step 4: SSH key add karo
1. **Project Settings → SSH Keys → Additional SSH Keys → Add SSH Key**.
2. Hostname: server ka IP. **Private** key paste karo.
3. CircleCI jo **fingerprint** dikhata hai (`SHA256:` se start hota hai) use copy karke `deploy` job ke `add_ssh_keys` me paste karo.

Iski **public** key server pe deploy user ke `~/.ssh/authorized_keys` me honi chahiye.

### Step 5: Server
[Integration Guide ka Stage 6](../current-stable-cicd-tools/INTEGRATION_GUIDE.md#stage-6-deploy-server-setup) follow karo. `docker-compose.yml` ki image config ke `IMAGE` se match honi chahiye.

### Step 6: GitHub pe `main` protect karo
Merge se pehle CircleCI checks (`ci/circleci: test`, `ci/circleci: audit`, `ci/circleci: gitleaks`) pass hona required karo.

---

## 5. Config ko Block-by-Block samjho

### `version: 2.1`
Modern features on karta hai: executors, orbs, reusable commands. Hamesha `2.1` use karo.

### `executors`
```yaml
node:  docker:  - image: cimg/node:lts          # fast container
vm:    machine: image: ubuntu-2404:current      # Docker wali poori VM
```
`node` npm jobs ke liye halka container hai. `vm` poori Linux VM hai, jo tab chahiye jab job `docker build` ya `docker run` chalata hai.

### `test` job
1. `checkout` aapka code download karta hai.
2. `restore_cache` `~/.npm` wapas laata hai agar `package-lock.json` change nahi hua.
3. `npm ci`, phir `save_cache` agli baar ke liye `~/.npm` save karta hai.
4. Lint, format check aur tests.
5. `store_artifacts` `coverage/` save karta hai. Job ke **Artifacts** tab me dekh sakte ho.

### `audit` aur `gitleaks` jobs
- `npm audit` packages me **high** ya **critical** known bug pe fail hota hai.
- Gitleaks VM pe Docker me chalta hai aur poori git history me leak hue secrets dhoondhta hai.

### `build` job
- Image build karta hai `$CIRCLE_SHA1` tag ke saath (commit ID, CircleCI deta hai).
- Pehle **Trivy** scan karta hai. HIGH/CRITICAL problem mili to job fail, aur image **kabhi push nahi hoti**.
- `ghcr` context ke secrets se GHCR me login karke `:sha` aur `:latest` push karta hai.

### `deploy` job
- `add_ssh_keys` fingerprint se server key load karta hai.
- Server pe SSH, nayi image pull, app restart.
- `/health` URL pe `curl`, 5 baar retry. Fail hua to job red.

### `workflows`
```yaml
- build:
    requires: [test, audit, gitleaks]   # saare checks ka wait
    context: [ghcr]                     # registry secrets do
    filters: pipeline.git.branch == "main"
- approve-deploy:
    type: approval                      # click ke liye ruko
- deploy:
    requires: [approve-deploy]
    context: [production]
```
Bina click ke auto-deploy chahiye? `approve-deploy` job hata do aur `deploy` me `requires: [build]` kar do.

**Rollback:** koi purani pipeline kholo aur **Rerun workflow from start** click karo, ya SSH karke `IMAGE_TAG=<old-sha> docker compose up -d app` chalao.

---

## 6. Common Errors aur Fix

| Error | Kyun aaya | Fix |
|-------|-----------|-----|
| `Config does not conform to schema` | YAML galti (indentation) | Local pe `circleci config validate` chalao, ya in-app config editor use karo |
| `Cannot connect to the Docker daemon` | Job `node` (docker) executor use kar raha hai | Docker jobs ke liye `vm` (machine) executor use karo |
| `Permission denied (publickey)` | Galat fingerprint, ya public key server pe nahi | `add_ssh_keys` me fingerprint aur server pe `authorized_keys` check karo |
| Deploy me variable khaali | Context attach nahi hua | `workflows` me job pe `context: [production]` lagao |
| `docker push` pe `unauthorized` | Token me `write:packages` nahi, ya image naam lowercase nahi | Naya PAT banao, aur `IMAGE` lowercase rakho |
| Cache kabhi hit nahi hota | `package-lock.json` commit nahi hua | Lock file commit karo |
| Build/deploy kabhi nahi chalta | `main` ke alawa koi branch push ki | Ye normal hai; sirf `main` build aur deploy karta hai |
| Credits khatam | Free plan ki monthly limit khatam | Reset ka wait karo, ya machine jobs kam karo |

---

## 7. GitHub Actions vs CircleCI (Quick Map)

| GitHub Actions | CircleCI |
|----------------|----------|
| `.github/workflows/ci-cd.yml` | `.circleci/config.yml` |
| `runs-on: ubuntu-latest` | `executor` (`docker` ya `machine`) |
| `uses: actions/checkout` | `- checkout` |
| `actions/cache` / `setup-node cache` | `restore_cache` / `save_cache` |
| `actions/upload-artifact` | `store_artifacts` |
| `needs: [test]` | `requires: [test]` |
| `if: github.ref == 'refs/heads/main'` | `filters: pipeline.git.branch == "main"` |
| Secrets & variables | Contexts / Project env vars |
| `environment` reviewers | `type: approval` job |
| `${{ github.sha }}` | `$CIRCLE_SHA1` |
| Marketplace actions | Orbs |

---

## 8. Checklist

- [ ] CircleCI me repo connect hua
- [ ] `.circleci/config.yml` repo me hai, `IMAGE` edit hua
- [ ] Contexts `ghcr` aur `production` saare variables ke saath bane
- [ ] SSH key add hui, fingerprint `deploy` job me paste hua
- [ ] Server ready hai, `docker-compose.yml` same image use karta hai
- [ ] GitHub pe `main` ke liye CircleCI checks required hain
- [ ] `main` pe pehla push green hai, approval click hua, aur `/health` jawab deta hai

---

**Practice:** [Interview questions aur answers](../interview-questions/circle-ci.hinglish.md)
