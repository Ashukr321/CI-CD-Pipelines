**English** | [Hinglish](README.hinglish.md) | [हिंदी](README.hi.md)

# Jenkins CI/CD for Node.js

A simple guide to building, testing, scanning, and deploying a Node.js app with **Jenkins**.
The full pipeline file is [`Jenkinsfile`](Jenkinsfile). The app, `Dockerfile`, and server files are the same as in the [Integration Guide](../current-stable-cicd-tools/INTEGRATION_GUIDE.md).

---

## 1. What is Jenkins?

Jenkins is a free, open-source **automation server**. Unlike GitHub Actions or GitLab CI, it is **not hosted for you**: you install it on your own server (or a Docker container) and manage it yourself.

Think of Jenkins as a **robot worker** you hire. You give it a to-do list (the `Jenkinsfile`), and every time code is pushed, it follows that list: test, scan, build, deploy.

**Why people still use Jenkins:**
- Full control: runs on your machine, works with any Git host (GitHub, GitLab, Bitbucket)
- 1,800+ plugins
- No per-minute billing

**The cost:** you must install, update, back up, and secure it yourself.

---

## 2. Key Words (in simple words)

| Word | Meaning |
|------|---------|
| **Controller** | The main Jenkins server with the web UI. It plans the work. |
| **Agent** (node) | A machine that runs the work. It can be the controller itself or another server. |
| **Jenkinsfile** | The to-do list, written in Groovy, kept in your repo. |
| **Pipeline** | All the steps from code to deploy. |
| **Stage** | A named block, like `Test` or `Deploy`. Shown as a box in the UI. |
| **Step** | One command inside a stage, like `sh 'npm test'`. |
| **Declarative** | The simple, structured Jenkinsfile style (`pipeline { ... }`). Use this one. |
| **Multibranch Pipeline** | A job type that finds every branch with a `Jenkinsfile` and builds it. |
| **Credentials** | Jenkins' safe store for passwords and keys. Jobs read them by **ID**. |
| **Plugin** | An add-on that gives Jenkins a new feature (Docker, SSH, Git...). |
| **Webhook** | A message GitHub/GitLab sends to Jenkins on every push, so builds start right away. |

---

## 3. How the Pipeline Flows

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../diagrams/svg/jenkins-pipeline-dark.svg">
  <img src="../diagrams/svg/jenkins-pipeline-light.svg" alt="Jenkins pipeline: a git push webhook reaches the controller, an agent runs Test and Security on every branch, then Build & Push and Deploy only on main">
</picture>

<details>
<summary>Text version</summary>

```
git push ──webhook──► Jenkins controller ──► agent runs the Jenkinsfile
                                              │
   ┌──────┐   ┌────────────────────┐   ┌──────────────────┐   ┌────────┐
   │ Test │ → │ Security (parallel)│ → │ Build & Push     │ → │ Deploy │
   │ lint │   │ npm audit │gitleaks│   │ docker build     │   │ ssh +  │
   │ jest │   │                    │   │ trivy scan, push │   │ curl   │
   └──────┘   └────────────────────┘   └──────────────────┘   └────────┘
   (every branch)                      (only on main branch)
```

</details>

If a stage fails, Jenkins stops and marks the build red. Later stages do not run.

---

## 4. Install Jenkins (Docker, the easy way)

Run this on your CI server. A separate server is best, but the app server is fine for learning:

```bash
docker network create jenkins
docker volume create jenkins_home

docker run -d --name jenkins --restart unless-stopped \
  -p 8080:8080 -p 50000:50000 \
  -v jenkins_home:/var/jenkins_home \
  -v /var/run/docker.sock:/var/run/docker.sock \
  jenkins/jenkins:lts-jdk21
```

The Jenkinsfile runs `docker` commands, so the Jenkins container needs the Docker CLI and access to the socket:

```bash
docker exec -u root jenkins bash -c "apt-get update && apt-get install -y docker.io curl openssh-client"
docker exec -u root jenkins bash -c "groupadd -f -g $(stat -c %g /var/run/docker.sock) dockerhost && usermod -aG dockerhost jenkins"
docker restart jenkins
```

> Giving Jenkins the Docker socket is the same as giving it root on that machine. Only trusted people should be able to change Jenkinsfiles.

Open `http://<server-ip>:8080`, then get the first password:

```bash
docker exec jenkins cat /var/jenkins_home/secrets/initialAdminPassword
```

Choose **Install suggested plugins**, then create your admin user.

---

## 5. One-Time Setup

### Step 1: Install plugins
**Manage Jenkins → Plugins → Available**, install:
- **Docker Pipeline** (for `agent { docker { ... } }`)
- **SSH Agent** (for `sshagent`)
- **GitHub** or **GitLab** plugin (for webhooks)

Pipeline, Git, and Credentials Binding come with the suggested plugins.

### Step 2: Add credentials
**Manage Jenkins → Credentials → System → Global credentials → Add Credentials**:

| ID | Kind | Value |
|----|------|-------|
| `registry-creds` | Username with password | GitHub username + a Personal Access Token with `write:packages` |
| `deploy-ssh-key` | SSH Username with private key | Username `deploy` + the private key |
| `github-creds` | Username with password | GitHub username + PAT with `repo` (to clone private repos) |

The **ID** must match the Jenkinsfile exactly.

### Step 3: Create the job
1. **New Item → Multibranch Pipeline** → name it `my-node-app`.
2. **Branch Sources → Add source → GitHub**, select `github-creds`, paste the repo URL.
3. **Build Configuration:** by Jenkinsfile, Script Path `Jenkinsfile`.
4. Save. Jenkins scans the repo and starts a build for each branch.

### Step 4: Webhook (so builds start on push)
In GitHub: **Repo → Settings → Webhooks → Add webhook**
- Payload URL: `http://<jenkins-host>:8080/github-webhook/`
- Content type: `application/json`, event: **Just the push event**

### Step 5: Edit the `environment` block
Open [`Jenkinsfile`](Jenkinsfile) and set your own `IMAGE`, `APP_DOMAIN`, `SSH_HOST`, and `SSH_USER`.

### Step 6: Server
Follow [Stage 6 of the Integration Guide](../current-stable-cicd-tools/INTEGRATION_GUIDE.md#stage-6-deploy-server-setup). The `docker-compose.yml` image must match `IMAGE` in the Jenkinsfile.

---

## 6. The Jenkinsfile, Explained Block by Block

### `agent any`
Run on any free agent. Some stages override this with their own Docker agent.

### `options`
- `timestamps()`: adds time to each log line.
- `timeout(30 min)`: kills a stuck build.
- `disableConcurrentBuilds()`: two deploys never run at the same time.
- `buildDiscarder`: keeps only the last 20 builds, so the disk does not fill up.

### `environment`
Values every stage can read as `$NAME`. `npm_config_cache` points npm to the workspace, because the Docker container cannot write to `/.npm`.

### `stage('Test')`
```groovy
agent { docker { image 'node:24-alpine'; reuseNode true } }
```
Runs the steps **inside a fresh Node.js container**, so the agent does not need Node installed. `reuseNode true` keeps the same workspace folder. The `coverage/` folder is archived, and you can download it from the build page.

### `stage('Security')` with `parallel`
`npm audit` and Gitleaks run **at the same time** to save minutes. Gitleaks runs as a Docker container that scans the repo folder.

### `stage('Build & Push Image')`
- `when { branch 'main' }`: only runs on `main` (works in Multibranch jobs).
- Builds the image, tagged with `$GIT_COMMIT` (Jenkins gives this variable).
- **Trivy** scans it. HIGH/CRITICAL problems fail the build **before** the image is pushed.
- `withCredentials` puts the registry login into `REG_USER` / `REG_PASS` only for this block. Jenkins hides them as `****` in the logs.

### `stage('Deploy')`
- `sshagent` loads the SSH key just for this block.
- SSH into the server, pull the new image, restart the app.
- `curl` the `/health` URL. If it fails 5 times, the build goes red.
- Uncomment `input message: ...` to get a **Proceed / Abort** button before deploying.

### `post`
Runs after all stages: `success`, `failure`, `always`. A good place to send Slack or email messages.

**Rollback:** open an older green build, then click **Replay** (or SSH and run `IMAGE_TAG=<old-sha> docker compose up -d app`).

---

## 7. Common Errors and Fixes

| Error | Reason | Fix |
|-------|--------|-----|
| `docker: not found` | Docker CLI not inside the Jenkins container | Run the `apt-get install docker.io` step above |
| `permission denied ... docker.sock` | `jenkins` user not in the socket's group | Run the `groupadd`/`usermod` step, then restart Jenkins |
| `Invalid agent type "docker"` | Docker Pipeline plugin missing | Install **Docker Pipeline** |
| `No such DSL method 'sshagent'` | SSH Agent plugin missing | Install **SSH Agent** |
| `npm ERR! EACCES ... /.npm` | npm cache path not writable | Keep `npm_config_cache = "${WORKSPACE}/.npm"` |
| `when { branch 'main' }` stage always skipped | Job is a normal Pipeline, not Multibranch | Use a **Multibranch Pipeline** job |
| `could not find credentials 'registry-creds'` | ID typo | The credential ID must match exactly |
| Builds do not start on push | Webhook not reaching Jenkins | Check **Recent Deliveries** in GitHub; Jenkins must be reachable from the internet |

---

## 8. GitHub Actions vs Jenkins (Quick Map)

| GitHub Actions | Jenkins |
|----------------|---------|
| Hosted by GitHub | You host it yourself |
| `.github/workflows/ci-cd.yml` (YAML) | `Jenkinsfile` (Groovy) |
| `jobs:` | `stages { stage('...') { } }` |
| `runs-on: ubuntu-latest` | `agent any` / `agent { docker { ... } }` |
| `needs: [test]` | Stages run in order by default |
| Jobs run in parallel by default | Use `parallel { }` |
| `secrets.NAME` | `withCredentials` / `sshagent` + credential ID |
| `if: github.ref == 'refs/heads/main'` | `when { branch 'main' }` |
| `environment` reviewers | `input message: 'Deploy?'` |
| Marketplace actions | Plugins |

---

## 9. Checklist

- [ ] Jenkins running, admin user created, suggested plugins installed
- [ ] Docker CLI works inside Jenkins (`docker exec jenkins docker ps`)
- [ ] Plugins: Docker Pipeline, SSH Agent, GitHub/GitLab
- [ ] Credentials `registry-creds`, `deploy-ssh-key`, `github-creds` added
- [ ] Multibranch Pipeline job created, webhook added
- [ ] `environment` block edited with your image, domain, and server
- [ ] First push to `main` is green, and `/health` answers
