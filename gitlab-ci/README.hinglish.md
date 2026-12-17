[English](README.md) | **Hinglish** | [हिंदी](README.hi.md)

# GitLab CI/CD for Node.js (Hinglish)

Ye guide simple bhasha me batati hai ki **GitLab CI/CD** se Node.js app ko kaise build, test, scan aur deploy karte hain.
Poori pipeline file hai [`.gitlab-ci.yml`](.gitlab-ci.yml). App, `Dockerfile` aur server wali files wahi hain jo [Integration Guide](../current-stable-cicd-tools/INTEGRATION_GUIDE.md) me hain.

---

## 1. GitLab CI/CD kya hai?

GitLab CI/CD ek tool hai jo **GitLab ke andar hi aata hai**. Jab aap code push karte ho, GitLab aapke repo ke root me rakhi `.gitlab-ci.yml` file padhta hai aur usme likhe steps chala deta hai.

Isko ek **factory line** samjho: code ek taraf se andar jaata hai, aur har station pe check hota hai (tests), inspect hota hai (security), pack hota hai (Docker image), aur ship hota hai (server pe deploy).

Kuch install karne ki zarurat nahi. GitLab.com free me shared **runners** deta hai (wo machines jo aapke jobs chalati hain).

---

## 2. Important Words (aasan bhasha me)

| Word | Matlab |
|------|--------|
| **Pipeline** | Poori factory line. Har push ya merge request pe ek pipeline chalti hai. |
| **Stage** | Jobs ka group. Stages **ek ke baad ek** chalte hain (`test` → `security` → `build` → `scan` → `deploy`). |
| **Job** | Ek kaam, jaise "tests chalao". **Same stage ke jobs ek saath** chalte hain. |
| **Runner** | Wo machine jo job chalati hai. GitLab free shared runners deta hai. |
| **Image** | Wo Docker image jiske andar job chalta hai, jaise `node:24-alpine`. |
| **Variables** | Settings aur secrets, jaise `SSH_HOST`. Ye **Settings → CI/CD → Variables** me daalte hain. |
| **Artifacts** | Wo files jo job baad ke liye save karta hai, jaise `coverage/` report. |
| **Cache** | Pipelines ke beech reuse hone wali files, taaki time bache, jaise npm cache. |
| **Rules** | Conditions jo decide karti hain job kab chalega, jaise "sirf `main` pe". |
| **Environment** | Jahan deploy karte ho (`production`). GitLab deploy history dikhata hai aur rollback karne deta hai. |

---

## 3. Pipeline kaise chalti hai

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../diagrams/svg/gitlab-pipeline-dark.svg">
  <img src="../diagrams/svg/gitlab-pipeline-light.svg" alt="GitLab pipeline: test aur security har MR aur main pe; build, scan aur deploy sirf main pe">
</picture>

<details>
<summary>Text version</summary>

```
push / merge request
        │
   ┌────▼────┐   ┌──────────┐   ┌───────┐   ┌──────┐   ┌────────┐
   │  test   │ → │ security │ → │ build │ → │ scan │ → │ deploy │
   │ lint    │   │ npm audit│   │ docker│   │trivy │   │ ssh +  │
   │ jest    │   │ gitleaks │   │ push  │   │      │   │ curl   │
   │ SAST    │   │          │   │       │   │      │   │        │
   └─────────┘   └──────────┘   └───────┘   └──────┘   └────────┘
   (har MR aur main pe)          (sirf main branch pe)
```

</details>

- **Merge request** pe: sirf `test` aur `security` chalte hain. Isse pata chalta hai ki code merge karne layak hai ya nahi.
- **main** pe: saare stages chalte hain aur app live ho jaata hai.
- Agar koi bhi job fail hua, to aage ke stages **nahi chalenge**. Toota hua code kabhi server tak nahi pahunchta.

---

## 4. Ek baar ka Setup

### Step 1: File add karo
[`.gitlab-ci.yml`](.gitlab-ci.yml) ko apne repo ke root me copy karo aur push karo. GitLab khud pipeline start kar dega.

### Step 2: CI/CD variables add karo
**Settings → CI/CD → Variables → Add variable** pe jao:

| Key | Type | Value | Protect | Mask |
|-----|------|-------|---------|------|
| `SSH_HOST` | Variable | Server ka IP | ✅ | — |
| `SSH_USER` | Variable | `deploy` | ✅ | — |
| `SSH_PRIVATE_KEY` | **File** | Poori private key (BEGIN/END lines ke saath) | ✅ | — |
| `APP_DOMAIN` | Variable | `app.example.com` | — | — |

> **Protected** variables sirf protected branches (jaise `main`) ko milte hain. Isliye koi random branch aapki SSH key chura nahi sakti.

Registry login details daalne ki **zarurat nahi**. GitLab har job ko `CI_REGISTRY`, `CI_REGISTRY_USER` aur `CI_REGISTRY_PASSWORD` khud deta hai.

### Step 3: `main` ko protect karo
**Settings → Repository → Protected branches**: `main` pe direct push ke liye **No one** select karo, sirf merge allowed ho.
**Settings → Merge requests**: **Pipelines must succeed** tick karo. Ab fail hone wala MR merge nahi hoga.

### Step 4: Server
[Integration Guide ka Stage 6](../current-stable-cicd-tools/INTEGRATION_GUIDE.md#stage-6-deploy-server-setup) follow karo. GitLab ke liye do changes:

1. `docker-compose.yml` me apni GitLab image use karo:
   ```yaml
   image: registry.gitlab.com/<group>/<project>:${IMAGE_TAG:-latest}
   ```
2. Agar project private hai, to ek **Deploy token** banao (**Settings → Repository → Deploy tokens**, scope `read_registry`) aur server pe ek baar login karo:
   ```bash
   echo <token> | docker login registry.gitlab.com -u <token-username> --password-stdin
   ```

---

## 5. Pipeline ko Job-by-Job samjho

### `workflow:rules`
```yaml
workflow:
  rules:
    - if: $CI_PIPELINE_SOURCE == "merge_request_event"
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
```
Pipeline sirf merge requests aur `main` ke liye chalegi. Isse feature branches pe double pipelines nahi bante.

### `test`
`npm ci` se packages install karta hai, phir lint, format check aur tests chalata hai. `cache` npm ka download folder save rakhta hai, taaki agli baar jaldi ho. `coverage/` folder **artifact** ke roop me save hota hai, jo job page se download kar sakte ho.

### `include: Jobs/SAST.gitlab-ci.yml`
GitLab ka free **SAST** (Static Application Security Testing). Ye aapka code padhta hai aur unsafe patterns dhoondhta hai, jaise SQL injection. GitHub ke CodeQL jaisa kaam karta hai.

### `npm-audit` aur `gitleaks`
- `npm audit` fail hota hai agar kisi package me **high** ya **critical** known bug hai.
- `gitleaks` **poori git history** (`GIT_DEPTH: 0`) me galti se commit hue passwords ya API keys dhoondhta hai.

Dono same stage me hain, isliye **ek saath** chalte hain.

### `build`
```yaml
image: docker:27
services: [docker:27-dind]
```
`dind` matlab "Docker-in-Docker": job ke bagal me ek chhota Docker engine chalta hai taaki `docker build` chal sake. Image pe **commit SHA** ka tag lagta hai, isliye har version ka unique naam hota hai. Phir image GitLab Container Registry (**Deploy → Container Registry**) me push hoti hai.

### `container-scan`
Trivy abhi push hui image download karta hai aur uske andar ke OS packages aur npm packages check karta hai. Agar koi HIGH ya CRITICAL bug mila jiska fix available hai, to job fail ho jaata hai aur **deploy nahi chalta**.

### `deploy`
1. `ssh` aur `curl` install karta hai.
2. Server pe SSH karta hai aur naye `IMAGE_TAG` ke saath `docker compose pull` + `up -d` chalata hai.
3. `https://APP_DOMAIN/health` call karta hai. Agar 5 try ke baad bhi app jawab nahi deta, to job fail hota hai aur aapko turant pata chal jaata hai.

`environment: production` se deploy **Operate → Environments** me dikhta hai. Wahan se **Rollback** click karke purana version wapas deploy kar sakte ho.

Deploy se pehle manual approve button chahiye? `when: manual` ko uncomment kar do.

---

## 6. Common Errors aur Fix

| Error | Kyun aaya | Fix |
|-------|-----------|-----|
| `Cannot connect to the Docker daemon` | `dind` service missing ya TLS mismatch | `services: [docker:27-dind]` aur `DOCKER_TLS_CERTDIR: "/certs"` rakho |
| `Load key ...: invalid format` | Key galat paste hui | Type **File** rakho, poori key paste karo, end me ek new line do |
| `Permission denied (publickey)` | Public key server pe nahi hai | `SSH_USER` ke `~/.ssh/authorized_keys` me add karo |
| Job me variable khaali hai | Variable **protected** hai par branch nahi | Branch protect karo, ya "Protect variable" untick karo |
| `npm ci` fail | `package-lock.json` missing | Local pe `npm install` chalao aur lock file commit karo |
| Trivy build fail karta hai | Base image ya package me vulnerability | Base image (`node:24-alpine`) ya package update karo, phir push karo |
| SAST jobs nahi dikh rahe | Supported files nahi mile | Repo me `.js` / `.ts` files honi chahiye |

---

## 7. GitHub Actions vs GitLab CI (Quick Map)

| GitHub Actions | GitLab CI |
|----------------|-----------|
| `.github/workflows/ci-cd.yml` | `.gitlab-ci.yml` |
| `jobs:` + `needs:` | `stages:` (order me chalte hain) + optional `needs:` |
| `runs-on: ubuntu-latest` | `image: node:24-alpine` |
| `uses: actions/checkout` | Automatic (GitLab khud clone karta hai) |
| Secrets & variables | Settings → CI/CD → Variables |
| GHCR + `GITHUB_TOKEN` | GitLab Registry + `CI_REGISTRY_PASSWORD` |
| CodeQL | SAST template |
| `if: github.ref == 'refs/heads/main'` | `rules: - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH` |
| `environment: production` | `environment: name: production` |

---

## 8. Checklist

- [ ] `.gitlab-ci.yml` repo ke root me hai
- [ ] Variables `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY` (File), `APP_DOMAIN` add ho gaye
- [ ] `main` protected hai aur "Pipelines must succeed" on hai
- [ ] Server pe Docker hai, `~/app/docker-compose.yml` GitLab image ko point karta hai
- [ ] Server pe deploy token se login ho gaya (private projects ke liye)
- [ ] `main` pe pehla push green hai aur `/health` jawab deta hai

---

**Practice:** [Interview questions aur answers](../interview-questions/gitlab-ci.hinglish.md)
