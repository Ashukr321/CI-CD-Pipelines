[English](README.md) | [Hinglish](README.hinglish.md) | **हिंदी**

# GitHub Actions Runners: विस्तार से (हिंदी)

यह गाइड आसान भाषा में बताती है कि **GitHub runner** क्या है, अंदर से कैसे काम करता है, कितने प्रकार का होता है, और GitHub इसका पैसा कैसे लेता है।

> क़ीमतें और limits **दिसंबर 2026** में GitHub docs से जाँची गई हैं। ये बदलती रहती हैं, इसलिए बजट बनाने से पहले [official pricing page](https://docs.github.com/en/billing/reference/actions-runner-pricing) देख लें।

---

## 1. Runner क्या है?

Runner वह **मशीन है जो आपका job चलाती है**। Workflow फ़ाइल सिर्फ़ बताती है कि *क्या* करना है। असली काम runner करता है: code download करना, `npm ci` चलाना, tests चलाना और Docker image बनाना।

इसे **टैक्सी सेवा** समझिए: workflow आपकी यात्रा की request है, GitHub dispatcher है, और runner गाड़ी है।

```yaml
jobs:
  test:
    runs-on: ubuntu-latest   # ← यह line runner चुनती है
```

| शब्द | मतलब |
|------|------|
| **Workflow** | `.github/workflows/` में रखी YAML फ़ाइल। |
| **Job** | Steps का समूह। **हर job को अपना अलग runner मिलता है।** |
| **Step** | एक command (`run:`) या एक action (`uses:`)। एक job के सारे steps एक ही मशीन पर चलते हैं। |
| **Label** | Runner चुनने का नाम, जैसे `ubuntu-latest` या `self-hosted`। |
| **Runner group** | Runners का समूह, जिसमें नियम होता है कि कौन-से repos उसे इस्तेमाल कर सकते हैं। |
| **Ephemeral** | सिर्फ़ एक job के लिए, उसके बाद हटा दिया जाता है। |

---

## 2. Architecture

![GitHub Actions runner architecture](../resources/github_runner_architecture.svg)

इसके दो हिस्से हैं:

- **Control plane (GitHub):** YAML पढ़ता है, jobs बनाता है, queue सँभालता है, और logs, artifacts और cache रखता है।
- **Runner (मशीन):** job लेता है, चलाता है, और नतीजा वापस भेजता है।

Hosted और self-hosted दोनों पर एक ही open source ऐप चलता है: [`actions/runner`](https://github.com/actions/runner)। इसमें दो मुख्य processes हैं:

| Process | काम |
|---------|-----|
| `Runner.Listener` | GitHub से जुड़ा रहता है और job का इंतज़ार करता है। |
| `Runner.Worker` | हर job के लिए listener इसे शुरू करता है। Steps चलाता है, फिर बंद हो जाता है। |

**Connection हमेशा runner की तरफ़ से शुरू होता है।** वह port 443 पर outbound HTTPS call करता है और उसे खुला रखता है (long polling)। इसलिए self-hosted runner firewall के पीछे भी चलता है, और उसके लिए कोई inbound port नहीं खोलना पड़ता।

---

## 3. Job कैसे चलता है, Step by Step

1. **Event:** आप code push करते हैं या PR खोलते हैं।
2. **Plan:** GitHub workflow पढ़ता है और `needs:` और `matrix:` के हिसाब से jobs बनाता है।
3. **Queue:** हर तैयार job ऐसे runner का इंतज़ार करता है जिसमें उसके **सारे** `runs-on` labels हों।
4. **Assign:** hosted label हो तो GitHub job को नई मशीन देता है। `self-hosted` हो तो कोई online और ख़ाली runner job ले लेता है।
5. **Setup:** worker actions download करता है, और उसे secrets और थोड़ी देर चलने वाला `GITHUB_TOKEN` मिलता है।
6. **Run:** steps workspace फ़ोल्डर में एक के बाद एक चलते हैं। एक fail हुआ तो बाक़ी skip हो जाते हैं (जब तक `if: always()` न हो)।
7. **Report:** logs साथ-साथ GitHub पर जाते हैं, secrets छिपाकर।
8. **Clean up:** hosted मशीन **delete** हो जाती है। सामान्य self-hosted मशीन **वहीं रहती है**, पुरानी फ़ाइलों के साथ।

हर job को नई मशीन मिलती है, इसलिए फ़ाइलें एक job से दूसरे job में **नहीं** जातीं। फ़ाइलें भेजने के लिए `actions/upload-artifact`, और downloads दोबारा इस्तेमाल करने के लिए `actions/cache` का उपयोग करें।

---

## 4. Runner के प्रकार

| प्रकार | कौन सँभालता है | किसके लिए अच्छा |
|------|----------------|------------------|
| **Standard hosted** | GitHub | ज़्यादातर projects |
| **Slim hosted** (`ubuntu-slim`) | GitHub | छोटे काम: labels, comments, छोटी scripts |
| **Larger hosted** | GitHub | भारी builds, GPU, static IP। Team या Enterprise Cloud plan चाहिए |
| **Self-hosted** | आप | Private network, ख़ास hardware, बहुत ज़्यादा इस्तेमाल |
| **Self-hosted on Kubernetes (ARC)** | आप | Self-hosted, autoscaling के साथ |

### Standard hosted मशीनें

| Label | Private repo | Public repo |
|-------|--------------|-------------|
| `ubuntu-slim` | 1 CPU, 5 GB RAM | 1 CPU, 5 GB RAM |
| `ubuntu-latest` | 2 CPU, 8 GB RAM | 4 CPU, 16 GB RAM |
| `ubuntu-24.04-arm` | 2 CPU, 8 GB RAM | 4 CPU, 16 GB RAM |
| `windows-latest` | 2 CPU, 8 GB RAM | 4 CPU, 16 GB RAM |
| `macos-latest` (M1) | 3 CPU, 7 GB RAM | 3 CPU, 7 GB RAM |

सभी में 14 GB SSD होती है। `ubuntu-slim` पूरा VM नहीं, एक container है: इसमें job की limit **15 मिनट** है और Docker-in-Docker नहीं चलता।

### Larger hosted
96 CPU तक, और GPU मशीनें भी। Linux और Windows पर static IP, custom images और Azure private networking भी मिलता है। इन्हें organization settings में बनाते हैं, फिर इनका नाम `runs-on` में लिखते हैं।

### Self-hosted: तीन स्तर

| स्तर | कौन इस्तेमाल कर सकता है |
|------|--------------------------|
| Repository | एक repo |
| Organization | कई repos, runner groups से नियंत्रित |
| Enterprise | कई organizations |

**ARC (Actions Runner Controller)** Kubernetes पर autoscale करने का GitHub का सुझाया तरीक़ा है। यह jobs का इंतज़ार करता है, हर job के लिए एक pod शुरू करता है, और job के बाद pod हटा देता है।

---

## 5. Pricing: GitHub पैसा कैसे लेता है

### क्या मुफ़्त है

| इस्तेमाल | क़ीमत |
|-------|------|
| **Public** repo में standard hosted runner | मुफ़्त |
| Self-hosted runner | GitHub की तरफ़ से मुफ़्त (मशीन का ख़र्च आपका) |
| **Private** repo में standard hosted runner | महीने की राशि ख़त्म होने तक मुफ़्त |
| Larger runner | हमेशा पैसा लगता है, public repos में भी (Team और Enterprise Cloud पर included राशि इस्तेमाल हो सकती है) |

### हर महीने क्या मिलता है (private repos)

GitHub अब तय मिनट नहीं, **डॉलर में राशि** देता है:

| Plan | Included compute | लगभग कितने `ubuntu-latest` मिनट | Artifact storage |
|------|------------------|-----------------------------|------------------|
| Free | $12 | 2,000 | 500 MB |
| Pro | $18 | 3,000 | 1 GB |
| Team | $18 | 3,000 | 2 GB |
| Enterprise Cloud | $300 | 50,000 | 50 GB |

यह हर billing cycle में reset होता है। हर repo को 10 GB cache भी मिलता है।

### प्रति मिनट क़ीमत

| Runner | प्रति मिनट | $12 में कितने मिनट |
|--------|-----------|---------------------|
| Linux slim, 1 CPU | $0.002 | 6,000 |
| Linux ARM, 2 CPU | $0.005 | 2,400 |
| **Linux, 2 CPU** | **$0.006** | **2,000** |
| Windows, 2 CPU | $0.010 | 1,200 |
| macOS, 3 या 4 CPU | $0.062 | 193 |
| Linux larger, 4 CPU | $0.012 | — |
| Linux larger, 16 CPU | $0.042 | — |
| Linux GPU, 4 CPU | $0.052 | — |

macOS, Linux से लगभग **10 गुना** महँगा है, इसलिए इसे सिर्फ़ iOS और Mac builds के लिए इस्तेमाल करें।

### Billing के नियम

1. **हर job पूरे मिनट तक round up होता है।** 70 सेकंड का job 2 मिनट गिना जाता है। 20-20 सेकंड के तीन jobs 3 मिनट गिने जाते हैं, 1 नहीं।
2. **Parallel jobs जुड़ जाते हैं।** 5-5 मिनट के चार jobs 5 मिनट में ख़त्म हो जाते हैं, पर पैसा 20 मिनट का लगता है।
3. **Fail और re-run का भी पैसा लगता है।** 5 मिनट पर fail हुआ, फिर 10 मिनट का re-run, तो कुल 15 मिनट।
4. **पैसा repo का मालिक देता है**, push करने वाला नहीं।
5. **Payment method नहीं है?** Included राशि ख़त्म होते ही इस्तेमाल रुक जाता है। अचानक कोई bill नहीं आता।

### Storage

| Storage | मुफ़्त हिस्से के बाद |
|---------|----------------------|
| Artifacts (GitHub Packages के साथ साझा) | $0.25 प्रति GB प्रति महीना |
| Cache (हर repo में 10 GB से ऊपर) | $0.07 प्रति GB प्रति महीना |

Storage **हर घंटे** गिना जाता है। Artifact delete करने से आगे का ख़र्च रुकता है, पर इस महीने जो गिना जा चुका है वह नहीं हटता।

### उदाहरण bill

Private repo, Free plan (card जुड़ा है), `ubuntu-latest`। हर push पर 5 मिनट का test job और 2 मिनट का build job, दिन में 20 push:

```
7 min × 20 push × 30 days = 4,200 min
4,200 × $0.006            = $25.20
included                  − $12.00
                            ───────
आप देंगे                    $13.20 / month
```

### क्या self-hosted मुफ़्त रहेगा?

दिसंबर 2025 में GitHub ने private repos के self-hosted runners पर **$0.002 प्रति मिनट** का charge घोषित किया था, जो मार्च 2026 से शुरू होना था। Feedback के बाद [योजना **टाल दी** गई](https://github.blog/changelog/2025-12-16-coming-soon-simpler-pricing-and-a-better-experience-for-github-actions/)। Docs में self-hosted अब भी मुफ़्त है, पर charge टला है, रद्द नहीं हुआ। इसलिए बड़ा बदलाव करने से पहले दोबारा जाँच लें।

---

## 6. Hosted या Self-Hosted?

| सवाल | Hosted | Self-hosted |
|------|--------|-------------|
| Setup का काम | कुछ नहीं | Install, update और निगरानी आपकी |
| हर job के लिए साफ़ मशीन | ✅ हमेशा | सिर्फ़ ephemeral हो तो |
| ख़र्च | प्रति मिनट | मशीन का तय ख़र्च |
| Private network तक पहुँच | सिर्फ़ larger runners | ✅ हाँ |
| Public repos के लिए सुरक्षित | ✅ हाँ | ❌ नहीं |
| एक job का अधिकतम समय | 6 घंटे | 5 दिन |
| एक साथ कितने jobs | Free 20, Pro 40, Team 60, Enterprise 500 | हर runner पर एक |

**Self-hosted कब सस्ता पड़ता है?** मान लीजिए VPS $30 प्रति महीने का है (उदाहरण की क़ीमत)। $30 ÷ $0.006 = **5,000 Linux मिनट**। Included राशि के ऊपर इससे कम इस्तेमाल है तो hosted सस्ता है। Update और fix करने में लगने वाला अपना समय भी गिनें।

**आसान नियम:** `ubuntu-latest` से शुरू करें। तभी बदलें जब असली वजह हो: ख़र्च, speed, private network या hardware।

---

## 7. Self-Hosted Runner का सेटअप (Linux)

> ⚠️ **Public repo पर self-hosted runner कभी इस्तेमाल न करें।** कोई भी fork करके PR खोल सकता है और आपकी मशीन पर अपना code चला सकता है।

### Step 1: Commands लें
**Settings → Actions → Runners → New self-hosted runner** खोलें और अपना OS चुनें। वहाँ दिखाए गए download commands सामान्य user से चलाएँ, root से नहीं। उस पेज का token **एक घंटे** में expire हो जाता है।

### Step 2: Register करें
```bash
./config.sh --url https://github.com/<owner>/<repo> --token <TOKEN> --labels node-build
```

### Step 3: Service की तरह चलाएँ
`./run.sh` से चलाने पर terminal बंद करते ही runner बंद हो जाता है। Service reboot के बाद भी अपने आप शुरू होती है:
```bash
sudo ./svc.sh install
sudo ./svc.sh start
sudo ./svc.sh status
```

### Step 4: इस्तेमाल करें
```yaml
jobs:
  test:
    runs-on: [self-hosted, linux, x64, node-build]   # सारे labels match होने चाहिए
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
      - run: npm ci
      - run: npm test
```

### सुरक्षित रखें
- **अलग मशीन** इस्तेमाल करें, production सर्वर नहीं। Job वह सब पढ़ सकता है जो उसका user पढ़ सकता है।
- Runner user को `docker` group में डालने से उसे उस मशीन पर **root जैसी ताक़त** मिल जाती है।
- **Ephemeral** runners बेहतर हैं: `config.sh` में `--ephemeral` लगाएँ। Runner एक job लेता है और फिर हट जाता है। मशीन साफ़ करना और दोबारा register करना आपके automation का काम है।
- **Runner groups** से तय करें कि organization runner कौन-से repos इस्तेमाल कर सकते हैं।
- Auto-update चालू रखें। बंद करेंगे तो **63 दिन** के अंदर update करना होगा, वरना GitHub jobs भेजना बंद कर देगा।

---

## 8. पैसा और समय बचाएँ

```yaml
concurrency:                  # नया push आते ही पुराना run cancel
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 10       # default 6 घंटे है
```

> Deploy workflow पर `cancel-in-progress: true` न लगाएँ। Deploy बीच में रुक सकता है।

- npm cache करें: `actions/setup-node` में `cache: npm`।
- बहुत छोटे jobs को एक में जोड़ दें, क्योंकि हर job round up होता है।
- `paths-ignore: ['**.md']` लगाएँ, ताकि docs बदलने पर pipeline न चले।
- छोटे काम के लिए `ubuntu-slim`, और packages support करते हों तो ARM इस्तेमाल करें।
- Artifacts पर `retention-days` set करें।
- **Settings → Billing and licensing → Budgets and alerts** में बजट set करें।

---

## 9. आम Errors और उनके हल

| समस्या | कारण | हल |
|--------|------|-----|
| `Waiting for a runner to pick up this job` | किसी online runner में **सारे** labels नहीं हैं | **Settings → Actions → Runners** में labels और status जाँचें |
| Self-hosted job 24 घंटे queue में रहकर fail | कोई matching runner online नहीं आया | Runner शुरू करें, फिर job re-run करें |
| Runner **Offline** दिख रहा है | Service बंद है या port 443 block है | `sudo ./svc.sh status`, फिर firewall और `_diag/` logs देखें |
| `config.sh` token को invalid बताता है | Token 1 घंटे से पुराना है | उसी पेज से नया token लें |
| `No space left on device` | Hosted disk 14 GB की है, या self-hosted disk भर गई | बेकार फ़ाइलें हटाएँ। Self-hosted पर `docker system prune` भी चलाएँ |
| Hosted पर चलता है, self-hosted पर fail | कोई tool नहीं है या पुरानी फ़ाइलें पड़ी हैं | Tool install करें, या ephemeral runners इस्तेमाल करें |
| `docker.sock` पर `permission denied` | Runner user Docker इस्तेमाल नहीं कर सकता | User को `docker` group में डालें और service restart करें (ऊपर का सुरक्षा नोट पढ़ें) |
| Jobs रुक गए और billing का message है | Included राशि या बजट ख़त्म | Payment method जोड़ें या बजट बढ़ाएँ |

---

## 10. चेकलिस्ट

- [ ] `runs-on` में सबसे छोटा runner है जो काम कर दे
- [ ] हर job में `timeout-minutes` है
- [ ] npm cache और `concurrency` चालू हैं
- [ ] बजट और alerts set हैं
- [ ] Self-hosted runners सिर्फ़ private repos में इस्तेमाल हो रहे हैं
- [ ] Self-hosted service की तरह, non-root user से, अलग मशीन पर चल रहा है

**अभ्यास:** [Interview questions और जवाब](../interview-questions/github-runners.hi.md)

**Official docs:** [Runner pricing](https://docs.github.com/en/billing/reference/actions-runner-pricing) · [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) · [Hosted runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners) · [Self-hosted runners](https://docs.github.com/en/actions/reference/runners/self-hosted-runners) · [Limits](https://docs.github.com/en/actions/reference/limits) · [Secure use](https://docs.github.com/en/actions/reference/security/secure-use)
