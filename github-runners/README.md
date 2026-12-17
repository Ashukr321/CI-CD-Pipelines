**English** | [Hinglish](README.hinglish.md) | [हिंदी](README.hi.md)

# GitHub Actions Runners: Deep Dive

A simple guide to what a **GitHub runner** is, how it works inside, which types exist, and how GitHub charges for it.

> Prices and limits were checked against the GitHub docs in **December 2026**. They change, so confirm on the [official pricing page](https://docs.github.com/en/billing/reference/actions-runner-pricing) before you plan a budget.

---

## 1. What is a Runner?

A runner is the **machine that runs your job**. Your workflow file only says *what* to do. The runner is the computer that does it: it downloads your code, runs `npm ci`, runs the tests, and builds the Docker image.

Think of a **taxi service**: the workflow is your trip request, GitHub is the dispatcher, and the runner is the car.

```yaml
jobs:
  test:
    runs-on: ubuntu-latest   # ← this line picks the runner
```

| Word | Meaning |
|------|---------|
| **Workflow** | The YAML file in `.github/workflows/`. |
| **Job** | A group of steps. **Each job gets its own runner.** |
| **Step** | One command (`run:`) or one action (`uses:`). Steps in a job share the same machine. |
| **Label** | A name used to pick a runner, like `ubuntu-latest` or `self-hosted`. |
| **Runner group** | A set of runners with rules about which repos can use them. |
| **Ephemeral** | Used for one job only, then removed. |

---

## 2. Architecture

![GitHub Actions runner architecture](../resources/github_runner_architecture.svg)

There are two sides:

- **Control plane (GitHub):** reads the YAML, creates jobs, keeps the queue, and stores logs, artifacts, and cache.
- **Runner (the machine):** takes a job, runs it, and reports back.

The same open source app, [`actions/runner`](https://github.com/actions/runner), runs on both hosted and self-hosted machines. It has two main processes:

| Process | Job |
|---------|-----|
| `Runner.Listener` | Stays connected to GitHub and waits for a job. |
| `Runner.Worker` | Started by the listener for each job. Runs the steps, then exits. |

**The connection always starts from the runner.** It makes an outbound HTTPS call on port 443 and keeps it open (long polling). So a self-hosted runner works behind a firewall, and you never open an inbound port for it.

---

## 3. How a Job Runs, Step by Step

1. **Event:** you push code or open a PR.
2. **Plan:** GitHub reads the workflow and splits it into jobs, using `needs:` and `matrix:`.
3. **Queue:** each ready job waits for a runner that matches **all** its `runs-on` labels.
4. **Assign:** for a hosted label, GitHub gives the job a fresh machine. For `self-hosted`, an online and idle runner takes it.
5. **Set up:** the worker downloads the actions, and gets the secrets and a short-lived `GITHUB_TOKEN`.
6. **Run:** steps run one by one in the workspace folder. If one fails, the later steps are skipped (unless they use `if: always()`).
7. **Report:** logs go to GitHub live, with secrets masked.
8. **Clean up:** a hosted machine is **deleted**. A normal self-hosted machine **stays**, with its leftover files.

Because each job gets a new machine, files do **not** move between jobs. Use `actions/upload-artifact` to pass files, and `actions/cache` to reuse downloads.

---

## 4. Types of Runners

| Type | Who manages it | Best for |
|------|----------------|----------|
| **Standard hosted** | GitHub | Most projects |
| **Slim hosted** (`ubuntu-slim`) | GitHub | Small tasks: labels, comments, short scripts |
| **Larger hosted** | GitHub | Heavy builds, GPU, static IP. Needs the Team or Enterprise Cloud plan |
| **Self-hosted** | You | Private network, special hardware, very high usage |
| **Self-hosted on Kubernetes (ARC)** | You | Self-hosted with autoscaling |

### Standard hosted machines

| Label | Private repo | Public repo |
|-------|--------------|-------------|
| `ubuntu-slim` | 1 CPU, 5 GB RAM | 1 CPU, 5 GB RAM |
| `ubuntu-latest` | 2 CPU, 8 GB RAM | 4 CPU, 16 GB RAM |
| `ubuntu-24.04-arm` | 2 CPU, 8 GB RAM | 4 CPU, 16 GB RAM |
| `windows-latest` | 2 CPU, 8 GB RAM | 4 CPU, 16 GB RAM |
| `macos-latest` (M1) | 3 CPU, 7 GB RAM | 3 CPU, 7 GB RAM |

All of them have a 14 GB SSD. `ubuntu-slim` is a container, not a full VM: it has a **15 minute** job limit and cannot run Docker-in-Docker.

### Larger hosted
Up to 96 CPUs, plus GPU machines. On Linux and Windows you also get static IPs, custom images, and Azure private networking. You create them in the organization settings, then use their name in `runs-on`.

### Self-hosted: three levels

| Level | Who can use it |
|-------|----------------|
| Repository | One repo |
| Organization | Many repos, controlled by runner groups |
| Enterprise | Many organizations |

**ARC (Actions Runner Controller)** is GitHub's recommended way to autoscale on Kubernetes. It listens for jobs, starts one pod per job, and removes the pod after the job.

---

## 5. Pricing: How GitHub Charges

### What is free

| Usage | Cost |
|-------|------|
| Standard hosted runner in a **public** repo | Free |
| Self-hosted runner | Free from GitHub (you pay for your machine) |
| Standard hosted runner in a **private** repo | Free until your monthly amount is used |
| Larger runner | Always billed, even in public repos (on Team and Enterprise Cloud it can use the included amount) |

### Included every month (private repos)

GitHub now gives this as a **dollar amount**, not fixed minutes:

| Plan | Included compute | About how many `ubuntu-latest` minutes | Artifact storage |
|------|------------------|-----------------------------|------------------|
| Free | $12 | 2,000 | 500 MB |
| Pro | $18 | 3,000 | 1 GB |
| Team | $18 | 3,000 | 2 GB |
| Enterprise Cloud | $300 | 50,000 | 50 GB |

It resets every billing cycle. Each repo also gets 10 GB of cache.

### Price per minute

| Runner | Per minute | Minutes you get from $12 |
|--------|-----------|---------------------------|
| Linux slim, 1 CPU | $0.002 | 6,000 |
| Linux ARM, 2 CPU | $0.005 | 2,400 |
| **Linux, 2 CPU** | **$0.006** | **2,000** |
| Windows, 2 CPU | $0.010 | 1,200 |
| macOS, 3 or 4 CPU | $0.062 | 193 |
| Linux larger, 4 CPU | $0.012 | — |
| Linux larger, 16 CPU | $0.042 | — |
| Linux GPU, 4 CPU | $0.052 | — |

macOS costs about **10 times** more than Linux, so use it only for iOS and Mac builds.

### The billing rules

1. **Each job is rounded up to a full minute.** A 70 second job is billed as 2 minutes. Three jobs of 20 seconds each are billed as 3 minutes, not 1.
2. **Parallel jobs are added together.** Four jobs of 5 minutes finish in 5 minutes, but you pay for 20.
3. **Failed runs and re-runs also cost.** Fail at 5 minutes, re-run for 10, and you pay for 15.
4. **The repo owner pays**, not the person who pushed.
5. **No payment method?** Usage is blocked when the included amount ends. You do not get a surprise bill.

### Storage

| Storage | After the free part |
|---------|---------------------|
| Artifacts (shared with GitHub Packages) | $0.25 per GB per month |
| Cache (above 10 GB per repo) | $0.07 per GB per month |

Storage is counted **every hour**. Deleting an artifact stops future charges, but does not remove what was already counted this month.

### Example bill

Private repo, Free plan with a card added, `ubuntu-latest`. Each push runs a 5 minute test job and a 2 minute build job, with 20 pushes a day:

```
7 min × 20 pushes × 30 days = 4,200 min
4,200 × $0.006              = $25.20
minus included              − $12.00
                              ───────
you pay                       $13.20 per month
```

### Will self-hosted stay free?

In December 2025, GitHub announced a **$0.002 per minute** charge for self-hosted runners in private repos, starting March 2026. It then [**postponed** the plan](https://github.blog/changelog/2025-12-16-coming-soon-simpler-pricing-and-a-better-experience-for-github-actions/) after feedback. The docs still list self-hosted as free, but the charge was postponed, not cancelled, so check again before a big move.

---

## 6. Hosted or Self-Hosted?

| Question | Hosted | Self-hosted |
|----------|--------|-------------|
| Setup work | None | You install, update, and watch it |
| Clean machine for each job | ✅ Always | Only if ephemeral |
| Cost | Per minute | Fixed machine cost |
| Reach a private network | Only larger runners | ✅ Yes |
| Safe for public repos | ✅ Yes | ❌ No |
| Max time per job | 6 hours | 5 days |
| Jobs at the same time | Free 20, Pro 40, Team 60, Enterprise 500 | One per runner |

**When does self-hosted save money?** Say a VPS costs $30 a month (an example price). $30 ÷ $0.006 = **5,000 Linux minutes**. Below that, above your included amount, hosted is cheaper. Also count your own time for updates and fixes.

**Simple rule:** start with `ubuntu-latest`. Move only when you have a real reason: cost, speed, private network, or hardware.

---

## 7. Set Up a Self-Hosted Runner (Linux)

> ⚠️ **Never use a self-hosted runner on a public repo.** Anyone can fork it, open a PR, and run their own code on your machine.

### Step 1: Get the commands
Open **Settings → Actions → Runners → New self-hosted runner** and pick your OS. Run the download commands shown there as a normal user, not root. The token on that page expires after **one hour**.

### Step 2: Register it
```bash
./config.sh --url https://github.com/<owner>/<repo> --token <TOKEN> --labels node-build
```

### Step 3: Run it as a service
With `./run.sh` the runner stops when you close the terminal. A service also starts again after a reboot:
```bash
sudo ./svc.sh install
sudo ./svc.sh start
sudo ./svc.sh status
```

### Step 4: Use it
```yaml
jobs:
  test:
    runs-on: [self-hosted, linux, x64, node-build]   # must match ALL labels
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
      - run: npm ci
      - run: npm test
```

### Keep it safe
- Use a **separate machine**, not your production server. A job can read everything its user can read.
- Adding the runner user to the `docker` group gives it **root-level power** on that machine.
- Prefer **ephemeral** runners: add `--ephemeral` to `config.sh`. The runner takes one job and is then removed, and your automation must wipe and register it again.
- Use **runner groups** to limit which repos can use an organization runner.
- Keep auto-update on. If you turn it off, update within **63 days**, or GitHub stops sending jobs.

---

## 8. Save Money and Time

```yaml
concurrency:                  # cancel the old run when you push again
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 10       # the default is 6 hours
```

> Do not use `cancel-in-progress: true` on a deploy workflow. It can stop a deploy in the middle.

- Cache npm: `actions/setup-node` with `cache: npm`.
- Join very short jobs into one, because each job is rounded up.
- Use `paths-ignore: ['**.md']` so that docs changes do not run the pipeline.
- Use `ubuntu-slim` for tiny tasks, and ARM if your packages support it.
- Set `retention-days` on artifacts.
- Set a budget in **Settings → Billing and licensing → Budgets and alerts**.

---

## 9. Common Errors and Fixes

| Problem | Reason | Fix |
|---------|--------|-----|
| `Waiting for a runner to pick up this job` | No online runner has **all** the labels | Check the labels and the runner status in **Settings → Actions → Runners** |
| Self-hosted job fails after 24 hours in the queue | No matching runner came online | Start the runner, then re-run the job |
| Runner shows **Offline** | The service stopped or port 443 is blocked | `sudo ./svc.sh status`, then check the firewall and the `_diag/` logs |
| `config.sh` says the token is not valid | The token is older than 1 hour | Get a new token from the same page |
| `No space left on device` | The hosted disk is 14 GB, or a self-hosted disk filled up | Delete unused files. On self-hosted, also run `docker system prune` |
| Works on hosted, fails on self-hosted | A tool is missing, or old files are left over | Install the tool, or use ephemeral runners |
| `permission denied` on `docker.sock` | The runner user cannot use Docker | Add the user to the `docker` group and restart the service (read the safety note above) |
| Jobs stop and billing is mentioned | The included amount or the budget is used up | Add a payment method or raise the budget |

---

## 10. Checklist

- [ ] `runs-on` uses the smallest runner that does the job
- [ ] Every job has `timeout-minutes`
- [ ] npm cache and `concurrency` are on
- [ ] A budget and alerts are set
- [ ] Self-hosted runners are used only in private repos
- [ ] Self-hosted runs as a service, as a non-root user, on its own machine

**Practice:** [Interview questions with answers](../interview-questions/github-runners.md)

**Official docs:** [Runner pricing](https://docs.github.com/en/billing/reference/actions-runner-pricing) · [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) · [Hosted runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners) · [Self-hosted runners](https://docs.github.com/en/actions/reference/runners/self-hosted-runners) · [Limits](https://docs.github.com/en/actions/reference/limits) · [Secure use](https://docs.github.com/en/actions/reference/security/secure-use)
