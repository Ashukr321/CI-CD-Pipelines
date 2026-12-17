**English** | [Hinglish](github-runners.hinglish.md) | [हिंदी](github-runners.hi.md)

# GitHub Runner Interview Questions

Scenario-based questions with answers, from basic to advanced. Read the [GitHub Runners deep dive](../github-runners/README.md) first.

> Prices and limits are from the GitHub docs, checked in **December 2026**.

---

## Basic

<details>
<summary>

### Q1. The build job creates `dist/`, but the deploy job says `dist/` not found. Why?

</summary>

**Answer:** Each job runs on its **own new machine**, so files do not move between jobs. Upload the folder as an **artifact** in the first job and download it in the second. Add `needs: build` so that deploy waits for the build.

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

### Q2. A job in a private repo runs for 61 seconds on `ubuntu-latest`. How much is billed?

</summary>

**Answer:** **2 minutes**, because every job is rounded up to a full minute. That is 2 × $0.006 = **$0.012**, taken from the included monthly amount first. In a public repo it is free.

</details>

<details>
<summary>

### Q3. A job is stuck on "Waiting for a runner to pick up this job". What do you check?

</summary>

**Answer:**
1. Is the label in `runs-on` spelled correctly?
2. Does one runner have **all** the labels? `[self-hosted, linux, gpu]` needs all three on the same runner.
3. Is the runner **online and idle** in **Settings → Actions → Runners**?
4. Is the repo allowed to use that runner group?

A self-hosted job waits up to 24 hours, then fails.

</details>

<details>
<summary>

### Q4. You maintain a public open source project. Hosted or self-hosted runner?

</summary>

**Answer:** **Hosted.** Standard hosted runners are free for public repos and each job gets a clean machine. With self-hosted, anyone can fork the repo, open a PR, and try to run their own code on your machine.

</details>

<details>
<summary>

### Q5. You want to save a test report, and also make `npm ci` faster. Artifact or cache?

</summary>

**Answer:** The report is an **artifact**: an output you want to view or download later. The npm download folder is a **cache**: something you can download again, kept only to save time. A job must still work when the cache is empty.

</details>

---

## Intermediate

<details>
<summary>

### Q6. To go faster, you split one 5 minute test job into 10 parallel jobs. Each takes 70 seconds. What happens to the bill?

</summary>

**Answer:** It becomes faster but costs more. Each job is billed as 2 minutes, so you pay for 10 × 2 = **20 minutes** instead of 5. Setup (`checkout`, `npm ci`) also runs 10 times. Use fewer, bigger groups, for example 3 jobs, and cache npm.

</details>

<details>
<summary>

### Q7. Artifact storage keeps filling up. Each push uploads 50 MB, with 20 pushes a day. What is wrong, and how do you fix it?

</summary>

**Answer:** That is about **1 GB a day**. Artifacts are kept for **90 days** by default, so it grows to about 90 GB. On the Free plan that is around (90 − 0.5) × $0.25 = **$22 a month**.

- Set `retention-days: 3`. Storage then stays near 3 GB, which costs about $0.63 a month.
- Upload only what you need (`dist/`, not `node_modules/`).
- Upload only on `main`, or only when tests fail for logs.

Deleting old artifacts stops new charges, but the storage already counted this month stays on the bill.

</details>

<details>
<summary>

### Q8. Tests pass on the first run on a self-hosted runner, but fail on the second. They always pass on hosted. Why?

</summary>

**Answer:** A normal self-hosted machine is **not cleaned** after a job. Old files, running containers, used ports, or global packages stay behind. Short fix: clean up in a step with `if: always()`. Real fix: use **ephemeral** runners, so each job starts on a clean machine.

</details>

<details>
<summary>

### Q9. The pipeline must run migrations on a database that has no public access. What are your options?

</summary>

**Answer:**
1. **Self-hosted runner inside the private network.** It only needs outbound HTTPS on port 443, so no inbound port is opened.
2. **Larger hosted runner with Azure private networking**, if the database is on Azure.

Do not allow all GitHub IP ranges in the firewall. Those ranges are shared with other customers of the cloud provider.

</details>

<details>
<summary>

### Q10. After moving to self-hosted runners, jobs fail with a Docker Hub `toomanyrequests` error. Why did it not happen before?

</summary>

**Answer:** Docker Hub's pull limit is not applied to **public** images pulled from GitHub-hosted runners, but it **always** applies to self-hosted ones. Log in to Docker Hub before pulling, keep base images in your own registry such as GHCR, or run a pull-through cache.

</details>

---

## Advanced

<details>
<summary>

### Q11. A team on the Team plan uses 50,000 Linux minutes a month in private repos. Should they move to self-hosted?

</summary>

**Answer:** Start with the numbers:

```
Hosted x64:  50,000 × $0.006 − $18 = $282 per month
Hosted ARM:  50,000 × $0.005 − $18 = $232 per month
```

Compare that with the **full** self-hosted cost: enough machines for the busiest hour, storage, and the time engineers spend on updates, security, and failures. A few hours of work each month can cancel the saving.

I would first cut waste (cache, `concurrency`, fewer tiny jobs, ARM), then measure again. I would also mention the risk: the postponed $0.002 per minute charge would add up to 50,000 × $0.002 = $100 a month.

</details>

<details>
<summary>

### Q12. Design self-hosted runners for 200 developers. Days are busy and nights are quiet.

</summary>

**Answer:** Use **ARC (Actions Runner Controller)** on Kubernetes:

- **Ephemeral pods:** one job per pod, then the pod is deleted.
- **`minRunners`** keeps a few warm for fast starts. **`maxRunners`** protects the budget.
- **Cluster autoscaler** adds nodes in the day and removes them at night.
- **Separate scale sets and runner groups** for normal builds, heavy builds, and production deploys.
- **Send runner logs outside the pod**, because they are lost when the pod is deleted.
- **Alert on queue time.** It shows a capacity problem first.

</details>

<details>
<summary>

### Q13. A malicious PR ran code on your self-hosted runner. What do you do?

</summary>

**Answer:**
1. **Contain:** take the machine off the network, remove the runner from GitHub, and cancel running jobs. Keep a disk snapshot for investigation.
2. **Rotate** every secret that machine could read: repo secrets, SSH keys, cloud keys, and registry tokens.
3. **Investigate:** check the audit log, workflow runs, recent commits, releases, and published images.
4. **Rebuild** from a clean image. Do not try to clean the old machine.
5. **Prevent:** no self-hosted on public repos, ephemeral runners, approval for fork PRs, a separate network, and read-only `GITHUB_TOKEN` by default.

</details>

<details>
<summary>

### Q14. Security says: no long-lived cloud keys in GitHub secrets. How do you deploy to AWS?

</summary>

**Answer:** Use **OIDC**. The job asks GitHub for a signed, short-lived token. AWS checks it and returns temporary credentials for one IAM role.

```yaml
permissions:
  id-token: write   # allows the job to ask for the OIDC token
  contents: read
```

The important part is the **trust policy** of the role: limit it to one repo and one branch or environment. If it trusts the whole organization, any repo in it can deploy. An IAM role attached to a self-hosted machine also avoids stored keys, but then **every** job on that machine gets the access.

</details>

<details>
<summary>

### Q15. A job needs 8 hours, but it is always stopped at 6. What do you do?

</summary>

**Answer:** 6 hours is the limit for a job on a GitHub-hosted runner, and raising `timeout-minutes` cannot pass it.

1. **Split the work** with a `matrix`. This is usually the best fix, because it is also faster.
2. **Use a larger runner**, if the work can use more CPUs.
3. **Split it into stages** that pass their progress as artifacts.
4. **Use a self-hosted runner**, where a job can run for up to 5 days. Set `timeout-minutes` higher too, because its default is 360 minutes.

</details>

---

## Quick Revision

| Topic | Remember |
|-------|----------|
| Billing | Each job is rounded up to a full minute |
| Included amount | Free $12, Pro and Team $18, Enterprise Cloud $300 |
| Job limit | Hosted 6 hours, `ubuntu-slim` 15 minutes, self-hosted 5 days |
| Queue limit | Self-hosted 24 hours |
| Connection | Runner to GitHub, outbound port 443 |
| Artifacts | Kept 90 days by default |
| Public repo | Never self-hosted |
