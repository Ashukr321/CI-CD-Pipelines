[English](README.md) | **Hinglish** | [हिंदी](README.hi.md)

# GitHub Actions Runners: Deep Dive (Hinglish)

Ye guide simple bhasha me batati hai ki **GitHub runner** kya hai, andar se kaise kaam karta hai, kitne type ke hote hain, aur GitHub iska paisa kaise leta hai.

> Prices aur limits **December 2026** me GitHub docs se check kiye gaye hain. Ye badalte rehte hain, isliye budget banane se pehle [official pricing page](https://docs.github.com/en/billing/reference/actions-runner-pricing) dekh lo.

---

## 1. Runner kya hai?

Runner wo **machine hai jo aapka job chalati hai**. Workflow file sirf batati hai ki *kya* karna hai. Asli kaam runner karta hai: code download karna, `npm ci` chalana, tests chalana aur Docker image banana.

Isko **taxi service** samjho: workflow aapki trip request hai, GitHub dispatcher hai, aur runner gaadi hai.

```yaml
jobs:
  test:
    runs-on: ubuntu-latest   # ← ye line runner choose karti hai
```

| Word | Matlab |
|------|--------|
| **Workflow** | `.github/workflows/` me rakhi YAML file. |
| **Job** | Steps ka group. **Har job ko apna alag runner milta hai.** |
| **Step** | Ek command (`run:`) ya ek action (`uses:`). Ek job ke saare steps same machine pe chalte hain. |
| **Label** | Runner choose karne ka naam, jaise `ubuntu-latest` ya `self-hosted`. |
| **Runner group** | Runners ka set, jisme rule hota hai ki kaunse repos use kar sakte hain. |
| **Ephemeral** | Sirf ek job ke liye, uske baad hata diya jaata hai. |

---

## 2. Architecture

![GitHub Actions runner architecture](../resources/github_runner_architecture.svg)

Iske do hisse hain:

- **Control plane (GitHub):** YAML padhta hai, jobs banata hai, queue sambhalta hai, aur logs, artifacts aur cache store karta hai.
- **Runner (machine):** job leta hai, chalata hai, aur result wapas bhejta hai.

Hosted aur self-hosted dono pe same open source app chalta hai: [`actions/runner`](https://github.com/actions/runner). Isme do main processes hain:

| Process | Kaam |
|---------|------|
| `Runner.Listener` | GitHub se connected rehta hai aur job ka wait karta hai. |
| `Runner.Worker` | Har job ke liye listener ise start karta hai. Steps chalata hai, phir band ho jaata hai. |

**Connection hamesha runner ki taraf se start hota hai.** Wo port 443 pe outbound HTTPS call karta hai aur use khula rakhta hai (long polling). Isliye self-hosted runner firewall ke peeche bhi chalta hai, aur uske liye koi inbound port kholna nahi padta.

---

## 3. Job kaise chalta hai, Step by Step

1. **Event:** aap code push karte ho ya PR kholte ho.
2. **Plan:** GitHub workflow padhta hai aur `needs:` aur `matrix:` ke hisaab se jobs banata hai.
3. **Queue:** har ready job aise runner ka wait karta hai jisme uske **saare** `runs-on` labels hon.
4. **Assign:** hosted label ho to GitHub job ko nayi machine deta hai. `self-hosted` ho to koi online aur khaali runner job le leta hai.
5. **Setup:** worker actions download karta hai, aur use secrets aur thodi der chalne wala `GITHUB_TOKEN` milta hai.
6. **Run:** steps workspace folder me ek ke baad ek chalte hain. Ek fail hua to baaki skip ho jaate hain (jab tak `if: always()` na ho).
7. **Report:** logs live GitHub pe jaate hain, secrets chhupa kar.
8. **Clean up:** hosted machine **delete** ho jaati hai. Normal self-hosted machine **wahi rehti hai**, purani files ke saath.

Har job ko nayi machine milti hai, isliye files ek job se doosre job me **nahi** jaati. Files bhejne ke liye `actions/upload-artifact`, aur downloads reuse karne ke liye `actions/cache` use karo.

---

## 4. Runner ke Types

| Type | Kaun sambhalta hai | Kiske liye best |
|------|--------------------|-----------------|
| **Standard hosted** | GitHub | Zyadatar projects |
| **Slim hosted** (`ubuntu-slim`) | GitHub | Chhote kaam: labels, comments, chhoti scripts |
| **Larger hosted** | GitHub | Bhaari builds, GPU, static IP. Team ya Enterprise Cloud plan chahiye |
| **Self-hosted** | Aap | Private network, special hardware, bahut zyada usage |
| **Self-hosted on Kubernetes (ARC)** | Aap | Self-hosted, autoscaling ke saath |

### Standard hosted machines

| Label | Private repo | Public repo |
|-------|--------------|-------------|
| `ubuntu-slim` | 1 CPU, 5 GB RAM | 1 CPU, 5 GB RAM |
| `ubuntu-latest` | 2 CPU, 8 GB RAM | 4 CPU, 16 GB RAM |
| `ubuntu-24.04-arm` | 2 CPU, 8 GB RAM | 4 CPU, 16 GB RAM |
| `windows-latest` | 2 CPU, 8 GB RAM | 4 CPU, 16 GB RAM |
| `macos-latest` (M1) | 3 CPU, 7 GB RAM | 3 CPU, 7 GB RAM |

Sabme 14 GB SSD hoti hai. `ubuntu-slim` poora VM nahi, ek container hai: isme job ki limit **15 minute** hai aur Docker-in-Docker nahi chalta.

### Larger hosted
96 CPU tak, aur GPU machines bhi. Linux aur Windows pe static IP, custom images aur Azure private networking bhi milta hai. Inhe organization settings me banate hain, phir inka naam `runs-on` me likhte hain.

### Self-hosted: teen level

| Level | Kaun use kar sakta hai |
|-------|------------------------|
| Repository | Ek repo |
| Organization | Kai repos, runner groups se control |
| Enterprise | Kai organizations |

**ARC (Actions Runner Controller)** Kubernetes pe autoscale karne ka GitHub ka recommended tareeka hai. Ye jobs ka wait karta hai, har job ke liye ek pod start karta hai, aur job ke baad pod hata deta hai.

---

## 5. Pricing: GitHub paisa kaise leta hai

### Kya free hai

| Usage | Cost |
|-------|------|
| **Public** repo me standard hosted runner | Free |
| Self-hosted runner | GitHub ki taraf se free (machine ka kharcha aapka) |
| **Private** repo me standard hosted runner | Monthly amount khatam hone tak free |
| Larger runner | Hamesha billed, public repos me bhi (Team aur Enterprise Cloud pe included amount use ho sakta hai) |

### Har mahine kya milta hai (private repos)

GitHub ab fixed minutes nahi, **dollar amount** deta hai:

| Plan | Included compute | Lagbhag kitne `ubuntu-latest` minutes | Artifact storage |
|------|------------------|-----------------------------|------------------|
| Free | $12 | 2,000 | 500 MB |
| Pro | $18 | 3,000 | 1 GB |
| Team | $18 | 3,000 | 2 GB |
| Enterprise Cloud | $300 | 50,000 | 50 GB |

Ye har billing cycle me reset hota hai. Har repo ko 10 GB cache bhi milta hai.

### Per minute price

| Runner | Per minute | $12 me kitne minutes |
|--------|-----------|----------------------|
| Linux slim, 1 CPU | $0.002 | 6,000 |
| Linux ARM, 2 CPU | $0.005 | 2,400 |
| **Linux, 2 CPU** | **$0.006** | **2,000** |
| Windows, 2 CPU | $0.010 | 1,200 |
| macOS, 3 ya 4 CPU | $0.062 | 193 |
| Linux larger, 4 CPU | $0.012 | — |
| Linux larger, 16 CPU | $0.042 | — |
| Linux GPU, 4 CPU | $0.052 | — |

macOS Linux se lagbhag **10 guna** mehenga hai, isliye sirf iOS aur Mac builds ke liye use karo.

### Billing ke rules

1. **Har job poore minute tak round up hota hai.** 70 second ka job 2 minute gina jaata hai. 20-20 second ke teen jobs 3 minute gine jaate hain, 1 nahi.
2. **Parallel jobs jud jaate hain.** 5-5 minute ke chaar jobs 5 minute me khatam ho jaate hain, par paisa 20 minute ka lagta hai.
3. **Fail aur re-run ka bhi paisa lagta hai.** 5 minute pe fail hua, phir 10 minute ka re-run, to total 15 minute.
4. **Paisa repo owner deta hai**, push karne wala nahi.
5. **Payment method nahi hai?** Included amount khatam hote hi usage block ho jaata hai. Achanak bill nahi aata.

### Storage

| Storage | Free hisse ke baad |
|---------|--------------------|
| Artifacts (GitHub Packages ke saath shared) | $0.25 per GB per month |
| Cache (har repo me 10 GB se upar) | $0.07 per GB per month |

Storage **har ghante** gina jaata hai. Artifact delete karne se aage ka charge rukta hai, par is mahine jo gin liya gaya wo nahi hatta.

### Example bill

Private repo, Free plan (card add hai), `ubuntu-latest`. Har push pe 5 minute ka test job aur 2 minute ka build job, din me 20 push:

```
7 min × 20 push × 30 din = 4,200 min
4,200 × $0.006           = $25.20
included minus           − $12.00
                           ───────
aap doge                   $13.20 per month
```

### Kya self-hosted free rahega?

December 2025 me GitHub ne private repos ke self-hosted runners pe **$0.002 per minute** charge announce kiya tha, jo March 2026 se start hona tha. Feedback ke baad [plan **postpone** kar diya](https://github.blog/changelog/2025-12-16-coming-soon-simpler-pricing-and-a-better-experience-for-github-actions/). Docs me self-hosted abhi bhi free hai, par charge postpone hua hai, cancel nahi. Isliye bada move karne se pehle dobara check karo.

---

## 6. Hosted ya Self-Hosted?

| Sawaal | Hosted | Self-hosted |
|--------|--------|-------------|
| Setup ka kaam | Kuch nahi | Install, update aur monitoring aapki |
| Har job ke liye clean machine | ✅ Hamesha | Sirf ephemeral ho to |
| Cost | Per minute | Machine ka fixed kharcha |
| Private network tak pahunch | Sirf larger runners | ✅ Haan |
| Public repos ke liye safe | ✅ Haan | ❌ Nahi |
| Ek job ka max time | 6 ghante | 5 din |
| Ek saath kitne jobs | Free 20, Pro 40, Team 60, Enterprise 500 | Har runner pe ek |

**Self-hosted kab sasta padta hai?** Maano VPS $30 per month ka hai (example price). $30 ÷ $0.006 = **5,000 Linux minutes**. Included amount ke upar isse kam use hai to hosted sasta hai. Update aur fix karne me lagne wala apna time bhi gino.

**Simple rule:** `ubuntu-latest` se start karo. Tabhi badlo jab asli wajah ho: cost, speed, private network ya hardware.

---

## 7. Self-Hosted Runner Setup (Linux)

> ⚠️ **Public repo pe self-hosted runner kabhi use mat karo.** Koi bhi fork karke PR khol sakta hai aur aapki machine pe apna code chala sakta hai.

### Step 1: Commands lo
**Settings → Actions → Runners → New self-hosted runner** kholo aur apna OS choose karo. Wahan dikhaye gaye download commands normal user se chalao, root se nahi. Us page ka token **ek ghante** me expire ho jaata hai.

### Step 2: Register karo
```bash
./config.sh --url https://github.com/<owner>/<repo> --token <TOKEN> --labels node-build
```

### Step 3: Service ki tarah chalao
`./run.sh` se chalaoge to terminal band karte hi runner band ho jaayega. Service reboot ke baad bhi khud start hoti hai:
```bash
sudo ./svc.sh install
sudo ./svc.sh start
sudo ./svc.sh status
```

### Step 4: Use karo
```yaml
jobs:
  test:
    runs-on: [self-hosted, linux, x64, node-build]   # SAARE labels match hone chahiye
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
      - run: npm ci
      - run: npm test
```

### Safe rakho
- **Alag machine** use karo, production server nahi. Job wo sab padh sakta hai jo uska user padh sakta hai.
- Runner user ko `docker` group me daalne se use us machine pe **root jaisi power** mil jaati hai.
- **Ephemeral** runners better hain: `config.sh` me `--ephemeral` lagao. Runner ek job leta hai aur phir hat jaata hai. Machine saaf karna aur dobara register karna aapke automation ka kaam hai.
- **Runner groups** se limit karo ki organization runner kaunse repos use kar sakte hain.
- Auto-update on rakho. Off karoge to **63 din** ke andar update karna hoga, warna GitHub jobs bhejna band kar dega.

---

## 8. Paisa aur Time bachao

```yaml
concurrency:                  # naya push aate hi purana run cancel
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 10       # default 6 ghante hai
```

> Deploy workflow pe `cancel-in-progress: true` mat lagao. Deploy beech me ruk sakta hai.

- npm cache karo: `actions/setup-node` me `cache: npm`.
- Bahut chhote jobs ko ek me jod do, kyunki har job round up hota hai.
- `paths-ignore: ['**.md']` lagao, taaki docs change pe pipeline na chale.
- Chhote kaam ke liye `ubuntu-slim`, aur packages support karte hon to ARM use karo.
- Artifacts pe `retention-days` set karo.
- **Settings → Billing and licensing → Budgets and alerts** me budget set karo.

---

## 9. Common Errors aur Fix

| Problem | Kyun aaya | Fix |
|---------|-----------|-----|
| `Waiting for a runner to pick up this job` | Kisi online runner me **saare** labels nahi hain | **Settings → Actions → Runners** me labels aur status check karo |
| Self-hosted job 24 ghante queue me reh kar fail | Koi matching runner online nahi aaya | Runner start karo, phir job re-run karo |
| Runner **Offline** dikh raha hai | Service band hai ya port 443 block hai | `sudo ./svc.sh status`, phir firewall aur `_diag/` logs dekho |
| `config.sh` token ko invalid bolta hai | Token 1 ghante se purana hai | Usi page se naya token lo |
| `No space left on device` | Hosted disk 14 GB ki hai, ya self-hosted disk bhar gayi | Bekaar files delete karo. Self-hosted pe `docker system prune` bhi chalao |
| Hosted pe chalta hai, self-hosted pe fail | Koi tool missing hai ya purani files padi hain | Tool install karo, ya ephemeral runners use karo |
| `docker.sock` pe `permission denied` | Runner user Docker use nahi kar sakta | User ko `docker` group me daalo aur service restart karo (upar ka safety note padho) |
| Jobs ruk gaye aur billing ka message hai | Included amount ya budget khatam | Payment method add karo ya budget badhao |

---

## 10. Checklist

- [ ] `runs-on` me sabse chhota runner hai jo kaam kar de
- [ ] Har job me `timeout-minutes` hai
- [ ] npm cache aur `concurrency` on hain
- [ ] Budget aur alerts set hain
- [ ] Self-hosted runners sirf private repos me use ho rahe hain
- [ ] Self-hosted service ki tarah, non-root user se, alag machine pe chal raha hai

**Practice:** [Interview questions aur answers](../interview-questions/github-runners.hinglish.md)

**Official docs:** [Runner pricing](https://docs.github.com/en/billing/reference/actions-runner-pricing) · [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) · [Hosted runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners) · [Self-hosted runners](https://docs.github.com/en/actions/reference/runners/self-hosted-runners) · [Limits](https://docs.github.com/en/actions/reference/limits) · [Secure use](https://docs.github.com/en/actions/reference/security/secure-use)
