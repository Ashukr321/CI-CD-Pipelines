[English](README.md) | [Hinglish](README.hinglish.md) | **हिंदी**

# Node.js के लिए CircleCI (हिंदी)

यह गाइड आसान भाषा में बताती है कि **CircleCI** से Node.js ऐप को कैसे build, test, scan और deploy करते हैं।
पूरी pipeline फ़ाइल है [`.circleci/config.yml`](.circleci/config.yml)। ऐप, `Dockerfile` और सर्वर वाली फ़ाइलें वही हैं जो [Integration Guide](../current-stable-cicd-tools/INTEGRATION_GUIDE.md) में हैं।

---

## 1. CircleCI क्या है?

CircleCI एक **cloud CI/CD service** है। आप अपना GitHub, GitLab या Bitbucket repo जोड़ते हैं, `.circleci/config.yml` नाम की फ़ाइल डालते हैं, और हर push पर CircleCI उसे अपनी मशीनों पर चला देता है।

इसे **किराए की रसोई** जैसा समझिए: नुस्खा आप लाते हैं (`config.yml`), चूल्हा और बर्तन CircleCI देता है (मशीनें, Docker, caching), और पैसा सिर्फ़ उतने समय का लगता है जितनी देर आप खाना बनाते हैं (credits)। Free plan में हर महीने कुछ मुफ़्त credits मिलते हैं, जो सीखने और छोटे projects के लिए काफ़ी हैं।

**लोग CircleCI क्यों पसंद करते हैं:**
- जल्दी शुरुआत, कुछ install नहीं करना
- अच्छा caching और parallel jobs
- Manual **approval** step आसान
- GitHub, GitLab और Bitbucket सबके साथ चलता है

---

## 2. ज़रूरी शब्द (आसान भाषा में)

| शब्द | मतलब |
|------|------|
| **Pipeline** | एक push के लिए जो कुछ भी चलता है। |
| **Workflow** | Jobs का क्रम: कौन साथ चलेंगे और कौन दूसरों का इंतज़ार करेंगे। |
| **Job** | एक काम, जैसे "tests चलाओ"। हर job एक **नई, साफ़ मशीन** पर शुरू होता है। |
| **Step** | Job के अंदर एक command, जैसे `run: npm test`। |
| **Executor** | Job किस तरह की मशीन पर चलेगा: `docker` (तेज़ container) या `machine` (पूरी VM)। |
| **`cimg/node`** | CircleCI की तैयार Node.js image। |
| **Orb** | Config का दोबारा इस्तेमाल होने वाला package (GitHub Action जैसा)। वैकल्पिक है। |
| **Context** | Secrets का नाम वाला समूह जिसे projects में share कर सकते हैं, जैसे `production`। |
| **`requires`** | "पहले इन jobs के pass होने का इंतज़ार करो।" |
| **`filters`** | Job सिर्फ़ कुछ branches पर चलाओ, जैसे `main`। |
| **Approval job** | ऐसा job जो workflow को तब तक रोकता है जब तक कोई **Approve** क्लिक न करे। |
| **Cache** | Pipelines के बीच सेव होने वाली फ़ाइलें (जैसे `~/.npm`) ताकि build जल्दी हो। |
| **Artifacts** | Job से सेव हुई फ़ाइलें (जैसे `coverage/`) जिन्हें UI में खोल सकते हैं। |

---

## 3. Pipeline कैसे चलती है

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../diagrams/svg/circleci-workflow-dark.svg">
  <img src="../diagrams/svg/circleci-workflow-light.svg" alt="CircleCI workflow: test, audit और gitleaks हर branch पर साथ-साथ चलते हैं; फिर build, Approve और deploy सिर्फ़ main पर">
</picture>

<details>
<summary>टेक्स्ट रूप</summary>

```
                 ┌──────────┐
            ┌──► │   test   │ ──┐
            │    └──────────┘   │
 git push ──┼──► │  audit   │ ──┼──► build ──► [Approve] ──► deploy
            │    └──────────┘   │   (docker,     (button)    (ssh +
            └──► │ gitleaks │ ──┘    trivy,                   curl)
                 └──────────┘        push)
   (हर branch पर, साथ-साथ)            (सिर्फ़ main branch पर)
```

</details>

- `test`, `audit` और `gitleaks` **एक साथ** शुरू होते हैं, इसलिए नतीजा जल्दी मिलता है।
- `build` तीनों का इंतज़ार करता है (`requires`)।
- `main` पर workflow **approve-deploy** पर रुक जाता है। CircleCI UI में **Approve** क्लिक करें, फिर `deploy` चलेगा।

---

## 4. एक बार का सेटअप

### Step 1: Repo जोड़ें
1. [circleci.com](https://circleci.com) पर GitHub (या GitLab/Bitbucket) से sign in करें।
2. अपने repo के सामने **Projects → Set Up Project** क्लिक करें।
3. **"I already have a config"** चुनें, branch `main`।

### Step 2: Config जोड़ें
[`.circleci/`](.circleci/) फ़ोल्डर को अपने repo के root में copy करें। Path बिल्कुल `.circleci/config.yml` होना चाहिए। फिर `build` job में `IMAGE` बदलें।

### Step 3: Contexts बनाएँ (secrets)
**Organization Settings → Contexts → Create Context**:

| Context | Variable | Value |
|---------|----------|-------|
| `ghcr` | `GHCR_USER` | आपका GitHub username |
| `ghcr` | `GHCR_TOKEN` | GitHub PAT (`write:packages` के साथ) |
| `production` | `SSH_HOST` | सर्वर का IP |
| `production` | `SSH_USER` | `deploy` |
| `production` | `APP_DOMAIN` | `app.example.com` |

> `production` context पर **security groups** लगा सकते हैं, ताकि सिर्फ़ कुछ लोग ही deploy job चला (और approve कर) सकें।

### Step 4: SSH key जोड़ें
1. **Project Settings → SSH Keys → Additional SSH Keys → Add SSH Key**।
2. Hostname: सर्वर का IP। **Private** key paste करें।
3. CircleCI जो **fingerprint** दिखाता है (`SHA256:` से शुरू होता है) उसे copy करके `deploy` job के `add_ssh_keys` में paste करें।

इसकी **public** key सर्वर पर deploy user की `~/.ssh/authorized_keys` में होनी चाहिए।

### Step 5: सर्वर
[Integration Guide का Stage 6](../current-stable-cicd-tools/INTEGRATION_GUIDE.md#stage-6-deploy-server-setup) फ़ॉलो करें। `docker-compose.yml` की image config के `IMAGE` से मेल खानी चाहिए।

### Step 6: GitHub पर `main` को protect करें
Merge से पहले CircleCI checks (`ci/circleci: test`, `ci/circleci: audit`, `ci/circleci: gitleaks`) का pass होना ज़रूरी करें।

---

## 5. Config को Block-दर-Block समझें

### `version: 2.1`
आधुनिक features चालू करता है: executors, orbs, reusable commands। हमेशा `2.1` इस्तेमाल करें।

### `executors`
```yaml
node:  docker:  - image: cimg/node:lts          # तेज़ container
vm:    machine: image: ubuntu-2404:current      # Docker वाली पूरी VM
```
`node` npm jobs के लिए हल्का container है। `vm` पूरी Linux VM है, जो तब चाहिए जब job `docker build` या `docker run` चलाता है।

### `test` job
1. `checkout` आपका code download करता है।
2. `restore_cache` `~/.npm` वापस लाता है अगर `package-lock.json` नहीं बदली।
3. `npm ci`, फिर `save_cache` अगली बार के लिए `~/.npm` सेव करता है।
4. Lint, format check और tests।
5. `store_artifacts` `coverage/` सेव करता है। Job के **Artifacts** tab में देख सकते हैं।

### `audit` और `gitleaks` jobs
- `npm audit` packages में **high** या **critical** ज्ञात bug पर fail होता है।
- Gitleaks VM पर Docker में चलता है और पूरी git history में लीक हुए secrets ढूँढता है।

### `build` job
- Image build करता है `$CIRCLE_SHA1` tag के साथ (commit ID, CircleCI देता है)।
- पहले **Trivy** scan करता है। HIGH/CRITICAL समस्या मिली तो job fail, और image **कभी push नहीं होती**।
- `ghcr` context के secrets से GHCR में login करके `:sha` और `:latest` push करता है।

### `deploy` job
- `add_ssh_keys` fingerprint से सर्वर key load करता है।
- सर्वर पर SSH, नई image pull, ऐप restart।
- `/health` URL पर `curl`, 5 बार कोशिश। Fail हुआ तो job red।

### `workflows`
```yaml
- build:
    requires: [test, audit, gitleaks]   # सारे checks का इंतज़ार
    context: [ghcr]                     # registry secrets दें
    filters: pipeline.git.branch == "main"
- approve-deploy:
    type: approval                      # क्लिक के लिए रुको
- deploy:
    requires: [approve-deploy]
    context: [production]
```
बिना क्लिक के auto-deploy चाहिए? `approve-deploy` job हटा दें और `deploy` में `requires: [build]` कर दें।

**Rollback:** कोई पुरानी pipeline खोलें और **Rerun workflow from start** क्लिक करें, या SSH करके `IMAGE_TAG=<old-sha> docker compose up -d app` चलाएँ।

---

## 6. आम Errors और उनके हल

| Error | कारण | हल |
|-------|------|-----|
| `Config does not conform to schema` | YAML में गलती (indentation) | लोकल पर `circleci config validate` चलाएँ, या in-app config editor इस्तेमाल करें |
| `Cannot connect to the Docker daemon` | Job `node` (docker) executor इस्तेमाल कर रहा है | Docker jobs के लिए `vm` (machine) executor इस्तेमाल करें |
| `Permission denied (publickey)` | गलत fingerprint, या public key सर्वर पर नहीं | `add_ssh_keys` में fingerprint और सर्वर पर `authorized_keys` जाँचें |
| Deploy में variable खाली | Context नहीं जुड़ा | `workflows` में job पर `context: [production]` लगाएँ |
| `docker push` पर `unauthorized` | Token में `write:packages` नहीं, या image नाम lowercase नहीं | नया PAT बनाएँ, और `IMAGE` lowercase रखें |
| Cache कभी hit नहीं होता | `package-lock.json` commit नहीं हुई | Lock file commit करें |
| Build/deploy कभी नहीं चलता | `main` के अलावा कोई branch push की | यह सामान्य है; सिर्फ़ `main` build और deploy करता है |
| Credits ख़त्म | Free plan की मासिक सीमा ख़त्म | Reset का इंतज़ार करें, या machine jobs कम करें |

---

## 7. GitHub Actions बनाम CircleCI (तुलना)

| GitHub Actions | CircleCI |
|----------------|----------|
| `.github/workflows/ci-cd.yml` | `.circleci/config.yml` |
| `runs-on: ubuntu-latest` | `executor` (`docker` या `machine`) |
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

## 8. चेकलिस्ट

- [ ] CircleCI में repo जुड़ गया
- [ ] `.circleci/config.yml` repo में है, `IMAGE` बदल दिया
- [ ] Contexts `ghcr` और `production` सारे variables के साथ बने
- [ ] SSH key जोड़ी, fingerprint `deploy` job में paste किया
- [ ] सर्वर तैयार है, `docker-compose.yml` वही image इस्तेमाल करता है
- [ ] GitHub पर `main` के लिए CircleCI checks ज़रूरी हैं
- [ ] `main` पर पहला push green है, approval क्लिक हुआ, और `/health` जवाब देता है

---

**अभ्यास:** [Interview questions और जवाब](../interview-questions/circle-ci.hi.md)
