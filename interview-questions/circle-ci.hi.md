[English](circle-ci.md) | [Hinglish](circle-ci.hinglish.md) | **हिंदी**

# CircleCI Interview Questions (हिंदी)

Scenario पर आधारित सवाल और उनके जवाब, basic से advanced तक। पहले [CircleCI guide](../circle-ci/README.hi.md) पढ़ लें।

> Limits और क़ीमतें CircleCI docs से हैं, **दिसंबर 2026** में जाँची गईं।

---

## Basic

<details>
<summary>

### Q1. `build` job `dist/` बनाता है, पर `deploy` job को वह नहीं मिलता। क्यों?

</summary>

**जवाब:** हर job **अपने नए container या VM** में चलता है, तो फ़ाइलें एक job से दूसरे में नहीं जातीं। पहले job में फ़ोल्डर को **workspace** में सेव करें और दूसरे में attach करें। Workflow में `requires: [build]` लगाएँ, क्योंकि job को सिर्फ़ अपने से पहले चले jobs का workspace दिखता है।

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

### Q2. Cache, workspace और artifact में क्या फ़र्क़ है?

</summary>

**जवाब:**
- **Cache:** pipelines के बीच समय बचाता है, जैसे `~/.npm`। इसके बिना भी job चलना चाहिए।
- **Workspace:** **उसी workflow** के अगले jobs को फ़ाइलें देता है, जैसे `dist/`।
- **Artifact:** फ़ाइल जिसे लोग बाद में खोलते या download करते हैं, जैसे coverage report। यह job के **Artifacts** tab में मिलती है।

</details>

<details>
<summary>

### Q3. आपने `production` नाम का context बनाया, पर deploy job में `$SSH_HOST` ख़ाली है। क्या जाँचेंगे?

</summary>

**जवाब:** पहले, क्या context workflow में **job से attach** है? सिर्फ़ बनाना काफ़ी नहीं।

```yaml
workflows:
  ci-cd:
    jobs:
      - deploy:
          context: [production]
```

फिर देखें कि variable का नाम बिल्कुल वही है। अगर job **unauthorized** दिखे, तो context पर restriction है (security group, project या expression) जो यह run पूरी नहीं करता।

</details>

<details>
<summary>

### Q4. `cimg/node` job में `docker build` `Cannot connect to the Docker daemon` से fail होता है। कैसे ठीक करेंगे?

</summary>

**जवाब:** `docker` executor आपका job **container के अंदर** चलाता है, और उसमें Docker engine नहीं होता। दो विकल्प हैं:

- Job में `setup_remote_docker` step जोड़ें।
- `machine` executor इस्तेमाल करें, जो Docker वाली पूरी VM है। Job ज़्यादातर containers build या run करता है तो यह आसान है।

</details>

---

## Intermediate

<details>
<summary>

### Q5. एक ख़राब cache सेव हो गया। आपने job ठीक कर दिया, पर पुरानी फ़ाइलें ही restore होती हैं। क्यों?

</summary>

**जवाब:** Caches **immutable** होते हैं। `save_cache` पहले से मौजूद key को छोड़ देता है, तो ख़राब cache कभी नहीं बदलता। उसे delete भी नहीं कर सकते। दोनों steps में **version prefix** बदलें, जैसे `npm-v1` से `npm-v2`:

```yaml
- restore_cache:
    keys:
      - npm-v2-{{ checksum "package-lock.json" }}
- run: npm ci
- save_cache:
    key: npm-v2-{{ checksum "package-lock.json" }}
    paths: [~/.npm]
```

पुराना cache अपने आप expire होता है, default में 15 दिन बाद।

</details>

<details>
<summary>

### Q6. Test job 20 मिनट लेता है। उसे 5 के क़रीब कैसे लाएँगे?

</summary>

**जवाब:** 4 containers पर चलाएँ और test फ़ाइलों को **timing के हिसाब से** बाँटें, ताकि सब containers लगभग एक साथ ख़त्म हों। यह उदाहरण Jest और `jest-junit` package इस्तेमाल करता है:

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

`store_test_results` अगले run के लिए CircleCI को timings देता है, तो पहला run संतुलित नहीं होगा। Credits कम नहीं होते: चारों containers का पैसा लगता है, और `npm ci` 4 बार चलता है।

</details>

<details>
<summary>

### Q7. एक job सिर्फ़ CircleCI में fail होता है, laptop पर pass। कैसे debug करेंगे?

</summary>

**जवाब:** **Rerun job with SSH** इस्तेमाल करें, मशीन से connect करें, और fail होने वाली command वहीं चलाएँ। Node version, environment variables और memory की तुलना करें।

मशीन connect होने के लिए 10 मिनट रुकती है, फिर Free plan पर 1 घंटे और paid plans पर 2 घंटे तक खुली रहती है। काम होने पर cancel कर दें।

जो connect करता है वह job के secrets पढ़ सकता है। Production contexts पर `not job.ssh.enabled` restriction लगाएँ।

</details>

<details>
<summary>

### Q8. आपके open source project पर forks से pull requests आते हैं। क्या उन builds को secrets देने चाहिए?

</summary>

**जवाब:** **नहीं।** कोई भी fork से PR खोलकर config या tests बदल सकता है और आपके secrets print कर सकता है या बाहर भेज सकता है। CircleCI में **Build forked pull requests** और **Pass secrets to builds from forked pull requests** दोनों default में बंद हैं।

सिर्फ़ पहला चालू करें। Forks पर lint और tests चलाएँ, publish और deploy merge के बाद।

</details>

<details>
<summary>

### Q9. टीम Free plan पर है। Workflow में 4 मिनट के 5 Docker `medium` jobs हैं। महीने में कितने runs मिलेंगे?

</summary>

**जवाब:** लगभग **150**। Docker `medium` job 10 credits प्रति मिनट लेता है:

```
5 jobs × 4 min × 10 credits = 200 credits per run
30,000 credits ÷ 200        = 150 runs per month
```

ज़्यादा runs के लिए cache इस्तेमाल करें, छोटे jobs को जोड़ें, **Auto-cancel redundant workflows** चालू करें, और lint जैसे हल्के jobs के लिए `small` (5 credits प्रति मिनट) आज़माएँ।

</details>

---

## Advanced

<details>
<summary>

### Q10. `main` पर एक मिनट के अंतर पर दो merges हुए, और दोनों एक साथ deploy हो रहे हैं। कैसे रोकेंगे?

</summary>

**जवाब:** **Serial group** लगाएँ। एक ही group नाम वाले jobs पूरी organization में एक समय पर एक चलते हैं। नई pipelines को प्राथमिकता मिलती है, और इंतज़ार कर रहे पुराने jobs छोड़ दिए जाते हैं।

```yaml
- deploy:
    requires: [build]
    serial-group: << pipeline.project.slug >>/deploy-production
```

**Auto-cancel redundant workflows** से यह हल नहीं होता, क्योंकि वह default branch की pipelines कभी cancel नहीं करता।

</details>

<details>
<summary>

### Q11. Security टीम कहती है: contexts में long-lived AWS keys नहीं। Deploy कैसे करेंगे?

</summary>

**जवाब:** **OIDC** इस्तेमाल करें। CircleCI job को एक signed token देता है जो एक घंटे तक valid है, और AWS उसके बदले temporary credentials देता है:

```yaml
- run: |
    aws sts assume-role-with-web-identity \
      --role-arn "$ROLE_ARN" \
      --role-session-name "circleci-$CIRCLE_BUILD_NUM" \
      --web-identity-token "$CIRCLE_OIDC_TOKEN_V3"
```

AWS में `https://oidc.circleci.com/org/<org-id>` को identity provider बनाएँ। फिर `sub` claim से role की **trust policy** एक project और branch तक सीमित करें। अगर यह सिर्फ़ organization जाँचे, तो उसका हर project यह role इस्तेमाल कर सकता है।

</details>

<details>
<summary>

### Q12. एक monorepo में बहुत सारी services हैं, और हर push पर सब build होती हैं। सिर्फ़ बदली हुई कैसे build करेंगे?

</summary>

**जवाब:** **Dynamic config** इस्तेमाल करें। एक छोटा setup config देखता है कि कौन से फ़ोल्डर बदले, फिर parameters के साथ असली config शुरू करता है:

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

`continue.yml` में हर workflow तभी चलता है `when` उसका parameter true हो। Shared code बदले तो उसे इस्तेमाल करने वाली सारी services के parameters सेट करें।

पुराने projects में **Enable dynamic config using setup workflows** चालू करें। 1 दिसंबर 2023 के बाद बने projects में यह पहले से चालू है।

</details>

---

## Quick Revision

| विषय | याद रखें |
|---|---|
| Free plan | महीने में 30,000 credits, job 1 घंटे तक |
| Docker `medium` | 10 credits प्रति मिनट |
| Cache | Overwrite नहीं होता, 15 दिन रहता है |
| Workspace | सिर्फ़ उसी workflow में, 15 दिन रहता है |
| Artifacts | 30 दिन रहते हैं |
| No output | 10 मिनट output न आए तो job रुक जाता है |
| Context | Workflow में job से attach करना ज़रूरी |
| Serial group | एक समय पर एक deploy |
| Orbs | पूरा version pin करें, जैसे `1.2.3` |
