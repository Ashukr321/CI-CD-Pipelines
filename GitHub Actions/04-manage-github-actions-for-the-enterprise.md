# Domain 4: Manage GitHub Actions for the enterprise (15%)

This domain is about running Actions at organization and enterprise scale: sharing workflows and actions through templates, reusable workflows, and internal repositories; controlling which actions may run; choosing, configuring, grouping, and maintaining runners; and scoping secrets correctly.

## Distribute actions and workflows to the enterprise

### Q1. How do you reuse templates for actions and workflows?

**English**

There are two mechanisms, and they behave differently.

| | Workflow templates | Reusable workflows |
|---|---|---|
| Where | `workflow-templates/` in the org's `.github` repository | `.github/workflows/` of any repo, with `on: workflow_call` |
| How used | Copied once via **Actions > New workflow** | Called at job level: `jobs.<id>.uses: org/repo/.github/workflows/x.yml@ref` |
| Updates | Copies do not change when the template changes | Every caller gets changes at the ref it points to |
| Best for | Starter files teams customize | Standard, centrally maintained pipelines |

A workflow template needs a YAML file and a matching `<name>.properties.json` (with `name`, `description`, optional `iconName`, `categories`, `filePatterns`). The `$default-branch` placeholder is replaced on use. The `.github` repository must be public for templates to be used by public repositories; on GitHub Enterprise Cloud it can be private or internal so templates are available to private or internal repositories. For steps (not jobs), share a composite action instead.

**Steps / Example**

Template in `octo-org/.github`:

```text
.github/                       # repository named ".github"
  workflow-templates/
    node-ci.yml
    node-ci.properties.json
```

```json
{
  "name": "Octo Node CI",
  "description": "Standard Node.js CI for Octo teams.",
  "iconName": "octicon package",
  "categories": ["JavaScript", "Node"],
  "filePatterns": ["package.json$"]
}
```

Reusable workflow in `octo-org/shared-workflows/.github/workflows/node-ci.yml`:

```yaml
name: Reusable Node CI
on:
  workflow_call:
    inputs:
      node-version:
        type: string
        default: "22"
    secrets:
      NPM_TOKEN:
        required: false
    outputs:
      version:
        description: Package version
        value: ${{ jobs.build.outputs.version }}
jobs:
  build:
    runs-on: ubuntu-latest
    outputs:
      version: ${{ steps.v.outputs.version }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ inputs.node-version }}
      - run: npm ci && npm test
        env:
          NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}
      - id: v
        run: echo "version=$(node -p "require('./package.json').version")" >> "$GITHUB_OUTPUT"
```

Caller:

```yaml
name: CI
on: [push, pull_request]
jobs:
  ci:
    uses: octo-org/shared-workflows/.github/workflows/node-ci.yml@v1
    with:
      node-version: "20"
    secrets: inherit
  report:
    needs: ci
    runs-on: ubuntu-latest
    steps:
      - run: echo "Built version ${{ needs.ci.outputs.version }}"
```

**Hinglish**

Do tareeke: workflow templates (org ke `.github` repo ke `workflow-templates/` mein, ek baar copy hote hain) aur reusable workflows (`on: workflow_call`, job level par `uses:` se call hote hain aur central update milta hai). Steps share karne hon to composite action use karo.

**हिन्दी**

दो तरीके हैं: workflow templates (organization की `.github` repository के `workflow-templates/` में, एक बार copy होते हैं) और reusable workflows (`on: workflow_call`, job level पर `uses:` से call होते हैं और central update मिलता है)। Steps share करने हों तो composite action का उपयोग करें।

> **Exam tip:** A reusable workflow is called with `uses` at the **job** level (no `runs-on`, no `steps` in that job). `secrets: inherit` works only within the same organization or enterprise. Env variables set in the caller's `env` are not passed to the called workflow.

---

### Q2. What is a good approach for managing reusable components?

**English**

Treat shared workflows and actions as products:

- **Storage**: keep reusable workflows in a dedicated repository (for example `org/shared-workflows`) and each published action in its own repository (or a clearly structured actions monorepo for internal-only actions). Use internal visibility on Enterprise Cloud so every org can use them.
- **Naming**: use clear, consistent names such as `action-<verb>-<noun>` for actions and `<language>-<purpose>.yml` for workflows; document inputs and outputs in a README.
- **Versioning**: semver tags plus a moving major tag; callers pin `@v1` or a full SHA, never `@main` in production.
- **Ownership and review**: `CODEOWNERS`, branch protection or rulesets, required reviews, and CI that tests each component.
- **Maintenance**: Dependabot for the components' own action and package dependencies, a changelog, deprecation notices (`deprecationMessage` on inputs), and a support channel.
- **Limits to remember**: reusable workflows can be nested up to 10 levels, and one workflow file can call up to 50 unique reusable workflows (including nested ones).

**Steps / Example**

```text
octo-org/shared-workflows          (internal)
  .github/workflows/node-ci.yml
  .github/workflows/docker-publish.yml
  .github/workflows/test.yml        # tests the reusable workflows
  CODEOWNERS                        # * @octo-org/platform-team
  README.md
octo-org/action-setup-toolchain    (internal)
octo-org/action-notify-teams       (internal)
```

```yaml
# .github/dependabot.yml in each consuming repo
version: 2
updates:
  - package-ecosystem: github-actions
    directory: /
    schedule:
      interval: weekly
```

**Hinglish**

Reusable components ko product ki tarah manage karo: alag repo mein store karo (enterprise ke liye internal), clear naming, semver aur major tag, CODEOWNERS aur reviews, Dependabot, changelog aur deprecation notices. Reusable workflows 10 level tak nest ho sakte hain.

**हिन्दी**

Reusable components को product की तरह manage करें: अलग repository में रखें (enterprise के लिए internal), स्पष्ट naming, semver और major tag, CODEOWNERS और reviews, Dependabot, changelog और deprecation notices। Reusable workflows 10 levels तक nest हो सकते हैं।

> **Exam tip:** Callers reference a reusable workflow by `owner/repo/.github/workflows/file.yml@ref`; a local one in the same repo can be `./.github/workflows/file.yml` (no ref, uses the caller's commit).

---

### Q3. How do you distribute actions within an enterprise?

**English**

Put each action in an **internal** repository (Enterprise Cloud or Server) and in its **Settings > Actions > General > Access**, choose "Accessible from repositories in the 'ENTERPRISE' enterprise". Every repository in every organization of the enterprise can then reference it with `uses: org/action-repo@v1`, without making it public. For a single organization, a private repository with org access works the same way. On GitHub Enterprise Server, public Marketplace actions can be used through GitHub Connect, or synced into the server with the `actions-sync` tool for air-gapped instances.

**Steps / Example**

1. Create `octo-org/action-setup-toolchain` with visibility **Internal**.
2. Add `action.yml`, tag `v1.0.0` and `v1`.
3. **Settings > Actions > General > Access** > "Accessible from repositories in the enterprise".
4. Make sure the enterprise and org actions policies allow enterprise actions (Q5).
5. Use it from any org in the enterprise:

```yaml
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: octo-org/action-setup-toolchain@v1
        with:
          version: "3.2"
```

**Hinglish**

Enterprise mein action share karne ke liye use internal repo mein rakho aur Settings > Actions > General > Access mein enterprise ko access do. Fir kisi bhi org ka repo `uses: org/repo@v1` se use kar sakta hai. Ek org ke liye private repo bhi chalega.

**हिन्दी**

Enterprise में action share करने के लिए उसे internal repository में रखें और Settings > Actions > General > Access में enterprise को access दें। फिर किसी भी organization की repository `uses: org/repo@v1` से उसका उपयोग कर सकती है। एक organization के लिए private repository भी काम करेगी।

> **Exam tip:** Internal visibility exists only for enterprise accounts. On GitHub Enterprise Server, GitHub Connect gives access to GitHub.com actions; `actions-sync` copies them for instances without internet.

---

### Q4. How do you control access to actions and reusable workflows?

**English**

Access is controlled at three points:

1. **Where the action lives**: repository visibility plus the Actions **Access** setting decides who can reference a private or internal action or reusable workflow.
2. **Which actions may run**: the allowed-actions policy at enterprise, organization, and repository level (Q5). Lower levels can only be stricter.
3. **What an action can do once running**: `permissions` for `GITHUB_TOKEN` (default read-only recommended), environments with required reviewers and deployment branch rules, and secrets scoped to selected repositories or environments.

You can also restrict runner groups to selected workflows (for example only `org/shared-workflows/.github/workflows/deploy.yml@refs/heads/main`), so only an approved reusable workflow can use production runners.

**Steps / Example**

```yaml
# In each workflow: least privilege for GITHUB_TOKEN
permissions:
  contents: read
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production        # protected by required reviewers
    permissions:
      contents: read
      id-token: write              # only this job may request OIDC tokens
    steps:
      - uses: actions/checkout@v4
      - run: ./deploy.sh
```

Org default token permission: **Org Settings > Actions > General > Workflow permissions > Read repository contents and packages permissions**.

**Hinglish**

Access teen jagah control hota hai: action kahan rakha hai (visibility aur Access setting), kaun se actions chal sakte hain (allowed-actions policy), aur chalne ke baad kya kar sakta hai (`permissions`, environments, scoped secrets). Runner groups ko selected workflows tak bhi limit kar sakte ho.

**हिन्दी**

Access तीन जगह control होता है: action कहाँ रखा है (visibility और Access setting), कौन से actions चल सकते हैं (allowed-actions policy), और चलने के बाद क्या कर सकता है (`permissions`, environments, scoped secrets)। Runner groups को selected workflows तक भी सीमित किया जा सकता है।

> **Exam tip:** An organization cannot loosen a policy set by the enterprise, and a repository cannot loosen its organization's policy.

---

### Q5. What organizational use policies exist for GitHub Actions?

**English**

Under **Organization Settings > Actions > General** (and the same under **Enterprise > Policies > Actions**):

- **Policies (which repos)**: enable Actions for all repositories, selected repositories, or disable.
- **Allowed actions and reusable workflows**: allow all; allow only actions in this organization (or enterprise); or allow these plus selected non-org actions: actions created by GitHub, Marketplace verified creators, and an explicit allow list with patterns such as `octo-org/*`, `docker/login-action@*`, or a specific SHA. Prefixing an entry with `!` blocks it. You can also **require actions to be pinned to a full-length commit SHA**.
- **Workflow permissions**: default `GITHUB_TOKEN` permissions (read-only or read/write) and whether Actions can create and approve pull requests.
- **Fork pull request workflows**: require approval for workflows from outside collaborators or first-time contributors; for private repos, whether fork PRs run at all, get write tokens, or get secrets.
- **Artifact and log retention**: maximum days.
- **Runners**: whether repositories can add their own self-hosted runners, and which runner groups repos can use.

**Steps / Example**

1. **Org Settings > Actions > General**.
2. Choose **Allow octo-org, and select non-octo-org, actions and reusable workflows**.
3. Tick **Allow actions created by GitHub**; in the list enter:

```text
docker/login-action@*,
docker/build-push-action@*,
aws-actions/configure-aws-credentials@*,
!some-org/risky-action@*
```

4. Optionally tick **Require actions to be pinned to a full-length commit SHA**.
5. Set **Workflow permissions** to read-only.

A blocked action produces a run failure such as: "The action some-org/risky-action@v1 is not allowed in octo-org because all actions must be from a repository owned by octo-org or match one of the patterns...".

**Hinglish**

Org Settings > Actions > General mein policies: kaun se repos Actions use karein, kaun se actions allowed hain (sab, sirf org ke, ya GitHub/verified/allow list ke saath, `!` se block), SHA pinning zaroori, default `GITHUB_TOKEN` permissions, fork PR approval, retention aur self-hosted runners.

**हिन्दी**

Org Settings > Actions > General में policies: कौन सी repositories Actions उपयोग करें, कौन से actions allowed हैं (सभी, केवल organization के, या GitHub/verified/allow list के साथ, `!` से block), SHA pinning अनिवार्य, default `GITHUB_TOKEN` permissions, fork PR approval, retention और self-hosted runners।

> **Exam tip:** Actions in the same repository (local actions) and actions owned by the organization are always allowed when you choose "Allow OWNER actions"; the allow list is for everything else.

---

## Manage runners for the enterprise

### Q6. What is the effect of IP allow lists on GitHub-hosted and self-hosted runners?

**English**

An IP allow list on an organization or enterprise blocks access to its private resources (web UI, API, Git, packages) from any IP not on the list. Standard **GitHub-hosted runners** use large, changing IP ranges, so with an allow list on they usually cannot clone private repos, call the API, or pull packages of that org; workflows fail with 403-style errors. Adding all GitHub-hosted ranges from the `meta` API is not practical or recommended. **Self-hosted runners** work if their egress (public) IP addresses are added to the allow list. Other options: **larger runners with static IP addresses**, or Azure private networking for GitHub-hosted runners, whose fixed ranges you add to the list. If installed GitHub Apps need access, enable "IP allow list configuration for installed GitHub Apps".

**Steps / Example**

1. **Org (or Enterprise) Settings > Authentication security > IP allow list**: add each self-hosted runner's egress IP or NAT range, and any static-IP larger-runner ranges.
2. Move private-resource jobs to those runners:

```yaml
jobs:
  build:
    # self-hosted runners whose NAT IP is on the allow list
    runs-on: [self-hosted, linux, x64]
    steps:
      - uses: actions/checkout@v4
```

```bash
# GitHub-hosted runner IP ranges (large and changing)
curl -s https://api.github.com/meta | jq '.actions | length'
```

**Hinglish**

IP allow list on ho to standard GitHub-hosted runners ke badalte IP block ho jaate hain aur private resources access nahi hote. Self-hosted runners ke egress IP list mein daalo, ya static IP wale larger runners / Azure private networking use karo.

**हिन्दी**

IP allow list चालू हो तो standard GitHub-hosted runners के बदलते IP block हो जाते हैं और private resources access नहीं होते। Self-hosted runners के egress IP list में जोड़ें, या static IP वाले larger runners / Azure private networking का उपयोग करें।

> **Exam tip:** Static IP addresses are a feature of larger runners (Team/Enterprise plans), not of standard GitHub-hosted runners.

---

### Q7. How do you select appropriate runners for a workload?

**English**

Match the job's needs to the runner:

- **OS and architecture**: `ubuntu-latest`, `windows-latest`, `macos-latest`, ARM images such as `ubuntu-24.04-arm`.
- **More CPU, RAM, GPU, or static IPs**: GitHub-hosted **larger runners**, selected by the runner group or the label you gave them.
- **Access to private networks, special hardware, licensed software, or long jobs (over 6 hours)**: self-hosted runners.
- **Security isolation**: GitHub-hosted runners or ephemeral self-hosted runners (one job per runner); never persistent self-hosted runners for public repositories.
- **Cost**: standard GitHub-hosted minutes are free for public repos; private repos use plan minutes with OS multipliers; self-hosted runners use your own compute.

`runs-on` takes a label, a list of labels (the runner must have all of them), or a `group` with optional `labels`.

**Steps / Example**

```yaml
jobs:
  unit:
    runs-on: ubuntu-latest
  ios:
    runs-on: macos-latest
  arm:
    runs-on: ubuntu-24.04-arm
  big-build:
    runs-on:
      group: large-linux          # larger runners or self-hosted group
      labels: ubuntu-22.04-16core
  gpu-train:
    runs-on: [self-hosted, linux, x64, gpu]
    timeout-minutes: 1440
```

**Hinglish**

Workload ke hisaab se runner chuno: OS/architecture ke liye GitHub-hosted labels, zyada CPU/RAM/GPU ya static IP ke liye larger runners, private network, special hardware ya 6 ghante se lambe jobs ke liye self-hosted. `runs-on` mein label, labels ki list, ya `group` de sakte ho.

**हिन्दी**

Workload के अनुसार runner चुनें: OS/architecture के लिए GitHub-hosted labels, अधिक CPU/RAM/GPU या static IP के लिए larger runners, private network, विशेष hardware या 6 घंटे से लंबे jobs के लिए self-hosted। `runs-on` में label, labels की list, या `group` दिया जा सकता है।

> **Exam tip:** With a label list, a runner must match **all** labels. A job waits in the queue (up to 24 hours) if no matching runner is online.

---

### Q8. What are the differences between GitHub-hosted and self-hosted runners?

**English**

| | GitHub-hosted | Self-hosted |
|---|---|---|
| Managed by | GitHub (OS patches, tools, images) | You (hardware, OS, tools, security, updates of the OS) |
| Environment | Fresh, clean VM per job | Persistent unless configured ephemeral |
| Software | Preinstalled tools, updated weekly | Only what you install |
| Network | Public internet, no access to your private network | Can reach your private network and hardware |
| Job time limit | 6 hours per job | 5 days per job |
| Cost | Free for public repos; plan minutes for private | No GitHub minute charge; you pay for the machine |
| Scaling | Automatic | You scale (for example Actions Runner Controller on Kubernetes) |
| Public repos | Safe | Not recommended (fork PRs can run code on your machine) |

Both have a workflow run limit of 35 days and the same runner application protocol.

**Steps / Example**

```yaml
jobs:
  public-ci:
    runs-on: ubuntu-latest                    # clean VM, nothing to maintain
  integration:
    runs-on: [self-hosted, linux, intranet]   # reaches internal DB at 10.0.0.5
    steps:
      - run: curl -sf http://10.0.0.5:8080/health
```

**Hinglish**

GitHub-hosted: GitHub manage karta hai, har job ke liye fresh VM, tools preinstalled, 6 ghante limit, private network access nahi. Self-hosted: aap manage karte ho, persistent ho sakta hai, private network aur special hardware access, 5 din limit, public repo ke liye risky.

**हिन्दी**

GitHub-hosted: GitHub manage करता है, हर job के लिए नई VM, tools पहले से installed, 6 घंटे की सीमा, private network access नहीं। Self-hosted: आप manage करते हैं, persistent हो सकता है, private network और विशेष hardware access, 5 दिन की सीमा, public repository के लिए जोखिम भरा।

> **Exam tip:** Self-hosted runners do not get a clean environment per job unless you use `--ephemeral` (or autoscaling with ARC); leftover files and credentials can leak between jobs.

---

### Q9. How do you configure self-hosted runners for the enterprise (proxies, labels, networking)?

**English**

Runners can be registered at repository, organization, or enterprise level. Download the runner application from **Settings > Actions > Runners > New self-hosted runner**, then run `config.sh` (Linux/macOS) or `config.cmd` (Windows) with a short-lived registration token, and install it as a service.

- **Labels**: every runner gets `self-hosted`, an OS label (`linux`, `windows`, `macOS`), and an architecture label (`x64`, `ARM`, `ARM64`). Add custom labels with `--labels` or in the UI.
- **Proxy**: set `https_proxy`, `http_proxy`, and `no_proxy` as environment variables, or put them in a `.env` file in the runner's application directory before starting the service.
- **Networking**: the runner only needs **outbound HTTPS (443)** to GitHub (long polling); no inbound ports. Allow `github.com`, `api.github.com`, `*.actions.githubusercontent.com`, `codeload.github.com`, `results-receiver.actions.githubusercontent.com`, `*.blob.core.windows.net`, `objects.githubusercontent.com`, `pkg.actions.githubusercontent.com`, and `ghcr.io` / `*.pkg.github.com` if you use packages. For GitHub Enterprise Server, allow the server's hostname instead.
- **Ephemeral**: `--ephemeral` makes the runner take one job and unregister; use with autoscaling.

**Steps / Example**

```bash
# Linux, org-level runner
mkdir actions-runner && cd actions-runner
curl -o runner.tar.gz -L https://github.com/actions/runner/releases/download/v2.329.0/actions-runner-linux-x64-2.329.0.tar.gz
tar xzf runner.tar.gz

cat > .env <<'EOF'
https_proxy=http://proxy.corp.local:3128
http_proxy=http://proxy.corp.local:3128
no_proxy=localhost,127.0.0.1,.corp.local
EOF

./config.sh --url https://github.com/octo-org \
  --token <REGISTRATION_TOKEN> \
  --name build-01 \
  --labels gpu,intranet \
  --runnergroup "Production" \
  --work _work \
  --unattended

sudo ./svc.sh install && sudo ./svc.sh start
```

(Take the current runner version and token from the "New self-hosted runner" page.)

```yaml
jobs:
  train:
    runs-on: [self-hosted, linux, gpu]
```

**Hinglish**

Runner ko repo, org ya enterprise level par register karo: `config.sh --url --token --labels --runnergroup`, phir service install karo. Default labels `self-hosted`, OS aur architecture hote hain. Proxy `.env` file ya `https_proxy`/`no_proxy` env se. Network mein sirf outbound 443 GitHub domains tak chahiye, inbound port nahi.

**हिन्दी**

Runner को repository, organization या enterprise level पर register करें: `config.sh --url --token --labels --runnergroup`, फिर service install करें। Default labels `self-hosted`, OS और architecture होते हैं। Proxy `.env` file या `https_proxy`/`no_proxy` env से। Network में केवल outbound 443 GitHub domains तक चाहिए, inbound port नहीं।

> **Exam tip:** Self-hosted runners poll GitHub over outbound HTTPS; you never open inbound firewall ports. Registration tokens expire after one hour.

---

### Q10. How do you manage self-hosted runners with runner groups?

**English**

Runner groups control which organizations, repositories, and workflows can use a set of runners. Enterprise-level groups can be shared with selected organizations; organization-level groups with selected repositories. Each group can also be limited to **selected workflows** (specific reusable workflow files at specific refs), and has an "Allow public repositories" switch that is off by default. New runners go to the **Default** group unless another is chosen. A runner belongs to exactly one group. Creating extra groups requires GitHub Team (organization) or an enterprise account.

**Steps / Example**

1. **Org Settings > Actions > Runner groups > New runner group**.
2. Name it `Production`, set **Repository access** to selected repos (`payments`, `web`).
3. Optionally set **Workflow access** to `octo-org/shared-workflows/.github/workflows/deploy.yml@refs/heads/main`.
4. Move runners into it (runner page > **Runner group**) or register with `--runnergroup Production`.
5. Target the group:

```yaml
jobs:
  deploy:
    runs-on:
      group: Production
      labels: [linux, x64]
    steps:
      - run: ./deploy.sh
```

```bash
# API: list org runner groups
gh api orgs/octo-org/actions/runner-groups -q '.runner_groups[].name'
```

**Hinglish**

Runner groups decide karte hain kaun se orgs, repos aur workflows runners use kar sakte hain. Enterprise group orgs ke saath share hota hai, org group repos ke saath. Public repos default mein blocked. Naya runner Default group mein jaata hai. `runs-on: group:` se target karo. Extra groups ke liye Team ya Enterprise plan chahiye.

**हिन्दी**

Runner groups तय करते हैं कि कौन सी organizations, repositories और workflows runners का उपयोग कर सकते हैं। Enterprise group organizations के साथ share होता है, organization group repositories के साथ। Public repositories default में blocked हैं। नया runner Default group में जाता है। `runs-on: group:` से target करें। अतिरिक्त groups के लिए Team या Enterprise plan चाहिए।

> **Exam tip:** Repository-level runners cannot be put in groups; groups exist at organization and enterprise level only.

---

### Q11. How do you monitor, troubleshoot, and update self-hosted runners?

**English**

- **Monitor**: **Settings > Actions > Runners** shows each runner's status: **Idle** (online, waiting), **Active** (running a job), **Offline** (not connected). The runner page shows the current job. The REST API (`GET /orgs/{org}/actions/runners`) and the `workflow_job` webhook (queued, in_progress, completed) feed dashboards and autoscalers.
- **Troubleshoot**: check the service (`sudo ./svc.sh status`, or `journalctl -u actions.runner.*`), and the logs in the runner's `_diag` folder: `Runner_*.log` (connection, job assignment) and `Worker_*.log` (job execution). Run `./run.sh --check --url <url> --pat <token>` to test network connectivity. Common causes: proxy or firewall blocking GitHub domains, wrong labels (job queued forever), runner group not granted to the repository, disk full, clock skew.
- **Update**: the runner auto-updates when a new version is released. If you disable this (`--disableupdate`, for example with immutable images), you must update yourself; a runner that is not updated within 30 days of a new release stops receiving jobs.
- **Clean-up**: self-hosted runners offline for more than 14 days are removed automatically (ephemeral runners after 1 day). Remove manually with `./config.sh remove --token <REMOVE_TOKEN>`.

**Steps / Example**

```bash
cd ~/actions-runner
sudo ./svc.sh status
ls _diag/
grep -i error _diag/Runner_*.log | tail -20
./run.sh --check --url https://github.com/octo-org --pat <PAT>

gh api orgs/octo-org/actions/runners -q '.runners[] | "\(.name) \(.status) busy=\(.busy)"'
```

**Hinglish**

Runners page par status dekho: Idle, Active, Offline. Problem ho to service status aur `_diag` folder ke `Runner_*.log` aur `Worker_*.log` padho; `run.sh --check` se network test karo. Runner auto-update hota hai; auto-update band kiya to 30 din ke andar update karo warna jobs nahi milengi. 14 din offline runner auto remove hota hai.

**हिन्दी**

Runners page पर status देखें: Idle, Active, Offline। समस्या हो तो service status और `_diag` folder के `Runner_*.log` और `Worker_*.log` पढ़ें; `run.sh --check` से network test करें। Runner auto-update होता है; auto-update बंद किया तो 30 दिनों में update करें वरना jobs नहीं मिलेंगी। 14 दिन offline runner अपने-आप हटा दिया जाता है।

> **Exam tip:** A job stuck in "Waiting for a runner to pick up this job" usually means no online runner has all the requested labels, or the runner group does not allow that repository.

---

## Manage encrypted secrets in the enterprise

### Q12. What is the scope of secrets in GitHub Actions?

**English**

Actions secrets exist at three levels:

| Level | Set by | Available to |
|---|---|---|
| Organization | Org owners (or custom role) | Repos chosen by the access policy: all, private (private + internal), or selected |
| Repository | Repo admins (or collaborators with the right role) | All workflows in that repository |
| Environment | Repo admins | Only jobs that reference the environment, after its protection rules pass |

There are no enterprise-level Actions secrets; share across organizations by setting them in each org (or by using OIDC to a cloud secret store). When the same name exists at several levels, the most specific wins: **environment > repository > organization**. Secrets are encrypted client-side with libsodium sealed boxes, masked in logs, limited to 48 KB, and capped at 1,000 per organization and 100 per repository and per environment. Secrets are not passed to workflows triggered by pull requests from forks (except a read-only `GITHUB_TOKEN`), and Dependabot-triggered workflows use Dependabot secrets instead.

**Steps / Example**

```bash
gh secret set API_KEY --org octo-org --visibility selected --repos "web,api"
gh secret set API_KEY --repo octo-org/web
gh secret set API_KEY --repo octo-org/web --env production
gh secret list --repo octo-org/web
```

**Hinglish**

Secrets teen level par hote hain: organization (all/private/selected repos), repository, aur environment. Enterprise level Actions secrets nahi hote. Same naam ho to environment > repository > organization. Size 48 KB tak, logs mein masked, fork PR ko secrets nahi milte.

**हिन्दी**

Secrets तीन level पर होते हैं: organization (all/private/selected repositories), repository, और environment। Enterprise level Actions secrets नहीं होते। एक ही नाम हो तो environment > repository > organization। Size 48 KB तक, logs में masked, fork PR को secrets नहीं मिलते।

> **Exam tip:** Secret names may contain only letters, numbers, and underscores, cannot start with a number or `GITHUB_`, and are case-insensitive.

---

### Q13. How do you access secrets in actions and workflows?

**English**

Workflows read secrets through the `secrets` context: `${{ secrets.NAME }}`. Actions cannot read secrets on their own; the workflow must pass them as an input (`with:`) or an environment variable (`env:`). Secrets cannot be referenced directly in `if:`; set them as an env var first and test `env.NAME`. Reusable workflows receive secrets only if the caller passes them explicitly (`secrets: NAME: ...`) or uses `secrets: inherit`. `GITHUB_TOKEN` is available automatically as `secrets.GITHUB_TOKEN` or `github.token`. Avoid putting secrets in command-line arguments (visible in process lists) and mask derived values with `::add-mask::`.

**Steps / Example**

```yaml
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production
    env:
      HAS_SLACK: ${{ secrets.SLACK_WEBHOOK != '' }}
    steps:
      - uses: actions/checkout@v4
      - uses: docker/login-action@v3
        with:                                      # secret as action input
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - name: Deploy
        env:                                       # secret as env var
          API_KEY: ${{ secrets.API_KEY }}
        run: ./deploy.sh                           # script reads $API_KEY
      - if: env.HAS_SLACK == 'true'                # not secrets.* in if
        env:
          SLACK_WEBHOOK: ${{ secrets.SLACK_WEBHOOK }}
        run: curl -s -X POST -d '{"text":"Deployed"}' "$SLACK_WEBHOOK"
```

In a JavaScript action, the input arrives with `core.getInput('password')` and is automatically masked because it came from a secret.

**Hinglish**

Workflow mein `${{ secrets.NAME }}` se secret padho. Action khud secret nahi padh sakta; use `with:` ya `env:` se do. `if:` mein seedha secret use nahi hota, pehle env mein daalo. Reusable workflow ko `secrets:` ya `secrets: inherit` se pass karo.

**हिन्दी**

Workflow में `${{ secrets.NAME }}` से secret पढ़ें। Action स्वयं secret नहीं पढ़ सकता; उसे `with:` या `env:` से दें। `if:` में सीधे secret उपयोग नहीं होता, पहले env में डालें। Reusable workflow को `secrets:` या `secrets: inherit` से pass करें।

> **Exam tip:** An unset secret evaluates to an empty string, not an error. Composite actions cannot use `secrets.*` directly; pass the value as an input.

---

### Q14. How do you create and manage organization-level secrets?

**English**

Org owners go to **Org Settings > Secrets and variables > Actions > New organization secret**, enter the name and value, and choose the **repository access policy**: All repositories, Private repositories (private and internal), or Selected repositories. The selection can be changed later without changing the value. Repository admins can see which org secrets their repo can use, but not the values. Use org secrets for values shared by many repositories (registry credentials, bot tokens) so they are rotated in one place. On GitHub Free, organization secrets cannot be used by private repositories.

**Steps / Example**

1. **Org Settings > Secrets and variables > Actions > New organization secret**.
2. Name `REGISTRY_TOKEN`, value, **Repository access: Selected repositories**, pick repos.
3. CLI and API:

```bash
gh secret set REGISTRY_TOKEN --org octo-org --visibility selected --repos "web,api" < token.txt
gh secret list --org octo-org
# Add one more repo to an existing org secret
REPO_ID=$(gh api repos/octo-org/worker -q .id)
gh api -X PUT orgs/octo-org/actions/secrets/REGISTRY_TOKEN/repositories/$REPO_ID
```

```yaml
# In octo-org/web
steps:
  - run: echo "$TOKEN" | docker login registry.octo.io -u bot --password-stdin
    env:
      TOKEN: ${{ secrets.REGISTRY_TOKEN }}
```

**Hinglish**

Org secret Org Settings > Secrets and variables > Actions se banao aur access policy chuno: All, Private (private + internal), ya Selected repositories. Ek jagah rotate hota hai. Repo admin naam dekh sakta hai, value nahi. GitHub Free par private repos org secrets use nahi kar sakte.

**हिन्दी**

Organization secret Org Settings > Secrets and variables > Actions से बनाएँ और access policy चुनें: All, Private (private + internal), या Selected repositories। यह एक जगह rotate होता है। Repository admin नाम देख सकता है, value नहीं। GitHub Free पर private repositories organization secrets का उपयोग नहीं कर सकतीं।

> **Exam tip:** "Private repositories" in the org secret policy includes internal repositories. The value of any secret can never be read back from the UI or API, only overwritten.

---

### Q15. How do you create and manage repository-level secrets?

**English**

Users with admin access (or a role with the secrets permission) go to **Repository Settings > Secrets and variables > Actions > New repository secret**. Repo secrets are available to every workflow in that repository (subject to fork and Dependabot rules) and override org secrets with the same name. For values that should only be used for a specific deployment target, use an **environment secret** instead, so required reviewers and branch rules protect it. Use **variables** (`vars.NAME`) for non-sensitive configuration.

**Steps / Example**

1. **Settings > Secrets and variables > Actions > Secrets > New repository secret**.
2. Or via CLI / REST:

```bash
gh secret set DB_PASSWORD --repo octo-org/web --body "s3cr3t-value"
gh secret set DB_PASSWORD --repo octo-org/web --env production --body "prod-value"
gh secret delete DB_PASSWORD --repo octo-org/web
# REST: PUT /repos/{owner}/{repo}/actions/secrets/{name} with encrypted_value + key_id
# (public key from GET /repos/{owner}/{repo}/actions/secrets/public-key)
```

```yaml
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - run: ./run-tests.sh
        env:
          DB_PASSWORD: ${{ secrets.DB_PASSWORD }}     # repo value
  deploy:
    runs-on: ubuntu-latest
    environment: production
    steps:
      - run: ./deploy.sh
        env:
          DB_PASSWORD: ${{ secrets.DB_PASSWORD }}     # environment value wins
```

**Hinglish**

Repo secret Settings > Secrets and variables > Actions se banao; ye repo ke sab workflows ko milta hai aur same naam ke org secret ko override karta hai. Deployment-specific secret ke liye environment secret use karo; non-sensitive values ke liye `vars`.

**हिन्दी**

Repository secret Settings > Secrets and variables > Actions से बनाएँ; यह repository के सभी workflows को मिलता है और उसी नाम के organization secret को override करता है। Deployment-specific secret के लिए environment secret का उपयोग करें; non-sensitive values के लिए `vars`।

> **Exam tip:** Through the REST API, secret values must be encrypted with the repository's public key (libsodium) before sending; `gh secret set` does this for you.

---

## Practice Tasks

Tasks 1, 3, and 6 work on a free personal account with public repositories. Tasks 2, 4, and 5 need an organization (a free organization is enough). Runner groups and internal repositories need GitHub Team or Enterprise and are not included as tasks.

### Task 1: Call a reusable workflow with inputs, secrets, and outputs

**Goal:** Build a reusable workflow and call it from another workflow, passing an input and a secret and reading an output.

**Solution — Steps**

1. In a public repo, add repository secret `GREETING_KEY` (any value).
2. `.github/workflows/reusable-build.yml`:

```yaml
name: Reusable build
on:
  workflow_call:
    inputs:
      target:
        type: string
        required: true
    secrets:
      key:
        required: true
    outputs:
      artifact-name:
        description: Name of the built artifact
        value: ${{ jobs.build.outputs.name }}
jobs:
  build:
    runs-on: ubuntu-latest
    outputs:
      name: ${{ steps.b.outputs.name }}
    steps:
      - id: b
        env:
          KEY: ${{ secrets.key }}
        run: |
          echo "Building for ${{ inputs.target }}; key length ${#KEY}"
          echo "name=app-${{ inputs.target }}" >> "$GITHUB_OUTPUT"
```

3. `.github/workflows/caller.yml`:

```yaml
name: Caller
on: workflow_dispatch
jobs:
  build:
    uses: ./.github/workflows/reusable-build.yml
    with:
      target: linux
    secrets:
      key: ${{ secrets.GREETING_KEY }}
  after:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - run: echo "Got ${{ needs.build.outputs.artifact-name }}"
```

4. Run **Caller** from the Actions tab.

**Verify:** The run graph shows `build / build` then `after`; logs show `key length` > 0 (value masked) and `Got app-linux`.

**Hinglish:** `workflow_call` wala reusable workflow banao jisme input, secret aur output ho. Caller job level par `uses:` se call kare, `with` aur `secrets` pass kare, aur `needs.build.outputs` se output padhe.

**हिन्दी:** `workflow_call` वाला reusable workflow बनाएँ जिसमें input, secret और output हों। Caller job level पर `uses:` से call करे, `with` और `secrets` pass करे, और `needs.build.outputs` से output पढ़े।

---

### Task 2: Org workflow template plus central reusable workflow (organization needed)

**Goal:** Give every org repository a starter workflow that calls a centrally maintained reusable workflow.

**Solution — Steps**

1. In the org, create public repo `shared-workflows` with `.github/workflows/lint.yml`:

```yaml
name: Org lint
on:
  workflow_call:
jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: |
          echo "Running org lint on $GITHUB_REPOSITORY"
          test -f README.md || { echo "::error::README.md is required"; exit 1; }
```

Tag it: `git tag v1 && git push origin v1`.

2. Create public repo `.github` with `workflow-templates/org-lint.yml`:

```yaml
name: Org lint
on:
  pull_request:
    branches: [$default-branch]
  push:
    branches: [$default-branch]
jobs:
  lint:
    uses: ORG/shared-workflows/.github/workflows/lint.yml@v1
```

and `workflow-templates/org-lint.properties.json`:

```json
{
  "name": "Org lint",
  "description": "Calls the organization's shared lint workflow.",
  "iconName": "octicon checklist",
  "categories": ["Automation"]
}
```

3. In another public org repo: **Actions > New workflow > Org lint > Configure > Commit**.

**Verify:** The new workflow runs and shows the job `lint / lint` from `shared-workflows`. Change the lint step in `shared-workflows`, move tag `v1`, and re-run: the consuming repo picks up the change without editing its own file.

**Hinglish:** `shared-workflows` mein reusable lint workflow banao aur `v1` tag karo. `.github` repo mein template daalo jo use call kare. Template se workflow banao; central workflow badalne par sab repos ko change mil jaata hai.

**हिन्दी:** `shared-workflows` में reusable lint workflow बनाएँ और `v1` tag करें। `.github` repository में template डालें जो उसे call करे। Template से workflow बनाएँ; central workflow बदलने पर सभी repositories को बदलाव मिल जाता है।

---

### Task 3: Register a self-hosted runner with custom labels

**Goal:** Run a job on your own machine using labels, and inspect runner status and logs.

**Solution — Steps**

1. In a **private** repo (do not use self-hosted runners on public repos): **Settings > Actions > Runners > New self-hosted runner**; pick your OS and follow the download commands shown.
2. Configure with a label and start interactively:

```bash
./config.sh --url https://github.com/YOUR-USER/YOUR-REPO --token <TOKEN-FROM-PAGE> \
  --name my-laptop --labels lab --unattended
./run.sh
```

(Windows: `.\config.cmd ...` and `.\run.cmd`.)

3. `.github/workflows/self-hosted.yml`:

```yaml
name: Self-hosted
on: workflow_dispatch
jobs:
  local:
    runs-on: [self-hosted, lab]
    steps:
      - run: |
          echo "Runner: $RUNNER_NAME on $RUNNER_OS/$RUNNER_ARCH"
          hostname
  missing:
    runs-on: [self-hosted, does-not-exist]
    timeout-minutes: 1
    steps:
      - run: echo never
```

4. Run it; then stop `run.sh` and check the Runners page; finally remove with `./config.sh remove --token <REMOVE-TOKEN>`.

**Verify:** Job `local` prints your machine's hostname. Job `missing` stays queued ("Waiting for a runner"); cancel it. The Runners page shows Active during the job, Idle after, Offline once stopped. `_diag/` contains `Runner_*.log` and `Worker_*.log`.

**Hinglish:** Private repo mein self-hosted runner register karo `--labels lab` ke saath. `runs-on: [self-hosted, lab]` wali job aapki machine par chalegi; galat label wali job queue mein atki rahegi. Runners page par Idle/Active/Offline status aur `_diag` logs dekho.

**हिन्दी:** Private repository में self-hosted runner `--labels lab` के साथ register करें। `runs-on: [self-hosted, lab]` वाली job आपकी machine पर चलेगी; गलत label वाली job queue में अटकी रहेगी। Runners page पर Idle/Active/Offline status और `_diag` logs देखें।

---

### Task 4: Org secret scoped to selected repositories (organization needed)

**Goal:** Create an organization secret available to one repository but not another.

**Solution — Steps**

1. In a free org with public repos `repo-a` and `repo-b`:

```bash
gh secret set SHARED_TOKEN --org ORG --visibility selected --repos repo-a --body "org-value-123"
```

2. Add the same workflow to both repos, `.github/workflows/secret-check.yml`:

```yaml
name: Secret check
on: workflow_dispatch
jobs:
  check:
    runs-on: ubuntu-latest
    env:
      HAS_TOKEN: ${{ secrets.SHARED_TOKEN != '' }}
    steps:
      - run: echo "Has SHARED_TOKEN? $HAS_TOKEN"
      - if: env.HAS_TOKEN == 'true'
        env:
          T: ${{ secrets.SHARED_TOKEN }}
        run: echo "Value is $T (masked)"
```

3. Run it in both repos. Then add `repo-b`:

```bash
REPO_ID=$(gh api repos/ORG/repo-b -q .id)
gh api -X PUT orgs/ORG/actions/secrets/SHARED_TOKEN/repositories/$REPO_ID
```

**Verify:** `repo-a` prints `true` and `Value is ***`; `repo-b` prints `false` until you add it, then `true`.

**Hinglish:** Org secret banao jo sirf `repo-a` ko milta ho. Dono repos mein check karo; `repo-b` mein empty milega. API se `repo-b` add karo, phir wahan bhi mil jaayega.

**हिन्दी:** Organization secret बनाएँ जो केवल `repo-a` को मिलता हो। दोनों repositories में जाँच करें; `repo-b` में खाली मिलेगा। API से `repo-b` जोड़ें, फिर वहाँ भी मिल जाएगा।

---

### Task 5: Restrict allowed actions with an org policy (organization needed)

**Goal:** Allow only GitHub-created actions plus one listed action, and see a blocked action fail.

**Solution — Steps**

1. **Org Settings > Actions > General > Policies**: choose **Allow ORG, and select non-ORG, actions and reusable workflows**.
2. Tick **Allow actions created by GitHub**. In the allow list enter `docker/login-action@*`. Save.
3. In an org repo, `.github/workflows/policy.yml`:

```yaml
name: Policy test
on: workflow_dispatch
jobs:
  allowed:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4                 # GitHub-created: allowed
      - run: echo ok
  blocked:
    runs-on: ubuntu-latest
    steps:
      - uses: peter-evans/create-pull-request@v7  # not on the list: blocked
```

4. Run it. Then set the policy back to **Allow all actions and reusable workflows**.

**Verify:** The run fails at startup with an annotation saying `peter-evans/create-pull-request@v7` is not allowed in the organization; after resetting the policy, the workflow is accepted.

**Hinglish:** Org policy mein sirf GitHub ke actions aur `docker/login-action` allow karo. List se bahar ka action use karne par run start hote hi fail hota hai aur annotation batata hai ki action allowed nahi hai.

**हिन्दी:** Organization policy में केवल GitHub के actions और `docker/login-action` को allow करें। List से बाहर का action उपयोग करने पर run शुरू होते ही fail होता है और annotation बताता है कि action allowed नहीं है।

---

### Task 6: Environment secret overrides repository secret

**Goal:** Prove the precedence environment > repository.

**Solution — Steps**

1. In a public repo:

```bash
gh secret set STAGE_NAME --body "repo-level"
gh api -X PUT repos/YOUR-USER/YOUR-REPO/environments/production
gh secret set STAGE_NAME --env production --body "environment-level"
```

2. `.github/workflows/precedence.yml`:

```yaml
name: Precedence
on: workflow_dispatch
jobs:
  no-env:
    runs-on: ubuntu-latest
    steps:
      - run: echo "${{ secrets.STAGE_NAME }}" | sed 's/./& /g'
  with-env:
    runs-on: ubuntu-latest
    environment: production
    steps:
      - run: echo "${{ secrets.STAGE_NAME }}" | sed 's/./& /g'
```

3. Run it. (Spacing out characters defeats masking for this harmless demo value only; never do this with real secrets.)

**Verify:** `no-env` prints `r e p o - l e v e l`; `with-env` prints `e n v i r o n m e n t - l e v e l`.

**Hinglish:** Same naam ka secret repo aur `production` environment dono mein banao. Environment wali job ko environment ki value milti hai, baaki ko repo ki. Isse precedence environment > repository > organization confirm hoti hai.

**हिन्दी:** एक ही नाम का secret repository और `production` environment दोनों में बनाएँ। Environment वाली job को environment की value मिलती है, बाकी को repository की। इससे precedence environment > repository > organization की पुष्टि होती है।

---
