[English](github-runners.md) | [Hinglish](github-runners.hinglish.md) | **हिंदी**

# GitHub Runner Interview Questions (हिंदी)

Scenario पर आधारित सवाल और उनके जवाब, basic से advanced तक। पहले [GitHub Runners deep dive](../github-runners/README.hi.md) पढ़ लें।

> क़ीमतें और limits GitHub docs से हैं, **दिसंबर 2026** में जाँची गईं।

---

## Basic

<details>
<summary>

### Q1. Build job `dist/` बनाता है, पर deploy job कहता है `dist/` not found। क्यों?

</summary>

**जवाब:** हर job **अपनी नई मशीन** पर चलता है, इसलिए फ़ाइलें एक job से दूसरे में नहीं जातीं। पहले job में फ़ोल्डर को **artifact** की तरह upload करें और दूसरे में download करें। `needs: build` लगाएँ ताकि deploy, build का इंतज़ार करे।

```yaml
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - run: npm ci && npm run build
      - uses: actions/upload-artifact@v7
        with:
          name: dist
          path: dist/
          retention-days: 3
  deploy:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - uses: actions/download-artifact@v8
        with:
          name: dist
          path: dist/
```

</details>

<details>
<summary>

### Q2. Private repo में एक job `ubuntu-latest` पर 61 सेकंड चलता है। कितना bill होगा?

</summary>

**जवाब:** **2 मिनट**, क्योंकि हर job पूरे मिनट तक round up होता है। यानी 2 × $0.006 = **$0.012**, जो पहले महीने की included राशि से कटेगा। Public repo में यह मुफ़्त है।

</details>

<details>
<summary>

### Q3. Job "Waiting for a runner to pick up this job" पर अटका है। क्या जाँचेंगे?

</summary>

**जवाब:**
1. `runs-on` में label की spelling सही है?
2. क्या एक ही runner में **सारे** labels हैं? `[self-hosted, linux, gpu]` के लिए तीनों एक ही runner पर चाहिए।
3. **Settings → Actions → Runners** में runner **online और ख़ाली** है?
4. क्या इस repo को उस runner group की अनुमति है?

Self-hosted job 24 घंटे तक इंतज़ार करता है, फिर fail हो जाता है।

</details>

<details>
<summary>

### Q4. आप एक public open source project चलाते हैं। Hosted या self-hosted runner?

</summary>

**जवाब:** **Hosted।** Public repos के लिए standard hosted runners मुफ़्त हैं और हर job को साफ़ मशीन मिलती है। Self-hosted में कोई भी repo fork करके PR खोल सकता है और आपकी मशीन पर अपना code चलाने की कोशिश कर सकता है।

</details>

<details>
<summary>

### Q5. Test report सेव करनी है, और `npm ci` भी तेज़ करना है। Artifact या cache?

</summary>

**जवाब:** Report **artifact** है: एक output जिसे बाद में देखना या download करना है। npm का download फ़ोल्डर **cache** है: जो दोबारा download हो सकता है, बस समय बचाने के लिए रखा है। Cache ख़ाली हो तब भी job चलना चाहिए।

</details>

---

## Intermediate

<details>
<summary>

### Q6. तेज़ी के लिए आपने 5 मिनट का एक test job 10 parallel jobs में बाँट दिया। हर एक 70 सेकंड लेता है। Bill का क्या होगा?

</summary>

**जवाब:** तेज़ होगा पर महँगा भी। हर job 2 मिनट गिना जाएगा, तो 10 × 2 = **20 मिनट** का पैसा लगेगा, 5 का नहीं। Setup (`checkout`, `npm ci`) भी 10 बार चलेगा। कम और बड़े groups बनाएँ, जैसे 3 jobs, और npm cache करें।

</details>

<details>
<summary>

### Q7. Artifact storage बार-बार भर रहा है। हर push 50 MB upload करता है, दिन में 20 push। ग़लती क्या है और हल क्या है?

</summary>

**जवाब:** यह लगभग **1 GB रोज़** है। Artifacts default में **90 दिन** रहते हैं, तो यह लगभग 90 GB तक पहुँच जाता है। Free plan पर यह क़रीब (90 − 0.5) × $0.25 = **$22 प्रति महीना** है।

- `retention-days: 3` लगाएँ। Storage 3 GB के आसपास रहेगा, यानी क़रीब $0.63 प्रति महीना।
- सिर्फ़ ज़रूरी चीज़ upload करें (`dist/`, `node_modules/` नहीं)।
- सिर्फ़ `main` पर upload करें, और logs सिर्फ़ तब जब tests fail हों।

पुराने artifacts delete करने से नया ख़र्च रुकता है, पर इस महीने जो गिना जा चुका है वह bill में रहता है।

</details>

<details>
<summary>

### Q8. Self-hosted runner पर tests पहली बार pass होते हैं, दूसरी बार fail। Hosted पर हमेशा pass। क्यों?

</summary>

**जवाब:** सामान्य self-hosted मशीन job के बाद **साफ़ नहीं होती**। पुरानी फ़ाइलें, चलते containers, व्यस्त ports या global packages रह जाते हैं। छोटा हल: `if: always()` वाले step में सफ़ाई करें। असली हल: **ephemeral** runners इस्तेमाल करें, ताकि हर job साफ़ मशीन पर शुरू हो।

</details>

<details>
<summary>

### Q9. Pipeline को ऐसे database पर migrations चलानी हैं जिसका public access नहीं है। क्या विकल्प हैं?

</summary>

**जवाब:**
1. **Private network के अंदर self-hosted runner।** उसे सिर्फ़ port 443 पर outbound HTTPS चाहिए, कोई inbound port नहीं खुलता।
2. **Azure private networking वाला larger hosted runner**, अगर database Azure पर है।

Firewall में GitHub के सारे IP ranges allow न करें। वे ranges cloud provider के दूसरे customers भी इस्तेमाल करते हैं।

</details>

<details>
<summary>

### Q10. Self-hosted पर जाने के बाद jobs Docker Hub के `toomanyrequests` error से fail हो रहे हैं। पहले क्यों नहीं होता था?

</summary>

**जवाब:** GitHub-hosted runners से **public** images pull करने पर Docker Hub की limit नहीं लगती, पर self-hosted पर **हमेशा** लगती है। Pull से पहले Docker Hub में login करें, base images अपनी registry (जैसे GHCR) में रखें, या pull-through cache चलाएँ।

</details>

---

## Advanced

<details>
<summary>

### Q11. Team plan वाली एक टीम private repos में हर महीने 50,000 Linux मिनट इस्तेमाल करती है। क्या self-hosted पर जाना चाहिए?

</summary>

**जवाब:** पहले आँकड़े देखें:

```
Hosted x64:  50,000 × $0.006 − $18 = $282 per month
Hosted ARM:  50,000 × $0.005 − $18 = $232 per month
```

इसकी तुलना self-hosted के **पूरे** ख़र्च से करें: सबसे व्यस्त घंटे के लिए पर्याप्त मशीनें, storage, और updates, security और failures पर engineers का समय। महीने के कुछ घंटों का काम ही सारी बचत ख़त्म कर सकता है।

मेरा पहला क़दम होगा बर्बादी कम करना (cache, `concurrency`, कम छोटे jobs, ARM), फिर दोबारा मापना। जोखिम भी बताना चाहिए: टला हुआ $0.002 प्रति मिनट charge लगा तो 50,000 × $0.002 = $100 प्रति महीना तक और जुड़ेगा।

</details>

<details>
<summary>

### Q12. 200 developers के लिए self-hosted runners design करें। दिन व्यस्त है, रात ख़ाली।

</summary>

**जवाब:** Kubernetes पर **ARC (Actions Runner Controller)** इस्तेमाल करें:

- **Ephemeral pods:** एक pod में एक job, फिर pod delete।
- **`minRunners`** कुछ runners तैयार रखता है ताकि शुरुआत तेज़ हो। **`maxRunners`** बजट बचाता है।
- **Cluster autoscaler** दिन में nodes बढ़ाता है और रात में घटाता है।
- सामान्य builds, भारी builds और production deploy के लिए **अलग scale sets और runner groups**।
- **Runner logs pod के बाहर भेजें**, क्योंकि pod delete होते ही वे चले जाते हैं।
- **Queue time पर alert लगाएँ।** Capacity की समस्या सबसे पहले वहीं दिखती है।

</details>

<details>
<summary>

### Q13. एक malicious PR ने आपके self-hosted runner पर code चला दिया। क्या करेंगे?

</summary>

**जवाब:**
1. **रोकें:** मशीन को network से हटाएँ, GitHub से runner remove करें, चलते jobs cancel करें। जाँच के लिए disk snapshot रखें।
2. वे **सारे secrets rotate करें** जो मशीन पढ़ सकती थी: repo secrets, SSH keys, cloud keys, registry tokens।
3. **जाँच करें:** audit log, workflow runs, हाल के commits, releases और publish हुई images।
4. साफ़ image से मशीन **दोबारा बनाएँ**। पुरानी मशीन को साफ़ करने की कोशिश न करें।
5. **आगे के लिए:** public repos पर self-hosted नहीं, ephemeral runners, fork PRs पर approval, अलग network, और default में read-only `GITHUB_TOKEN`।

</details>

<details>
<summary>

### Q14. Security टीम कहती है: GitHub secrets में long-lived cloud keys नहीं। AWS पर deploy कैसे करेंगे?

</summary>

**जवाब:** **OIDC** इस्तेमाल करें। Job GitHub से एक signed, थोड़ी देर का token लेता है। AWS उसे जाँचकर एक IAM role के temporary credentials देता है।

```yaml
permissions:
  id-token: write   # job को OIDC token माँगने देता है
  contents: read
```

सबसे ज़रूरी है role की **trust policy**: उसे एक repo और एक branch या environment तक सीमित करें। पूरी organization पर trust किया तो उसका कोई भी repo deploy कर सकता है। Self-hosted मशीन पर IAM role लगाने से भी keys सेव नहीं करनी पड़तीं, पर फिर उस मशीन के **हर** job को access मिल जाता है।

</details>

<details>
<summary>

### Q15. एक job को 8 घंटे चाहिए, पर वह हमेशा 6 पर रुक जाता है। क्या करेंगे?

</summary>

**जवाब:** GitHub-hosted runner पर एक job की limit 6 घंटे है, और `timeout-minutes` बढ़ाने से यह पार नहीं होती।

1. `matrix` से **काम बाँटें**। अक्सर यही सबसे अच्छा हल है, क्योंकि इससे speed भी बढ़ती है।
2. **Larger runner** लें, अगर काम ज़्यादा CPU इस्तेमाल कर सकता है।
3. **Stages में बाँटें**, जो अपनी progress artifacts से आगे भेजें।
4. **Self-hosted runner** लें, जहाँ job 5 दिन तक चल सकता है। `timeout-minutes` भी बढ़ाएँ, क्योंकि उसका default 360 मिनट है।

</details>

---

## Quick Revision

| विषय | याद रखें |
|------|----------|
| Billing | हर job पूरे मिनट तक round up |
| Included राशि | Free $12, Pro और Team $18, Enterprise Cloud $300 |
| Job limit | Hosted 6 घंटे, `ubuntu-slim` 15 मिनट, self-hosted 5 दिन |
| Queue limit | Self-hosted 24 घंटे |
| Connection | Runner से GitHub, outbound port 443 |
| Artifacts | Default में 90 दिन रहते हैं |
| Public repo | Self-hosted कभी नहीं |
