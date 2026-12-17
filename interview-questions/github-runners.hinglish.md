[English](github-runners.md) | **Hinglish** | [हिंदी](github-runners.hi.md)

# GitHub Runner Interview Questions (Hinglish)

Scenario-based questions aur unke answers, basic se advanced tak. Pehle [GitHub Runners deep dive](../github-runners/README.hinglish.md) padh lo.

> Prices aur limits GitHub docs se hain, **December 2026** me check kiye gaye.

---

## Basic

<details>
<summary>

### Q1. Build job `dist/` banata hai, par deploy job bolta hai `dist/` not found. Kyun?

</summary>

**Answer:** Har job **apni nayi machine** pe chalta hai, isliye files ek job se doosre me nahi jaati. Pehle job me folder ko **artifact** ki tarah upload karo aur doosre me download karo. `needs: build` lagao taaki deploy build ka wait kare.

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

### Q2. Private repo me ek job `ubuntu-latest` pe 61 second chalta hai. Kitna bill hoga?

</summary>

**Answer:** **2 minute**, kyunki har job poore minute tak round up hota hai. Yaani 2 × $0.006 = **$0.012**, jo pehle monthly included amount se katega. Public repo me ye free hai.

</details>

<details>
<summary>

### Q3. Job "Waiting for a runner to pick up this job" pe atka hai. Kya check karoge?

</summary>

**Answer:**
1. `runs-on` me label ki spelling sahi hai?
2. Kya ek hi runner me **saare** labels hain? `[self-hosted, linux, gpu]` ke liye teeno same runner pe chahiye.
3. **Settings → Actions → Runners** me runner **online aur khaali** hai?
4. Kya is repo ko us runner group ki permission hai?

Self-hosted job 24 ghante tak wait karta hai, phir fail ho jaata hai.

</details>

<details>
<summary>

### Q4. Aap ek public open source project chalate ho. Hosted ya self-hosted runner?

</summary>

**Answer:** **Hosted.** Public repos ke liye standard hosted runners free hain aur har job ko clean machine milti hai. Self-hosted me koi bhi repo fork karke PR khol sakta hai aur aapki machine pe apna code chalane ki koshish kar sakta hai.

</details>

<details>
<summary>

### Q5. Test report save karni hai, aur `npm ci` bhi fast karna hai. Artifact ya cache?

</summary>

**Answer:** Report **artifact** hai: ek output jo baad me dekhna ya download karna hai. npm ka download folder **cache** hai: jo dobara download ho sakta hai, bas time bachane ke liye rakha hai. Cache khaali ho tab bhi job chalna chahiye.

</details>

---

## Intermediate

<details>
<summary>

### Q6. Speed ke liye aapne 5 minute ka ek test job 10 parallel jobs me baant diya. Har ek 70 second leta hai. Bill ka kya hoga?

</summary>

**Answer:** Fast hoga par mehenga bhi. Har job 2 minute gina jaayega, to 10 × 2 = **20 minute** ka paisa lagega, 5 ka nahi. Setup (`checkout`, `npm ci`) bhi 10 baar chalega. Kam aur bade groups banao, jaise 3 jobs, aur npm cache karo.

</details>

<details>
<summary>

### Q7. Artifact storage baar baar bhar raha hai. Har push 50 MB upload karta hai, din me 20 push. Galti kya hai aur fix kya hai?

</summary>

**Answer:** Ye lagbhag **1 GB roz** hai. Artifacts default me **90 din** rehte hain, to ye lagbhag 90 GB tak pahunch jaata hai. Free plan pe ye karib (90 − 0.5) × $0.25 = **$22 per month** hai.

- `retention-days: 3` lagao. Storage 3 GB ke aaspaas rahega, yaani karib $0.63 per month.
- Sirf zaruri cheez upload karo (`dist/`, `node_modules/` nahi).
- Sirf `main` pe upload karo, aur logs sirf tab jab tests fail hon.

Purane artifacts delete karne se naya charge rukta hai, par is mahine jo gin liya gaya wo bill me rehta hai.

</details>

<details>
<summary>

### Q8. Self-hosted runner pe tests pehli baar pass hote hain, doosri baar fail. Hosted pe hamesha pass. Kyun?

</summary>

**Answer:** Normal self-hosted machine job ke baad **saaf nahi hoti**. Purani files, chalte containers, busy ports ya global packages reh jaate hain. Chhota fix: `if: always()` wale step me cleanup karo. Asli fix: **ephemeral** runners use karo, taaki har job clean machine pe start ho.

</details>

<details>
<summary>

### Q9. Pipeline ko aise database pe migrations chalani hain jiska public access nahi hai. Kya options hain?

</summary>

**Answer:**
1. **Private network ke andar self-hosted runner.** Use sirf port 443 pe outbound HTTPS chahiye, koi inbound port nahi khulta.
2. **Azure private networking wala larger hosted runner**, agar database Azure pe hai.

Firewall me GitHub ke saare IP ranges allow mat karo. Wo ranges cloud provider ke doosre customers bhi use karte hain.

</details>

<details>
<summary>

### Q10. Self-hosted pe jaane ke baad jobs Docker Hub ke `toomanyrequests` error se fail ho rahe hain. Pehle kyun nahi hota tha?

</summary>

**Answer:** GitHub-hosted runners se **public** images pull karne pe Docker Hub ki limit nahi lagti, par self-hosted pe **hamesha** lagti hai. Pull se pehle Docker Hub me login karo, base images apni registry (jaise GHCR) me rakho, ya pull-through cache chalao.

</details>

---

## Advanced

<details>
<summary>

### Q11. Team plan wali ek team private repos me har mahine 50,000 Linux minutes use karti hai. Kya self-hosted pe jaana chahiye?

</summary>

**Answer:** Pehle numbers dekho:

```
Hosted x64:  50,000 × $0.006 − $18 = $282 per month
Hosted ARM:  50,000 × $0.005 − $18 = $232 per month
```

Isko self-hosted ke **poore** kharche se compare karo: sabse busy ghante ke liye kaafi machines, storage, aur updates, security aur failures pe engineers ka time. Mahine ke kuch ghante ka kaam hi saari bachat khatam kar sakta hai.

Main pehle waste kam karunga (cache, `concurrency`, kam chhote jobs, ARM), phir dobara measure karunga. Risk bhi bataunga: postponed $0.002 per minute charge laga to 50,000 × $0.002 = $100 per month tak aur judega.

</details>

<details>
<summary>

### Q12. 200 developers ke liye self-hosted runners design karo. Din busy hai, raat khaali.

</summary>

**Answer:** Kubernetes pe **ARC (Actions Runner Controller)** use karo:

- **Ephemeral pods:** ek pod me ek job, phir pod delete.
- **`minRunners`** kuch runners ready rakhta hai taaki start fast ho. **`maxRunners`** budget bachata hai.
- **Cluster autoscaler** din me nodes badhata hai aur raat me ghatata hai.
- Normal builds, heavy builds aur production deploy ke liye **alag scale sets aur runner groups**.
- **Runner logs pod ke bahar bhejo**, kyunki pod delete hote hi wo chale jaate hain.
- **Queue time pe alert lagao.** Capacity ki problem sabse pehle wahin dikhti hai.

</details>

<details>
<summary>

### Q13. Ek malicious PR ne aapke self-hosted runner pe code chala diya. Kya karoge?

</summary>

**Answer:**
1. **Roko:** machine ko network se hatao, GitHub se runner remove karo, chalte jobs cancel karo. Jaanch ke liye disk snapshot rakho.
2. Wo **saare secrets rotate karo** jo machine padh sakti thi: repo secrets, SSH keys, cloud keys, registry tokens.
3. **Jaanch karo:** audit log, workflow runs, recent commits, releases aur publish hui images.
4. Clean image se machine **dobara banao**. Purani machine ko saaf karne ki koshish mat karo.
5. **Aage ke liye:** public repos pe self-hosted nahi, ephemeral runners, fork PRs pe approval, alag network, aur default me read-only `GITHUB_TOKEN`.

</details>

<details>
<summary>

### Q14. Security team bolti hai: GitHub secrets me long-lived cloud keys nahi. AWS pe deploy kaise karoge?

</summary>

**Answer:** **OIDC** use karo. Job GitHub se ek signed, thodi der ka token leta hai. AWS use check karke ek IAM role ke temporary credentials deta hai.

```yaml
permissions:
  id-token: write   # job ko OIDC token maangne deta hai
  contents: read
```

Sabse zaruri hai role ki **trust policy**: use ek repo aur ek branch ya environment tak limit karo. Poori organization pe trust kiya to uska koi bhi repo deploy kar sakta hai. Self-hosted machine pe IAM role lagane se bhi keys store nahi karni padti, par phir us machine ke **har** job ko access mil jaata hai.

</details>

<details>
<summary>

### Q15. Ek job ko 8 ghante chahiye, par wo hamesha 6 pe ruk jaata hai. Kya karoge?

</summary>

**Answer:** GitHub-hosted runner pe ek job ki limit 6 ghante hai, aur `timeout-minutes` badhane se ye paar nahi hoti.

1. `matrix` se **kaam baanto**. Aksar yahi best fix hai, kyunki isse speed bhi badhti hai.
2. **Larger runner** lo, agar kaam zyada CPU use kar sakta hai.
3. **Stages me baanto**, jo apna progress artifacts se aage bhejein.
4. **Self-hosted runner** lo, jahan job 5 din tak chal sakta hai. `timeout-minutes` bhi badhao, kyunki uska default 360 minute hai.

</details>

---

## Quick Revision

| Topic | Yaad rakho |
|-------|------------|
| Billing | Har job poore minute tak round up |
| Included amount | Free $12, Pro aur Team $18, Enterprise Cloud $300 |
| Job limit | Hosted 6 ghante, `ubuntu-slim` 15 minute, self-hosted 5 din |
| Queue limit | Self-hosted 24 ghante |
| Connection | Runner se GitHub, outbound port 443 |
| Artifacts | Default me 90 din rehte hain |
| Public repo | Self-hosted kabhi nahi |
