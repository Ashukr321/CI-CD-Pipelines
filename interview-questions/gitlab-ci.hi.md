[English](gitlab-ci.md) | [Hinglish](gitlab-ci.hinglish.md) | **हिंदी**

# GitLab CI Interview Questions (हिंदी)

Scenario पर आधारित सवाल और उनके जवाब, basic से advanced तक। पहले [GitLab CI guide](../gitlab-ci/README.hi.md) पढ़ लें।

> Limits और क़ीमतें GitLab docs से हैं, **दिसंबर 2026** में जाँची गईं।

---

## Basic

<details>
<summary>

### Q1. `build` job `dist/` बनाता है, पर `deploy` job को वह नहीं मिलता। क्यों?

</summary>

**जवाब:** हर job **repo की नई copy** से शुरू होता है, तो बनी हुई फ़ाइलें चली जाती हैं। फ़ोल्डर को **artifact** बनाकर सेव करें। बाद वाले stages के jobs पहले के stages के artifacts **अपने आप** download कर लेते हैं।

```yaml
build:
  stage: build
  script:
    - npm ci
    - npm run build
  artifacts:
    paths: [dist/]
    expire_in: 3 days

deploy:
  stage: deploy
  script:
    - ls dist/   # already here
```

</details>

<details>
<summary>

### Q2. `coverage/` report रखनी है, और `npm ci` भी तेज़ करना है। Artifacts या cache?

</summary>

**जवाब:** `coverage/` **artifact** है: एक नतीजा जिसे देखना है या दूसरे job को देना है। `.npm/` फ़ोल्डर **cache** है: यह सिर्फ़ समय बचाता है, और ख़ाली हो तब भी job चलना चाहिए।

Cache key में `package-lock.json` इस्तेमाल करें, ताकि cache तभी बदले जब packages बदलें।

</details>

<details>
<summary>

### Q3. `$SSH_PRIVATE_KEY` `main` पर चलता है, पर feature branch पर ख़ाली है। क्यों?

</summary>

**जवाब:** Variable **protected** है, तो उसे सिर्फ़ **protected branches और tags** की pipelines पढ़ सकती हैं। Production key के लिए यह सही है, इसलिए protection न हटाएँ। Deploy job सिर्फ़ `main` पर चलाएँ, और test environments के लिए अलग variable बनाएँ।

</details>

<details>
<summary>

### Q4. Open merge request वाली branch पर हर push से दो pipelines चलती हैं। कैसे ठीक करेंगे?

</summary>

**जवाब:** एक **branch pipeline** है और दूसरी **merge request pipeline**। `workflow:rules` से branch pipeline को छोड़ दें जब merge request open हो:

```yaml
workflow:
  rules:
    - if: $CI_PIPELINE_SOURCE == "merge_request_event"
    - if: $CI_COMMIT_BRANCH && $CI_OPEN_MERGE_REQUESTS
      when: never
    - if: $CI_COMMIT_BRANCH
```

</details>

---

## Intermediate

<details>
<summary>

### Q5. `lint` 1 मिनट लेता है और `test` 10, दोनों एक ही stage में। `build` को सिर्फ़ `lint` चाहिए, पर वह दोनों का इंतज़ार करता है। क्या करेंगे?

</summary>

**जवाब:** Default में stage तभी शुरू होता है जब पिछला **पूरा** stage pass हो जाए। `needs` से job अपनी सूची वाले jobs ख़त्म होते ही शुरू हो जाता है:

```yaml
build:
  stage: build
  needs: [lint]
  script: npm run build
```

दो चीज़ें बदलती हैं: `build` अब **सिर्फ़ `needs` वाले jobs** के artifacts download करता है, और `test` बाद में fail हो तब भी `build` चल सकता है। `deploy` को `test` का इंतज़ार करने दें।

</details>

<details>
<summary>

### Q6. Cache `main` पर चलता है, पर feature branches पर jobs अक्सर ख़ाली cache से शुरू होते हैं। क्यों?

</summary>

**जवाब:** ये तीन चीज़ें जाँचें:
1. **Protected और unprotected branches cache साझा नहीं करतीं**, यह default है।
2. **Cache key** में branch का नाम है, तो हर branch का अलग cache बनता है। `key: files: [package-lock.json]` इस्तेमाल करें।
3. Jobs **अलग runners** पर चलते हैं। हर runner अपना cache रखता है, जब तक distributed caching सेट न हो, जैसे S3 पर।

Protected वाला बँटवारा रहने दें। यह feature branch को `main` के cache में ग़लत फ़ाइलें डालने से रोकता है।

</details>

<details>
<summary>

### Q7. आपने manual deploy job जोड़ा, और अब pipeline "blocked" रहती है। क्यों?

</summary>

**जवाब:** **`rules` के अंदर** `when: manual` का default `allow_failure: false` होता है, तो pipeline click का इंतज़ार करती है। `rules` के बाहर default `true` है, और pipeline इंतज़ार नहीं करती।

Job वैकल्पिक है तो ख़ुद सेट करें:

```yaml
deploy:
  stage: deploy
  script: ./deploy.sh
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
      when: manual
      allow_failure: true   # optional job, does not block
```

अगर बाद के stages को approval का इंतज़ार करना ही चाहिए, तो blocking सही है।

</details>

<details>
<summary>

### Q8. `docker build` `Cannot connect to the Docker daemon` से fail होता है। क्या जाँचेंगे?

</summary>

**जवाब:**
1. Job में `docker:dind` **service** है? `docker` image में सिर्फ़ client होता है।
2. `DOCKER_TLS_CERTDIR: "/certs"` सेट है?
3. अपने runner पर **privileged mode** चालू है? Docker-in-Docker को यह चाहिए। GitLab के hosted Linux runners में यह पहले से है।

Privileged mode job और host के बीच की सुरक्षा कमज़ोर करता है। यह मंज़ूर नहीं तो **rootless BuildKit** या **Buildah** से build करें, इन्हें Docker daemon नहीं चाहिए।

</details>

<details>
<summary>

### Q9. एक private project दिन में 20 pipelines चलाता है। हर एक में 4 मिनट के 5 jobs हैं। क्या Free plan काफ़ी है?

</summary>

**जवाब:** **नहीं।** 20 × 5 × 4 = **400 मिनट रोज़**, और Free plan **महीने** में 400 compute minutes देता है। पहले ही दिन ख़त्म। Parallel jobs से फ़ायदा नहीं, क्योंकि हर job के मिनट गिने जाते हैं। Medium Linux runner **दोगुना** गिनता है।

- `rules:changes` से jobs तभी चलाएँ जब उनकी फ़ाइलें बदलें।
- `interruptible: true` लगाएँ, ताकि नया push पुरानी pipeline cancel कर दे।
- Cache इस्तेमाल करें।
- अपना runner इस्तेमाल करें। उसके jobs compute minutes नहीं लेते।

</details>

---

## Advanced

<details>
<summary>

### Q10. दो merge requests एक मिनट के अंतर पर merge हुए, और production पर पुराना version रह गया। क्यों, और कैसे रोकेंगे?

</summary>

**जवाब:** दोनों pipelines ने एक साथ deploy किया, और पुरानी वाली बाद में ख़त्म हुई। Deploy job को **resource group** में डालें, ताकि एक समय पर एक ही चले:

```yaml
deploy:
  stage: deploy
  script: ./deploy.sh
  resource_group: production
```

सिर्फ़ इससे क्रम ठीक नहीं होता, क्योंकि default mode `unordered` है। API से process mode `oldest_first` करें, ताकि सबसे नया version आख़िर में deploy हो। Project की CI/CD settings में **Prevent outdated deployment jobs** भी चालू रखें।

</details>

<details>
<summary>

### Q11. Security टीम कहती है: CI/CD variables में long-lived AWS keys नहीं। Deploy कैसे करेंगे?

</summary>

**जवाब:** **OIDC** इस्तेमाल करें। GitLab job को एक signed, short-lived token देता है, और AWS उसके बदले temporary credentials देता है:

```yaml
deploy:
  id_tokens:
    AWS_TOKEN:
      aud: https://gitlab.com
  script:
    - >
      aws sts assume-role-with-web-identity
      --role-arn "$ROLE_ARN"
      --role-session-name "gitlab-$CI_PIPELINE_ID"
      --web-identity-token "$AWS_TOKEN"
```

सबसे ज़रूरी role की **trust policy** है। `sub` claim को एक project और branch तक सीमित करें, जैसे `project_path:mygroup/myproject:ref_type:branch:ref:main`। अगर यह पूरे group पर भरोसा करे, तो group का कोई भी project deploy कर सकता है।

</details>

<details>
<summary>

### Q12. एक monorepo में 8 services हैं और एक बड़ा `.gitlab-ci.yml`। छोटे बदलाव पर भी सब चलता है। कैसे redesign करेंगे?

</summary>

**जवाब:** **Parent-child pipelines** इस्तेमाल करें। हर service की अपनी फ़ाइल होती है, और parent सिर्फ़ बदली हुई services शुरू करता है:

```yaml
api:
  trigger:
    include: services/api/.gitlab-ci.yml
    strategy: mirror
  rules:
    - changes: [services/api/**/*]
```

- `strategy: mirror` child का नतीजा parent में दिखाता है। इसके बिना child fail हो तब भी parent pass हो सकता है।
- साझा jobs एक फ़ाइल में रखें और `include` और `extends` से दोबारा इस्तेमाल करें।
- Shared code बदले तो उसे इस्तेमाल करने वाली **सारी** services चलाएँ।

</details>

---

## Quick Revision

| विषय | याद रखें |
|---|---|
| Free plan | महीने में 400 compute minutes |
| Artifacts | GitLab.com पर default 30 दिन, सबसे नए ज़्यादा रहते हैं |
| Job timeout | Default 60 मिनट |
| Protected variable | सिर्फ़ protected branches और tags पर |
| `needs` | जल्दी शुरू करता है, और artifacts सीमित करता है |
| `rules` में `when: manual` | Default में pipeline block करता है |
| `resource_group` | एक समय पर एक deploy |
| Child pipeline | `strategy: mirror` (`depend` अब recommended नहीं) |
