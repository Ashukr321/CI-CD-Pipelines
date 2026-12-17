**English** | [Hinglish](README.hinglish.md) | [हिंदी](README.hi.md)

# CircleCI for Node.js

A simple guide to building, testing, scanning, and deploying a Node.js app with **CircleCI**.
The full pipeline file is [`.circleci/config.yml`](.circleci/config.yml). The app, `Dockerfile`, and server files are the same as in the [Integration Guide](../current-stable-cicd-tools/INTEGRATION_GUIDE.md).

---

## 1. What is CircleCI?

CircleCI is a **cloud CI/CD service**. You connect your GitHub, GitLab, or Bitbucket repo, add a file called `.circleci/config.yml`, and CircleCI runs it on its own machines every time you push.

Think of it like **renting a kitchen**: you bring the recipe (`config.yml`), CircleCI gives you the stove and tools (machines, Docker, caching), and you only pay for the time you cook (credits). The free plan gives a monthly amount of free credits, enough for learning and small projects.

**Why people like CircleCI:**
- Fast start, nothing to install
- Strong caching and parallel jobs
- Easy manual **approval** step
- Works with GitHub, GitLab, and Bitbucket

---

## 2. Key Words (in simple words)

| Word | Meaning |
|------|---------|
| **Pipeline** | Everything that runs for one push. |
| **Workflow** | The order of jobs: which run together and which wait for others. |
| **Job** | One task, like "run tests". Each job starts on a **fresh, clean machine**. |
| **Step** | One command inside a job, like `run: npm test`. |
| **Executor** | The kind of machine a job runs on: `docker` (fast container) or `machine` (full VM). |
| **`cimg/node`** | CircleCI's ready-made Node.js image. |
| **Orb** | A reusable package of config (like a GitHub Action). Optional. |
| **Context** | A named group of secrets you can share across projects, e.g. `production`. |
| **`requires`** | "Wait for these jobs to pass first." |
| **`filters`** | Run the job only on some branches, e.g. `main`. |
| **Approval job** | A job that pauses the workflow until someone clicks **Approve**. |
| **Cache** | Files saved between pipelines (like `~/.npm`) to make builds faster. |
| **Artifacts** | Files saved from a job (like `coverage/`) that you can open in the UI. |

---

## 3. How the Pipeline Flows

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../diagrams/svg/circleci-workflow-dark.svg">
  <img src="../diagrams/svg/circleci-workflow-light.svg" alt="CircleCI workflow: test, audit and gitleaks run in parallel on every branch; then build, Approve and deploy run only on main">
</picture>

<details>
<summary>Text version</summary>

```
                 ┌──────────┐
            ┌──► │   test   │ ──┐
            │    └──────────┘   │
 git push ──┼──► │  audit   │ ──┼──► build ──► [Approve] ──► deploy
            │    └──────────┘   │   (docker,     (button)    (ssh +
            └──► │ gitleaks │ ──┘    trivy,                   curl)
                 └──────────┘        push)
   (every branch, run in parallel)   (only on main branch)
```

</details>

- `test`, `audit`, and `gitleaks` start **at the same time**, so feedback is fast.
- `build` waits for all three (`requires`).
- On `main`, the workflow stops at **approve-deploy**. Click **Approve** in the CircleCI UI, and `deploy` runs.

---

## 4. One-Time Setup

### Step 1: Connect the repo
1. Sign in at [circleci.com](https://circleci.com) with GitHub (or GitLab/Bitbucket).
2. **Projects → Set Up Project** next to your repo.
3. Choose **"I already have a config"**, branch `main`.

### Step 2: Add the config
Copy the [`.circleci/`](.circleci/) folder to the root of your repo. The path must be exactly `.circleci/config.yml`. Then edit `IMAGE` in the `build` job.

### Step 3: Create contexts (secrets)
**Organization Settings → Contexts → Create Context**:

| Context | Variable | Value |
|---------|----------|-------|
| `ghcr` | `GHCR_USER` | Your GitHub username |
| `ghcr` | `GHCR_TOKEN` | GitHub PAT with `write:packages` |
| `production` | `SSH_HOST` | Server IP |
| `production` | `SSH_USER` | `deploy` |
| `production` | `APP_DOMAIN` | `app.example.com` |

> You can add **security groups** to the `production` context, so only certain people can run (and approve) deploy jobs.

### Step 4: Add the SSH key
1. **Project Settings → SSH Keys → Additional SSH Keys → Add SSH Key**.
2. Hostname: your server IP. Paste the **private** key.
3. Copy the **fingerprint** CircleCI shows (starts with `SHA256:`), and paste it into `add_ssh_keys` in the `deploy` job.

The matching **public** key must be in `~/.ssh/authorized_keys` of the deploy user on the server.

### Step 5: Server
Follow [Stage 6 of the Integration Guide](../current-stable-cicd-tools/INTEGRATION_GUIDE.md#stage-6-deploy-server-setup). The `docker-compose.yml` image must match `IMAGE` in the config.

### Step 6: Protect `main` on GitHub
Require the CircleCI checks (`ci/circleci: test`, `ci/circleci: audit`, `ci/circleci: gitleaks`) to pass before merging.

---

## 5. The Config, Explained Block by Block

### `version: 2.1`
Turns on modern features: executors, orbs, reusable commands. Always use `2.1`.

### `executors`
```yaml
node:  docker:  - image: cimg/node:lts          # fast container
vm:    machine: image: ubuntu-2404:current      # full VM with Docker
```
`node` is a light container for npm jobs. `vm` is a full Linux VM, needed when a job runs `docker build` or `docker run`.

### `test` job
1. `checkout` downloads your code.
2. `restore_cache` brings back `~/.npm` if `package-lock.json` did not change.
3. `npm ci`, then `save_cache` stores `~/.npm` for next time.
4. Lint, format check, and tests.
5. `store_artifacts` saves `coverage/`. Open the job's **Artifacts** tab to see it.

### `audit` and `gitleaks` jobs
- `npm audit` fails on **high** or **critical** known bugs in packages.
- Gitleaks runs in Docker on the VM and scans the whole git history for leaked secrets.

### `build` job
- Builds the image tagged with `$CIRCLE_SHA1` (the commit ID, given by CircleCI).
- **Trivy** scans it first. HIGH/CRITICAL problems fail the job, so the image is **never pushed**.
- Logs in to GHCR with the `ghcr` context secrets and pushes `:sha` and `:latest`.

### `deploy` job
- `add_ssh_keys` loads your server key by its fingerprint.
- SSH into the server, pull the new image, restart the app.
- `curl` the `/health` URL, retrying 5 times. If it fails, the job is red.

### `workflows`
```yaml
- build:
    requires: [test, audit, gitleaks]   # wait for all checks
    context: [ghcr]                     # give it the registry secrets
    filters: pipeline.git.branch == "main"
- approve-deploy:
    type: approval                      # pause for a click
- deploy:
    requires: [approve-deploy]
    context: [production]
```
Want auto-deploy without a click? Delete the `approve-deploy` job and change `deploy` to `requires: [build]`.

**Rollback:** open an older pipeline and click **Rerun workflow from start**, or SSH and run `IMAGE_TAG=<old-sha> docker compose up -d app`.

---

## 6. Common Errors and Fixes

| Error | Reason | Fix |
|-------|--------|-----|
| `Config does not conform to schema` | YAML mistake (indentation) | Run `circleci config validate` locally, or use the in-app config editor |
| `Cannot connect to the Docker daemon` | Job uses the `node` (docker) executor | Use the `vm` (machine) executor for Docker jobs |
| `Permission denied (publickey)` | Wrong fingerprint, or public key not on server | Check the fingerprint in `add_ssh_keys`, and `authorized_keys` on the server |
| Variable empty in deploy | Context not attached | Add `context: [production]` to the job in `workflows` |
| `unauthorized` on `docker push` | Token missing `write:packages`, or image name not lowercase | Make a new PAT, and use a lowercase `IMAGE` |
| Cache never hits | `package-lock.json` not committed | Commit the lock file |
| Build/deploy never runs | Pushing a branch other than `main` | That is expected; only `main` builds and deploys |
| Out of credits | Free plan monthly limit used | Wait for reset, or cut down machine jobs |

---

## 7. GitHub Actions vs CircleCI (Quick Map)

| GitHub Actions | CircleCI |
|----------------|----------|
| `.github/workflows/ci-cd.yml` | `.circleci/config.yml` |
| `runs-on: ubuntu-latest` | `executor` (`docker` or `machine`) |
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

## 8. Checklist

- [ ] Repo connected in CircleCI
- [ ] `.circleci/config.yml` in the repo, `IMAGE` edited
- [ ] Contexts `ghcr` and `production` created with all variables
- [ ] SSH key added, fingerprint pasted in the `deploy` job
- [ ] Server ready, `docker-compose.yml` uses the same image
- [ ] `main` requires CircleCI checks on GitHub
- [ ] First push to `main` is green, approval clicked, and `/health` answers

---

**Practice:** [Interview questions with answers](../interview-questions/circle-ci.md)
