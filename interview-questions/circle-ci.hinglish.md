[English](circle-ci.md) | **Hinglish** | [हिंदी](circle-ci.hi.md)

# CircleCI Interview Questions (Hinglish)

Scenario-based questions aur unke answers, basic se advanced tak. Pehle [CircleCI guide](../circle-ci/README.hinglish.md) padh lo.

> Limits aur prices CircleCI docs se hain, **December 2026** me check kiye gaye.

---

## Basic

<details>
<summary>

### Q1. `build` job `dist/` banata hai, par `deploy` job ko wo nahi milta. Kyun?

</summary>

**Answer:** Har job **apne naye container ya VM** me chalta hai, to files ek job se doosre me nahi jaati. Pehle job me folder ko **workspace** me save karo aur doosre me attach karo. Workflow me `requires: [build]` lagao, kyunki job ko sirf apne se pehle chale jobs ka workspace dikhta hai.

```yaml
jobs:
  build:
    executor: node
    steps:
      - checkout
      - run: npm ci && npm run build
      - persist_to_workspace:
          root: .
          paths: [dist]
  deploy:
    executor: node
    steps:
      - attach_workspace:
          at: .
      - run: ls dist/
```

</details>

<details>
<summary>

### Q2. Cache, workspace aur artifact me kya farak hai?

</summary>

**Answer:**
- **Cache:** pipelines ke beech time bachata hai, jaise `~/.npm`. Iske bina bhi job chalna chahiye.
- **Workspace:** **usi workflow** ke agle jobs ko files deta hai, jaise `dist/`.
- **Artifact:** file jo log baad me kholte ya download karte hain, jaise coverage report. Ye job ke **Artifacts** tab me milti hai.

</details>

<details>
<summary>

### Q3. Aapne `production` naam ka context banaya, par deploy job me `$SSH_HOST` khaali hai. Kya check karoge?

</summary>

**Answer:** Pehle, kya context workflow me **job se attach** hai? Sirf banana kaafi nahi.

```yaml
workflows:
  ci-cd:
    jobs:
      - deploy:
          context: [production]
```

Phir dekho ki variable ka naam bilkul same hai. Agar job **unauthorized** dikhe, to context pe restriction hai (security group, project ya expression) jo ye run poori nahi karta.

</details>

<details>
<summary>

### Q4. `cimg/node` job me `docker build` `Cannot connect to the Docker daemon` se fail hota hai. Kaise theek karoge?

</summary>

**Answer:** `docker` executor aapka job **container ke andar** chalata hai, aur usme Docker engine nahi hota. Do options hain:

- Job me `setup_remote_docker` step add karo.
- `machine` executor use karo, jo Docker wali poori VM hai. Job zyada containers build ya run karta hai to ye aasan hai.

</details>

---

## Intermediate

<details>
<summary>

### Q5. Ek kharab cache save ho gaya. Aapne job theek kar diya, par purani files hi restore hoti hain. Kyun?

</summary>

**Answer:** Caches **immutable** hote hain. `save_cache` pehle se maujood key ko skip karta hai, to kharab cache kabhi replace nahi hota. Use delete bhi nahi kar sakte. Dono steps me **version prefix** badlo, jaise `npm-v1` se `npm-v2`:

```yaml
- restore_cache:
    keys:
      - npm-v2-{{ checksum "package-lock.json" }}
- run: npm ci
- save_cache:
    key: npm-v2-{{ checksum "package-lock.json" }}
    paths: [~/.npm]
```

Purana cache apne aap expire hota hai, default me 15 din baad.

</details>

<details>
<summary>

### Q6. Test job 20 minute leta hai. Use 5 ke kareeb kaise laoge?

</summary>

**Answer:** 4 containers pe chalao aur test files ko **timing ke hisaab se** baanto, taaki sab containers lagbhag ek saath khatam hon. Ye example Jest aur `jest-junit` package use karta hai:

```yaml
test:
  executor: node
  parallelism: 4
  environment:
    JEST_JUNIT_ADD_FILE_ATTRIBUTE: "true"
  steps:
    - checkout
    - run: npm ci
    - run: |
        circleci tests glob "tests/**/*.test.js" | circleci tests run \
          --command="xargs npx jest --ci --reporters=default --reporters=jest-junit" \
          --split-by=timings
    - store_test_results:
        path: junit.xml
```

`store_test_results` agle run ke liye CircleCI ko timings deta hai, to pehla run balanced nahi hoga. Credits kam nahi hote: charo containers ka paisa lagta hai, aur `npm ci` 4 baar chalta hai.

</details>

<details>
<summary>

### Q7. Ek job sirf CircleCI me fail hota hai, laptop pe pass. Kaise debug karoge?

</summary>

**Answer:** **Rerun job with SSH** use karo, machine se connect karo, aur fail hone wali command wahin chalao. Node version, environment variables aur memory compare karo.

Machine connect hone ke liye 10 minute rukti hai, phir Free plan pe 1 ghante aur paid plans pe 2 ghante tak khuli rehti hai. Kaam hone pe cancel kar do.

Jo connect karta hai wo job ke secrets padh sakta hai. Production contexts pe `not job.ssh.enabled` restriction lagao.

</details>

<details>
<summary>

### Q8. Aapke open source project pe forks se pull requests aate hain. Kya un builds ko secrets dene chahiye?

</summary>

**Answer:** **Nahi.** Koi bhi fork se PR khol kar config ya tests badal sakta hai aur aapke secrets print ya bahar bhej sakta hai. CircleCI me **Build forked pull requests** aur **Pass secrets to builds from forked pull requests** dono default me off hain.

Sirf pehla on karo. Forks pe lint aur tests chalao, publish aur deploy merge ke baad.

</details>

<details>
<summary>

### Q9. Team Free plan pe hai. Workflow me 4 minute ke 5 Docker `medium` jobs hain. Mahine me kitne runs milenge?

</summary>

**Answer:** Lagbhag **150**. Docker `medium` job 10 credits per minute leta hai:

```
5 jobs × 4 min × 10 credits = 200 credits per run
30,000 credits ÷ 200        = 150 runs per month
```

Zyada runs ke liye cache use karo, chhote jobs ko jodo, **Auto-cancel redundant workflows** on karo, aur lint jaise halke jobs ke liye `small` (5 credits per minute) try karo.

</details>

---

## Advanced

<details>
<summary>

### Q10. `main` pe ek minute ke gap me do merges hue, aur dono ek saath deploy ho rahe hain. Kaise rokoge?

</summary>

**Answer:** **Serial group** lagao. Same group naam wale jobs poori organization me ek time pe ek chalte hain. Nayi pipelines ko priority milti hai, aur wait kar rahe purane jobs skip ho jaate hain.

```yaml
- deploy:
    requires: [build]
    serial-group: << pipeline.project.slug >>/deploy-production
```

**Auto-cancel redundant workflows** se ye solve nahi hota, kyunki wo default branch ki pipelines kabhi cancel nahi karta.

</details>

<details>
<summary>

### Q11. Security team bolti hai: contexts me long-lived AWS keys nahi. Deploy kaise karoge?

</summary>

**Answer:** **OIDC** use karo. CircleCI job ko ek signed token deta hai jo ek ghante tak valid hai, aur AWS uske badle temporary credentials deta hai:

```yaml
- run: |
    aws sts assume-role-with-web-identity \
      --role-arn "$ROLE_ARN" \
      --role-session-name "circleci-$CIRCLE_BUILD_NUM" \
      --web-identity-token "$CIRCLE_OIDC_TOKEN_V3"
```

AWS me `https://oidc.circleci.com/org/<org-id>` ko identity provider banao. Phir `sub` claim se role ki **trust policy** ek project aur branch tak limit karo. Agar ye sirf organization check kare, to uska har project ye role use kar sakta hai.

</details>

<details>
<summary>

### Q12. Ek monorepo me bahut saari services hain, aur har push pe sab build hoti hain. Sirf badli hui kaise build karoge?

</summary>

**Answer:** **Dynamic config** use karo. Ek chhota setup config dekhta hai ki kaun se folders badle, phir parameters ke saath asli config start karta hai:

```yaml
version: 2.1
setup: true
orbs:
  path-filtering: circleci/path-filtering@x.y.z   # pin a real version
workflows:
  choose:
    jobs:
      - path-filtering/filter:
          base-revision: main
          config-path: .circleci/continue.yml
          mapping: |
            services/api/.* run-api true
            services/web/.* run-web true
```

`continue.yml` me har workflow tabhi chalta hai `when` uska parameter true ho. Shared code badle to use karne wali saari services ke parameters set karo.

Purane projects me **Enable dynamic config using setup workflows** on karo. 1 December 2023 ke baad bane projects me ye pehle se on hai.

</details>

---

## Quick Revision

| Topic | Yaad rakho |
|---|---|
| Free plan | Mahine me 30,000 credits, job 1 ghante tak |
| Docker `medium` | 10 credits per minute |
| Cache | Overwrite nahi hota, 15 din rehta hai |
| Workspace | Sirf usi workflow me, 15 din rehta hai |
| Artifacts | 30 din rehte hain |
| No output | 10 minute output na aaye to job ruk jaata hai |
| Context | Workflow me job se attach karna zaruri |
| Serial group | Ek time pe ek deploy |
| Orbs | Poora version pin karo, jaise `1.2.3` |
