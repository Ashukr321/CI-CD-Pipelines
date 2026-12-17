**English** | [Hinglish](README.hinglish.md) | [हिंदी](README.hi.md)

# GitLab CI/CD for Node.js

A simple guide to building, testing, scanning, and deploying a Node.js app with **GitLab CI/CD**.
The full pipeline file is [`.gitlab-ci.yml`](.gitlab-ci.yml). The app, `Dockerfile`, and server files are the same as in the [Integration Guide](../current-stable-cicd-tools/INTEGRATION_GUIDE.md).

---

## 1. What is GitLab CI/CD?

GitLab CI/CD is a tool **built into GitLab**. When you push code, GitLab reads a file called `.gitlab-ci.yml` in the root of your repo and runs the steps written in it.

Think of it like a **factory line**: your code goes in at one end, and at each station it gets checked (tests), inspected (security), packed (Docker image), and shipped (deployed to the server).

You do not need to install anything. GitLab.com gives free shared **runners** (machines that run your jobs).

---

## 2. Key Words (in simple words)

| Word | Meaning |
|------|---------|
| **Pipeline** | The whole factory line. One pipeline runs for each push or merge request. |
| **Stage** | A group of jobs. Stages run **one after another** (`test` → `security` → `build` → `scan` → `deploy`). |
| **Job** | One task, like "run tests". Jobs in the **same stage run at the same time**. |
| **Runner** | The machine that runs a job. GitLab gives shared runners for free. |
| **Image** | The Docker image the job runs inside, e.g. `node:24-alpine`. |
| **Variables** | Settings and secrets, like `SSH_HOST`. Set them in **Settings → CI/CD → Variables**. |
| **Artifacts** | Files a job saves for later, like the `coverage/` report. |
| **Cache** | Files reused between pipelines to save time, like the npm cache. |
| **Rules** | Conditions that decide when a job runs, e.g. "only on `main`". |
| **Environment** | Where you deploy (`production`). GitLab shows deploy history and lets you roll back. |

---

## 3. How the Pipeline Flows

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../diagrams/svg/gitlab-pipeline-dark.svg">
  <img src="../diagrams/svg/gitlab-pipeline-light.svg" alt="GitLab pipeline: test and security run on every merge request and main; build, scan and deploy run only on main">
</picture>

<details>
<summary>Text version</summary>

```
push / merge request
        │
   ┌────▼────┐   ┌──────────┐   ┌───────┐   ┌──────┐   ┌────────┐
   │  test   │ → │ security │ → │ build │ → │ scan │ → │ deploy │
   │ lint    │   │ npm audit│   │ docker│   │trivy │   │ ssh +  │
   │ jest    │   │ gitleaks │   │ push  │   │      │   │ curl   │
   │ SAST    │   │          │   │       │   │      │   │        │
   └─────────┘   └──────────┘   └───────┘   └──────┘   └────────┘
   (every MR and main)           (only on main branch)
```

</details>

- On a **merge request**: only `test` and `security` run. This tells you if the code is safe to merge.
- On **main**: all stages run, and the app goes live.
- If any job fails, the next stages **do not run**. Broken code never reaches the server.

---

## 4. One-Time Setup

### Step 1: Add the file
Copy [`.gitlab-ci.yml`](.gitlab-ci.yml) to the root of your repo and push it. GitLab starts the pipeline by itself.

### Step 2: Add CI/CD variables
Go to **Settings → CI/CD → Variables → Add variable**:

| Key | Type | Value | Protect | Mask |
|-----|------|-------|---------|------|
| `SSH_HOST` | Variable | Server IP | ✅ | — |
| `SSH_USER` | Variable | `deploy` | ✅ | — |
| `SSH_PRIVATE_KEY` | **File** | Full private key text (with BEGIN/END lines) | ✅ | — |
| `APP_DOMAIN` | Variable | `app.example.com` | — | — |

> **Protected** variables are only given to protected branches (like `main`). So a random branch cannot steal your SSH key.

You **don't** need to add registry login details. GitLab gives every job `CI_REGISTRY`, `CI_REGISTRY_USER`, and `CI_REGISTRY_PASSWORD` automatically.

### Step 3: Protect `main`
**Settings → Repository → Protected branches**: allow **No one** to push directly to `main`, only merge.
**Settings → Merge requests**: tick **Pipelines must succeed**. Now a failing MR cannot be merged.

### Step 4: Server
Follow [Stage 6 of the Integration Guide](../current-stable-cicd-tools/INTEGRATION_GUIDE.md#stage-6-deploy-server-setup). Two changes for GitLab:

1. In `docker-compose.yml`, use your GitLab image:
   ```yaml
   image: registry.gitlab.com/<group>/<project>:${IMAGE_TAG:-latest}
   ```
2. If the project is private, create a **Deploy token** (**Settings → Repository → Deploy tokens**, scope `read_registry`) and log in once on the server:
   ```bash
   echo <token> | docker login registry.gitlab.com -u <token-username> --password-stdin
   ```

---

## 5. The Pipeline, Explained Job by Job

### `workflow:rules`
```yaml
workflow:
  rules:
    - if: $CI_PIPELINE_SOURCE == "merge_request_event"
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
```
Run the pipeline only for merge requests and for `main`. This stops duplicate pipelines on feature branches.

### `test`
Installs packages with `npm ci`, then runs lint, format check, and tests. The `cache` keeps the npm download folder, so the next run is faster. The `coverage/` folder is saved as an **artifact**, so you can download it from the job page.

### `include: Jobs/SAST.gitlab-ci.yml`
GitLab's free **SAST** (Static Application Security Testing). It reads your code and looks for unsafe patterns, like SQL injection. It works like CodeQL on GitHub.

### `npm-audit` and `gitleaks`
- `npm audit` fails if a package has a **high** or **critical** known bug.
- `gitleaks` searches the **full git history** (`GIT_DEPTH: 0`) for passwords or API keys that were committed by mistake.

Both are in the same stage, so they run **at the same time**.

### `build`
```yaml
image: docker:27
services: [docker:27-dind]
```
`dind` means "Docker-in-Docker": a small Docker engine runs next to the job so it can run `docker build`. The image is tagged with the **commit SHA**, so every version has a unique name, and then pushed to the GitLab Container Registry (**Deploy → Container Registry**).

### `container-scan`
Trivy downloads the image you just pushed and checks the OS packages and npm packages inside it. If it finds a HIGH or CRITICAL bug that has a fix, the job fails and **deploy does not run**.

### `deploy`
1. Installs `ssh` and `curl`.
2. SSHes into the server and runs `docker compose pull` + `up -d` with the new `IMAGE_TAG`.
3. Calls `https://APP_DOMAIN/health`. If the app does not answer after 5 tries, the job fails, so you know right away.

`environment: production` makes the deploy show up in **Operate → Environments**. From there you can click **Rollback** to redeploy an older version.

Want a manual approve button before deploy? Uncomment `when: manual`.

---

## 6. Common Errors and Fixes

| Error | Reason | Fix |
|-------|--------|-----|
| `Cannot connect to the Docker daemon` | `dind` service missing or TLS mismatch | Keep `services: [docker:27-dind]` and `DOCKER_TLS_CERTDIR: "/certs"` |
| `Load key ...: invalid format` | Key pasted wrong | Use type **File**, paste the full key, and add a new line at the end |
| `Permission denied (publickey)` | Public key not on the server | Add it to `~/.ssh/authorized_keys` of `SSH_USER` |
| Variable is empty in the job | It is **protected** but the branch is not | Protect the branch, or untick "Protect variable" |
| `npm ci` fails | `package-lock.json` missing | Run `npm install` locally and commit the lock file |
| Trivy fails the build | Vulnerable base image or package | Update the base image (`node:24-alpine`) or the package, then push again |
| SAST jobs do not appear | No supported files found | Make sure your code has `.js` / `.ts` files in the repo |

---

## 7. GitHub Actions vs GitLab CI (Quick Map)

| GitHub Actions | GitLab CI |
|----------------|-----------|
| `.github/workflows/ci-cd.yml` | `.gitlab-ci.yml` |
| `jobs:` + `needs:` | `stages:` (run in order) + optional `needs:` |
| `runs-on: ubuntu-latest` | `image: node:24-alpine` |
| `uses: actions/checkout` | Automatic (GitLab clones for you) |
| Secrets & variables | Settings → CI/CD → Variables |
| GHCR + `GITHUB_TOKEN` | GitLab Registry + `CI_REGISTRY_PASSWORD` |
| CodeQL | SAST template |
| `if: github.ref == 'refs/heads/main'` | `rules: - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH` |
| `environment: production` | `environment: name: production` |

---

## 8. Checklist

- [ ] `.gitlab-ci.yml` is in the repo root
- [ ] Variables `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY` (File), `APP_DOMAIN` added
- [ ] `main` is protected and "Pipelines must succeed" is on
- [ ] Server has Docker, `~/app/docker-compose.yml` points to the GitLab image
- [ ] Deploy token login done on the server (private projects)
- [ ] First push to `main` is green, and `/health` answers

---

**Practice:** [Interview questions with answers](../interview-questions/gitlab-ci.md)
