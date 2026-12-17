# Domain 2: Consume workflows (20%)

This domain is about reading and using workflows other people wrote: working out what a workflow does and why it ran, finding and reading its logs, debugging failures, locating workflows and artifacts, using organization templates, and choosing and pinning third-party actions safely.

## Interpret the effects of a workflow

### Q1. How do you identify the event that triggered a workflow from its effects in a repository, issue, or pull request?

**English**

Every run records its triggering event. In the Actions tab, each run row shows the event and the actor (for example "Pull request #12 synchronize by octocat" or "Scheduled"). You can filter the run list with `event:pull_request`. In a pull request, workflow runs appear in the Checks tab and the merge box; on a commit they appear as status checks. Effects in an issue (an automatic comment, label, or assignment by `github-actions[bot]`) usually point to an `issues` or `issue_comment` trigger. Inside a run, `github.event_name` holds the event and the full payload is at `$GITHUB_EVENT_PATH`.

**Steps / Example**

1. Open the repository's **Actions** tab and read the event shown under each run name.
2. Filter: type `event:issues` or `event:push` in the run filter box.
3. On a PR, open **Checks** to see which workflows ran for the PR event.
4. With the CLI: `gh run list --event pull_request --limit 5`.
5. In a workflow, print the event to confirm it:

```yaml
name: Show event
on: [push, pull_request, issues]
jobs:
  show:
    runs-on: ubuntu-latest
    steps:
      - run: |
          echo "Event: ${{ github.event_name }}"
          echo "Action: ${{ github.event.action }}"
          cat "$GITHUB_EVENT_PATH" | head -c 2000
```

**Hinglish**

Har run apna trigger event record karta hai. Actions tab mein run ke neeche event aur actor dikhte hain, aur `event:push` jaisa filter laga sakte ho. PR mein Checks tab mein runs dikhte hain. Issue par `github-actions[bot]` ka comment ya label dikhe to trigger shayad `issues` ya `issue_comment` tha. Run ke andar `github.event_name` se event milta hai.

**हिन्दी**

हर run अपना trigger event record करता है। Actions tab में run के नीचे event और actor दिखते हैं, और `event:push` जैसा filter लगाया जा सकता है। PR में Checks tab में runs दिखते हैं। Issue पर `github-actions[bot]` का comment या label दिखे तो trigger संभवतः `issues` या `issue_comment` था। Run के अंदर `github.event_name` से event पता चलता है।

> **Exam tip:** Actions performed with `GITHUB_TOKEN` (for example a bot comment or a push) do not trigger new workflow runs, except `workflow_dispatch` and `repository_dispatch`. If a "chain" of workflows did not fire, this is the usual reason.

---

### Q2. How do you describe a workflow's effects by reading its configuration file?

**English**

Read the file top to bottom: `on` tells you when it runs (and with which filters), `permissions` tells you what the `GITHUB_TOKEN` can change, `env` gives shared variables, `jobs` and `needs` give the job graph, `if` conditions tell you which jobs or steps are skipped, `runs-on` tells you where it runs, and each step's `uses`/`run` tells you what it does. Outputs, artifacts, deployments, releases, comments, and labels are the visible effects.

**Steps / Example**

1. Find the trigger and its filters.
2. Note the permissions and environments (these limit what it can do).
3. Draw the job graph from `needs`.
4. Check each `if` to see what is conditional.
5. List the side effects of each step.

```yaml
name: Label large PRs
on:
  pull_request:
    types: [opened, synchronize]
    branches: [main]
permissions:
  pull-requests: write
jobs:
  size:
    runs-on: ubuntu-latest
    if: github.event.pull_request.draft == false
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - id: diff
        run: |
          n=$(git diff --name-only origin/${{ github.base_ref }}...HEAD | wc -l)
          echo "files=$n" >> "$GITHUB_OUTPUT"
      - if: steps.diff.outputs.files > 20
        run: gh pr edit ${{ github.event.pull_request.number }} --add-label large
        env:
          GH_TOKEN: ${{ github.token }}
```

Reading it: runs when a non-draft PR targeting `main` is opened or updated; counts changed files; if more than 20, adds the `large` label to the PR. It cannot push code because it only has `pull-requests: write`.

**Hinglish**

Workflow file padhkar effect samjho: `on` se kab chalega, `permissions` se token kya badal sakta hai, `needs` se job order, `if` se kya skip hoga, aur har step ka `uses`/`run` kya karta hai. Labels, comments, artifacts, releases jaise visible effects steps se pata chalte hain.

**हिन्दी**

Workflow file पढ़कर उसका effect समझें: `on` से कब चलेगा, `permissions` से token क्या बदल सकता है, `needs` से job का क्रम, `if` से क्या skip होगा, और हर step का `uses`/`run` क्या करता है। Labels, comments, artifacts, releases जैसे दिखने वाले effects steps से पता चलते हैं।

> **Exam tip:** A step with `if:` that evaluates false shows as skipped, not failed. A job that `needs` a failed job is skipped unless it uses `if: always()` or `if: failure()`.

---

### Q3. How do you diagnose a failed workflow run using its run history and logs?

**English**

Start in the Actions tab: the run history shows which runs failed, when the failures started, and which commit or event introduced them. Open the failed run; the summary page shows the job graph with the failed job marked, plus annotations (errors and warnings with file and line). Open the failed job, expand the red step, and read the log around the error. Compare with the last green run (same workflow, earlier commit) to see what changed: code, dependency version, runner image version (shown in the "Set up job" step), or secrets.

**Steps / Example**

1. **Actions** tab, select the workflow in the left sidebar, filter `status:failure`.
2. Open the first failed run; read the annotations on the summary page.
3. Open the failed job and expand the failing step; use the log search box.
4. Expand **Set up job** to see the runner image and action versions.
5. Re-run only failed jobs (**Re-run jobs > Re-run failed jobs**) after a fix, or enable debug logging on the re-run.
6. CLI equivalent:

```bash
gh run list --workflow ci.yml --status failure --limit 5
gh run view 1234567890            # summary, jobs, annotations
gh run view 1234567890 --log-failed   # only the logs of failed steps
gh run rerun 1234567890 --failed --debug
```

**Hinglish**

Actions tab mein run history se dekho kab se failure shuru hua. Failed run kholo, summary par annotations padho, failed job ka red step expand karke error dekho. Last green run se compare karo: code, dependency, runner image (Set up job step mein) kya badla. `gh run view --log-failed` se sirf failed logs milte hain.

**हिन्दी**

Actions tab में run history से देखें कि failure कब से शुरू हुआ। Failed run खोलें, summary पर annotations पढ़ें, failed job का लाल step expand करके error देखें। पिछले सफल run से तुलना करें: code, dependency, runner image (Set up job step में) क्या बदला। `gh run view --log-failed` से केवल failed logs मिलते हैं।

> **Exam tip:** "Re-run failed jobs" also re-runs the jobs that depend on them. Re-runs use the same commit SHA and event payload as the original run, not the latest commit.

---

### Q4. How do you access workflow run logs from the user interface?

**English**

Open the run from the Actions tab, select a job in the left pane, and each step's log expands inline. You can search the log, get a permalink to a line, view raw logs, and download logs. "Download log archive" on the run (gear or kebab menu) downloads a zip with one folder per job and one text file per step. Logs are kept for the repository's retention period (default 90 days, configurable). Users with write access can delete a run's logs.

**Steps / Example**

1. **Actions** tab, click the run.
2. Click a job in the left sidebar; expand steps.
3. Use the search box at the top of the log; click a line number to get a link to it.
4. Job menu (gear icon) > **View raw logs** or **Download log archive**.
5. Run menu (kebab) > **Delete all logs** to remove them.

```text
logs_1234567890.zip
  build/
    1_Set up job.txt
    2_Run actions_checkout@v4.txt
    3_Run npm test.txt
  test/
    ...
```

**Hinglish**

Actions tab mein run kholo, job select karo, steps expand karke logs dekho. Log mein search kar sakte ho, line ka link copy kar sakte ho, raw logs dekh sakte ho, aur "Download log archive" se zip le sakte ho. Default retention 90 din hai.

**हिन्दी**

Actions tab में run खोलें, job चुनें, और steps expand करके logs देखें। Log में search कर सकते हैं, किसी line का link copy कर सकते हैं, raw logs देख सकते हैं, और "Download log archive" से zip ले सकते हैं। Default retention 90 दिन है।

> **Exam tip:** Secrets are masked as `***` in logs. Logs and artifacts share the same retention setting (1 to 90 days for public repos, up to 400 days for private repos).

---

### Q5. How do you access workflow run logs through the REST API?

**English**

The Actions REST API exposes logs for a whole run and for a single job. Both return a `302` redirect to a short-lived download URL (the redirect URL expires after about one minute). Run logs come as a zip; job logs come as plain text. You need a token with `actions:read` on the repository (or `repo` scope for a classic PAT on a private repo).

| Purpose | Endpoint |
|---|---|
| List runs | `GET /repos/{owner}/{repo}/actions/runs` |
| List jobs for a run | `GET /repos/{owner}/{repo}/actions/runs/{run_id}/jobs` |
| Download run logs (zip) | `GET /repos/{owner}/{repo}/actions/runs/{run_id}/logs` |
| Download job logs (text) | `GET /repos/{owner}/{repo}/actions/jobs/{job_id}/logs` |
| Delete run logs | `DELETE /repos/{owner}/{repo}/actions/runs/{run_id}/logs` |

**Steps / Example**

1. Find the run ID (in the run URL or from the list endpoint).
2. Call the logs endpoint and follow the redirect (`-L`).

```bash
# curl
curl -L \
  -H "Accept: application/vnd.github+json" \
  -H "Authorization: Bearer $GITHUB_TOKEN" \
  -H "X-GitHub-Api-Version: 2022-11-28" \
  -o run-logs.zip \
  https://api.github.com/repos/OWNER/REPO/actions/runs/1234567890/logs

# gh CLI (handles auth and redirects)
gh api repos/OWNER/REPO/actions/runs/1234567890/logs > run-logs.zip
gh api repos/OWNER/REPO/actions/jobs/9876543210/logs
```

**Hinglish**

REST API se poore run ke logs zip mein aur ek job ke logs text mein milte hain. Endpoint `302` redirect deta hai ek short-lived URL par, isliye curl mein `-L` lagao. Token ko repository par `actions:read` chahiye.

**हिन्दी**

REST API से पूरे run के logs zip में और एक job के logs text में मिलते हैं। Endpoint `302` redirect देता है एक short-lived URL पर, इसलिए curl में `-L` लगाएँ। Token को repository पर `actions:read` permission चाहिए।

> **Exam tip:** Remember the shape: run logs are under `/actions/runs/{run_id}/logs`, job logs under `/actions/jobs/{job_id}/logs` (not nested under runs).

---

### Q6. How do you enable step debug logging in a workflow?

**English**

Set a repository secret or variable named `ACTIONS_STEP_DEBUG` to `true`. Runs then show extra `##[debug]` lines from the runner and from actions (anything written with `core.debug()` or `::debug::`). A separate setting, `ACTIONS_RUNNER_DEBUG=true`, enables runner diagnostic logging, which adds runner and worker process logs to the log archive. Instead of setting these permanently, you can tick **Enable debug logging** when re-running a job, which turns on both for that re-run only.

**Steps / Example**

1. **Settings > Secrets and variables > Actions**.
2. Add a variable (or secret) `ACTIONS_STEP_DEBUG` = `true`.
3. Optional: add `ACTIONS_RUNNER_DEBUG` = `true`.
4. Re-run the workflow and expand steps to see the debug lines.
5. Or: **Re-run jobs > Enable debug logging**, or `gh run rerun <id> --debug`.

```yaml
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - run: echo "::debug::Only visible when ACTIONS_STEP_DEBUG is true"
      - run: echo "Is debug on? ${{ runner.debug }}"   # '1' when debug logging is enabled
```

**Hinglish**

Repo mein secret ya variable `ACTIONS_STEP_DEBUG=true` banao, to logs mein `##[debug]` lines aane lagti hain. `ACTIONS_RUNNER_DEBUG=true` runner ke diagnostic logs deta hai. Ek baar ke liye re-run karte waqt "Enable debug logging" tick kar do.

**हिन्दी**

Repository में secret या variable `ACTIONS_STEP_DEBUG=true` बनाएँ, तो logs में `##[debug]` lines आने लगती हैं। `ACTIONS_RUNNER_DEBUG=true` runner के diagnostic logs देता है। केवल एक बार के लिए re-run करते समय "Enable debug logging" चुनें।

> **Exam tip:** Step debug = `ACTIONS_STEP_DEBUG`; runner diagnostic = `ACTIONS_RUNNER_DEBUG`. If the same name exists as both a secret and a variable, the secret wins.

---

### Q7. How do you use default environment variables in a workflow?

**English**

The runner sets default environment variables for every step. They start with `GITHUB_` or `RUNNER_` (plus `CI=true`). Use them in shell scripts as normal env vars (`$GITHUB_SHA`). In YAML outside a shell (for example in `if:` or `with:`), use the equivalent context property (`github.sha`) instead, because env vars are only available inside the runner process. You cannot overwrite most `GITHUB_*` defaults.

| Variable | Meaning |
|---|---|
| `GITHUB_SHA` | Commit SHA that triggered the run |
| `GITHUB_REF` / `GITHUB_REF_NAME` | Full ref (`refs/heads/main`) / short name (`main`) |
| `GITHUB_REPOSITORY` | `owner/repo` |
| `GITHUB_ACTOR` | User who triggered the run |
| `GITHUB_EVENT_NAME` / `GITHUB_EVENT_PATH` | Event name / path to the event payload JSON |
| `GITHUB_WORKSPACE` | Checkout directory on the runner |
| `GITHUB_RUN_ID` / `GITHUB_RUN_NUMBER` / `GITHUB_RUN_ATTEMPT` | Unique run ID / per-workflow counter / re-run attempt |
| `GITHUB_SERVER_URL`, `GITHUB_API_URL` | `https://github.com`, `https://api.github.com` |
| `RUNNER_OS`, `RUNNER_ARCH`, `RUNNER_TEMP` | `Linux`/`Windows`/`macOS`, `X64`/`ARM64`, temp dir |
| `GITHUB_OUTPUT`, `GITHUB_ENV`, `GITHUB_PATH`, `GITHUB_STEP_SUMMARY` | Paths of the environment files |

**Steps / Example**

```yaml
jobs:
  info:
    runs-on: ubuntu-latest
    steps:
      - run: |
          echo "Repo $GITHUB_REPOSITORY at $GITHUB_SHA on $GITHUB_REF_NAME"
          echo "Run $GITHUB_RUN_ID attempt $GITHUB_RUN_ATTEMPT on $RUNNER_OS"
          echo "Link: $GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID"
      - if: github.ref_name == 'main'   # context, not $GITHUB_REF_NAME
        run: echo "On main"
```

**Hinglish**

Runner har step ke liye `GITHUB_*` aur `RUNNER_*` default env vars set karta hai, jaise `GITHUB_SHA`, `GITHUB_REF`, `RUNNER_OS`. Shell mein `$GITHUB_SHA` use karo, lekin YAML ke `if:` mein context (`github.sha`) use karo.

**हिन्दी**

Runner हर step के लिए `GITHUB_*` और `RUNNER_*` default env vars set करता है, जैसे `GITHUB_SHA`, `GITHUB_REF`, `RUNNER_OS`। Shell में `$GITHUB_SHA` उपयोग करें, लेकिन YAML के `if:` में context (`github.sha`) उपयोग करें।

> **Exam tip:** `GITHUB_RUN_NUMBER` increases per workflow and does not change on re-run; `GITHUB_RUN_ATTEMPT` increases on re-run; `GITHUB_RUN_ID` is unique across the repository.

---

### Q8. What is the correct syntax for passing custom environment variables in a step?

**English**

Use the `env` key as a map at workflow, job, or step level. The most specific level wins (step over job over workflow). Values can be literals or expressions. Inside `run`, read them with shell syntax (`$NAME` in bash, `$env:NAME` in PowerShell, `%NAME%` in cmd). To make a value available to later steps of the same job, append `NAME=value` to `$GITHUB_ENV`; it is not visible in the step that writes it.

**Steps / Example**

```yaml
env:
  APP: shop                       # workflow level
jobs:
  build:
    runs-on: ubuntu-latest
    env:
      STAGE: test                 # job level
    steps:
      - name: Step-level env
        env:
          STAGE: ci               # overrides job value for this step only
          API_KEY: ${{ secrets.API_KEY }}
          GREETING: Hello ${{ github.actor }}
        run: echo "$GREETING, building $APP in $STAGE"
      - name: Set for later steps
        run: echo "BUILD_TIME=$(date -u +%FT%TZ)" >> "$GITHUB_ENV"
      - run: echo "Built at $BUILD_TIME"
      - shell: pwsh
        run: Write-Output "App is $env:APP"
```

**Hinglish**

`env` map ko workflow, job, ya step level par likho; sabse specific level jeetta hai. Shell mein `$NAME` se padho (PowerShell mein `$env:NAME`). Agle steps ke liye value chahiye to `NAME=value` ko `$GITHUB_ENV` mein append karo.

**हिन्दी**

`env` map को workflow, job या step level पर लिखें; सबसे specific level लागू होता है। Shell में `$NAME` से पढ़ें (PowerShell में `$env:NAME`)। अगले steps के लिए value चाहिए तो `NAME=value` को `$GITHUB_ENV` में append करें।

> **Exam tip:** `env:` is a map (`KEY: value`), not a list (`- KEY=value`). `::set-env` is disabled; use `$GITHUB_ENV`.

---

## Locate a workflow, its logs, and artifacts

### Q9. Where are workflows located in a repository?

**English**

Workflow files are YAML files (`.yml` or `.yaml`) in the `.github/workflows/` directory at the root of the repository. Subdirectories are not supported. A workflow runs from the version of the file on the ref that triggered it (for example the pushed branch, or the default branch for `schedule` and `workflow_dispatch` defaults). The Actions tab lists every workflow by its `name` (or file path if `name` is missing). Custom actions and reusable workflows can live elsewhere, but reusable workflows must also be in `.github/workflows/`.

**Steps / Example**

```text
my-repo/
  .github/
    workflows/
      ci.yml             # listed as "CI"
      release.yaml
      reusable-build.yml # on: workflow_call
    actions/
      setup-tools/
        action.yml       # local composite action, used as ./.github/actions/setup-tools
  src/
```

```bash
gh workflow list            # name, state, ID
gh workflow view ci.yml     # recent runs of one workflow
```

**Hinglish**

Workflows `.github/workflows/` folder mein `.yml`/`.yaml` files hoti hain, subfolder support nahi hote. Actions tab har workflow ko uske `name` se dikhata hai. Reusable workflows bhi isi folder mein hone chahiye; local actions kahin bhi (jaise `.github/actions/`) rakh sakte ho.

**हिन्दी**

Workflows `.github/workflows/` folder में `.yml`/`.yaml` files होती हैं; subfolders support नहीं होते। Actions tab हर workflow को उसके `name` से दिखाता है। Reusable workflows भी इसी folder में होने चाहिए; local actions कहीं भी (जैसे `.github/actions/`) रखे जा सकते हैं।

> **Exam tip:** A file in `.github/workflows/sub/ci.yml` is ignored. A workflow with a YAML error still appears in the list with an error annotation.

---

### Q10. What is the difference between disabling and deleting a workflow?

**English**

**Disabling** keeps the file in the repository but stops all triggers; the workflow stays listed in the Actions tab with a "disabled" badge, and its run history stays. You can enable it again at any time without a commit. It needs write access. **Deleting** means removing the YAML file with a commit; the workflow no longer runs and disappears from the sidebar once no runs remain, but past runs stay until you delete them. GitHub automatically disables scheduled workflows in public repositories after 60 days of no repository activity.

**Steps / Example**

1. Disable: **Actions** tab > select the workflow > **...** menu > **Disable workflow**.
2. Enable again: same menu > **Enable workflow**.
3. CLI:

```bash
gh workflow disable ci.yml
gh workflow enable ci.yml
# REST: PUT /repos/{owner}/{repo}/actions/workflows/{workflow_id}/disable

# Delete: remove the file and commit
git rm .github/workflows/old.yml
git commit -m "Remove old workflow" && git push
# Optionally clean up old runs
gh run list --workflow old.yml --json databaseId -q '.[].databaseId' | xargs -n1 gh run delete
```

**Hinglish**

Disable karne se file repo mein rehti hai par workflow trigger nahi hota; history bhi rehti hai aur bina commit wapas enable kar sakte ho. Delete matlab file hata kar commit karna; purane runs tab tak rehte hain jab tak unhe delete na karo.

**हिन्दी**

Disable करने पर file repository में रहती है पर workflow trigger नहीं होता; history भी रहती है और बिना commit के फिर से enable किया जा सकता है। Delete का अर्थ है file हटाकर commit करना; पुराने runs तब तक रहते हैं जब तक उन्हें delete न किया जाए।

> **Exam tip:** To stop a workflow temporarily without a code change or PR, disable it. Disabling does not cancel runs already in progress; cancel those separately.

---

### Q11. How do you download workflow artifacts from the user interface?

**English**

Artifacts uploaded with `actions/upload-artifact` appear in the **Artifacts** section at the bottom of the run summary page, with their size. Click the name to download a zip (with v4, a single file can be uploaded unzipped using `archive: false`, and is downloaded as that file). Artifacts expire after the retention period (default 90 days, or `retention-days` per upload); expired artifacts cannot be downloaded. Users with read access can download; write access is needed to delete.

**Steps / Example**

1. **Actions** tab > open the run.
2. Scroll to **Artifacts** on the summary page; click an artifact name.
3. CLI and API alternatives:

```yaml
- uses: actions/upload-artifact@v4
  with:
    name: test-report
    path: reports/
    retention-days: 7
```

```bash
gh run download 1234567890 -n test-report     # one artifact
gh run download 1234567890                     # all artifacts of the run
gh api repos/OWNER/REPO/actions/artifacts/ARTIFACT_ID/zip > test-report.zip
```

**Hinglish**

Run ke summary page ke neeche Artifacts section mein artifact ka naam click karke zip download karo. Retention khatam hone ke baad download nahi hota. CLI se `gh run download` use karo.

**हिन्दी**

Run के summary page के नीचे Artifacts section में artifact के नाम पर click करके zip download करें। Retention खत्म होने के बाद download नहीं होता। CLI से `gh run download` उपयोग करें।

> **Exam tip:** With `upload-artifact@v4`, artifacts are immutable and names must be unique within a run; uploading the same name twice fails unless you set `overwrite: true`.

---

### Q12. How do you use an organization's templated workflow?

**English**

Organizations publish workflow templates in a `workflow-templates/` folder of their `.github` repository. When a member opens **Actions > New workflow** in a repository of that org, the templates appear in a section named after the organization. Choosing **Configure** opens the template in the editor with placeholders such as `$default-branch` already replaced; you edit it and commit it to `.github/workflows/`. The committed file is a copy: later changes to the template do not update it.

**Steps / Example**

1. In an org repository, go to **Actions** tab > **New workflow**.
2. Find the section "Workflows created by ORG-NAME".
3. Click **Configure** on the template.
4. Adjust the file and click **Commit changes**.

```yaml
# Resulting .github/workflows/ci.yml (from the org template)
name: Org Node CI
on:
  push:
    branches: [main]        # was $default-branch in the template
  pull_request:
    branches: [main]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci && npm test
```

**Hinglish**

Org apne `.github` repo ke `workflow-templates/` folder mein templates rakhta hai. Repo mein Actions > New workflow kholo, org ke naam wale section mein template milega; Configure karke commit karo. Ye ek copy hai, template badalne se aapki file update nahi hoti.

**हिन्दी**

Organization अपने `.github` repository के `workflow-templates/` folder में templates रखती है। Repository में Actions > New workflow खोलें, organization के नाम वाले section में template मिलेगा; Configure करके commit करें। यह एक copy है; template बदलने पर आपकी file update नहीं होती।

> **Exam tip:** Templates are a starting point (copied once). For a centrally maintained pipeline that updates everywhere, use a reusable workflow instead (see Domain 4).

---

## Use actions in a workflow

### Q13. What are indicators of a trustworthy action?

**English**

Prefer actions from GitHub (`actions/*`, `github/*`) or from a **verified creator** (blue badge on GitHub Marketplace). Check that the source repository is public and readable, actively maintained (recent commits and releases, issues answered), widely used (stars, "used by" count), has a clear license, a security policy, and tagged semantic releases. Read the `action.yml` and code to see what it does with tokens and secrets. Reduce risk further by pinning to a full commit SHA, giving the workflow minimal `permissions`, and letting Dependabot update action versions.

**Steps / Example**

1. Open the action on GitHub Marketplace; look for the verified badge and the publisher.
2. Open the source repo: releases, commit activity, open issues, `SECURITY.md`.
3. Read `action.yml` (`runs.using`, inputs) and the entry code.
4. Pin and restrict:

```yaml
permissions:
  contents: read
jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
```

```yaml
# .github/dependabot.yml - keeps pinned actions up to date
version: 2
updates:
  - package-ecosystem: github-actions
    directory: /
    schedule:
      interval: weekly
```

**Hinglish**

Bharosemand action: GitHub ka ya verified creator ka ho, source code public ho, active maintenance ho, bahut log use karte hon, releases tagged hon, aur security policy ho. Code padho, full SHA se pin karo, `permissions` kam rakho, aur Dependabot se update karo.

**हिन्दी**

भरोसेमंद action: GitHub का या verified creator का हो, source code public हो, active maintenance हो, बहुत लोग उपयोग करते हों, releases tagged हों, और security policy हो। Code पढ़ें, full SHA से pin करें, `permissions` कम रखें, और Dependabot से update करें।

> **Exam tip:** Marketplace does not review or audit actions before listing; the verified badge only confirms the publisher's identity. A full-length commit SHA is the only immutable reference.

---

### Q14. How do you identify an action's type, inputs, and outputs?

**English**

Read the action's metadata file, `action.yml` (or `action.yaml`), at the root of the action's repository (or the subfolder for actions in a path like `owner/repo/path@ref`). The `runs.using` value gives the type: `node20` or `node24` means JavaScript, `docker` means Docker container, `composite` means composite. The `inputs` map lists each input with `description`, `required`, and `default`; the `outputs` map lists outputs. The Marketplace page and README usually document the same.

**Steps / Example**

```yaml
# action.yml of some action
name: Greet
description: Greets someone
inputs:
  who:
    description: Name to greet
    required: true
  loud:
    description: Uppercase output
    required: false
    default: "false"
outputs:
  message:
    description: The greeting text
runs:
  using: node20            # => JavaScript action
  main: dist/index.js
```

Using it:

```yaml
steps:
  - id: greet
    uses: some-org/greet-action@v1
    with:
      who: Mona
  - run: echo "${{ steps.greet.outputs.message }}"
```

**Hinglish**

Action ki `action.yml` file padho. `runs.using` se type pata chalta hai: `node20`/`node24` = JavaScript, `docker` = Docker container, `composite` = composite. `inputs` aur `outputs` map mein naam, description, required aur default milte hain.

**हिन्दी**

Action की `action.yml` file पढ़ें। `runs.using` से type पता चलता है: `node20`/`node24` = JavaScript, `docker` = Docker container, `composite` = composite। `inputs` और `outputs` map में नाम, description, required और default मिलते हैं।

> **Exam tip:** Inputs are passed with `with:` and read in the action as `INPUT_<NAME>` env vars (uppercase, spaces to `_`). Outputs are read with `steps.<id>.outputs.<name>`, so the step needs an `id`.

---

### Q15. How do you use a specific version of an action?

**English**

Add a ref after `@` in `uses`. A **major tag** (`@v4`) gets compatible updates automatically. A **full release tag** (`@v4.2.2`) is fixed unless the maintainer moves it. A **branch** (`@main`) always gets the latest code and is the least stable. A **full-length commit SHA** (40 characters) is immutable and the most secure. Other forms: a local action `./path/to/action`, an action in a subfolder `owner/repo/path@ref`, and a public Docker image `docker://image:tag`.

**Steps / Example**

```yaml
steps:
  - uses: actions/checkout@v4                                        # major tag
  - uses: actions/setup-node@v4.1.0                                  # exact tag
  - uses: octo-org/tool-action@main                                  # branch (not recommended)
  - uses: actions/cache@5a3ec84eff668545956fd18022155c47e93e2684     # full SHA (most secure)
  - uses: octo-org/monorepo/actions/lint@v2                          # action in a subdirectory
  - uses: ./.github/actions/setup-tools                              # local action (needs checkout first)
  - uses: docker://alpine:3.20                                       # Docker Hub image
    with:
      args: echo hello
```

**Hinglish**

`uses` mein `@` ke baad version do: `@v4` (major tag, auto compatible updates), `@v4.2.2` (exact tag), `@main` (branch, sabse kam stable), ya full 40-character SHA (immutable, sabse secure). Local action `./path` se aur Docker image `docker://` se use hoti hai.

**हिन्दी**

`uses` में `@` के बाद version दें: `@v4` (major tag, compatible updates अपने-आप), `@v4.2.2` (exact tag), `@main` (branch, सबसे कम stable), या full 40-character SHA (immutable, सबसे सुरक्षित)। Local action `./path` से और Docker image `docker://` से उपयोग होती है।

> **Exam tip:** A short SHA is not allowed; it must be the full 40-character commit SHA. Local actions require `actions/checkout` to run first.

---

## Practice Tasks

All tasks work on a free personal account with a public repository, except Task 5, which needs an organization (a free organization is enough).

### Task 1: Find the trigger and read logs three ways

**Goal:** Create a workflow with several triggers, then identify which event started each run and read its logs from the UI, the CLI, and the REST API.

**Solution — Steps**

1. Create `.github/workflows/events.yml`:

```yaml
name: Events
on:
  push:
  issues:
    types: [opened]
  workflow_dispatch:
permissions:
  issues: write
jobs:
  report:
    runs-on: ubuntu-latest
    steps:
      - run: echo "Triggered by $GITHUB_EVENT_NAME by $GITHUB_ACTOR on $GITHUB_REF_NAME"
      - if: github.event_name == 'issues'
        run: gh issue comment ${{ github.event.issue.number }} --repo "$GITHUB_REPOSITORY" --body "Thanks, the bot saw this issue."
        env:
          GH_TOKEN: ${{ github.token }}
```

2. Push it, open an issue, and run it once manually.
3. Read logs:

```bash
gh run list --workflow events.yml
gh run view <run-id> --log
gh api repos/OWNER/REPO/actions/runs/<run-id>/logs > logs.zip
```

**Verify:** Three runs show events `push`, `issues`, and `workflow_dispatch`. The issue has a comment from `github-actions[bot]`. `logs.zip` contains a folder for job `report`.

**Hinglish:** Teen trigger wala workflow banao, push karo, issue kholo, manually chalao. Har run ka event Actions tab mein dekho, aur logs UI, `gh run view --log` aur REST API se nikalo.

**हिन्दी:** तीन trigger वाला workflow बनाएँ, push करें, issue खोलें और manually चलाएँ। हर run का event Actions tab में देखें, और logs UI, `gh run view --log` और REST API से निकालें।

---

### Task 2: Diagnose a failure with debug logging

**Goal:** Break a workflow on purpose, find the cause from logs, and use step debug logging.

**Solution — Steps**

1. Create `.github/workflows/broken.yml`:

```yaml
name: Broken
on: workflow_dispatch
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - run: echo "::debug::Config path is ./config.json"
      - name: Read config
        run: cat ./config.json
```

2. Run it; it fails in "Read config" (`No such file or directory`).
3. Re-run with debug: **Re-run jobs > Enable debug logging**, or `gh run rerun <id> --debug`.
4. Fix: add `- uses: actions/checkout@v4` as the first step and commit a `config.json`.

**Verify:** The failed run's annotation points at "Read config" with exit code 1. The debug re-run shows the `##[debug]Config path is ./config.json` line. After the fix the run is green.

**Hinglish:** Jaan-bujh kar checkout ke bina file padho, run fail hoga. Logs se cause pakdo, debug logging ke saath re-run karo, phir checkout step jodkar fix karo.

**हिन्दी:** जान-बूझकर checkout के बिना file पढ़ें, run fail होगा। Logs से कारण पहचानें, debug logging के साथ re-run करें, फिर checkout step जोड़कर fix करें।

---

### Task 3: Environment variables at every level

**Goal:** Show default variables, workflow/job/step `env` precedence, and `$GITHUB_ENV`.

**Solution — Steps**

1. Create `.github/workflows/env.yml`:

```yaml
name: Env demo
on: workflow_dispatch
env:
  LEVEL: workflow
jobs:
  show:
    runs-on: ubuntu-latest
    env:
      LEVEL: job
    steps:
      - run: echo "1. LEVEL=$LEVEL"                 # job
      - env:
          LEVEL: step
        run: echo "2. LEVEL=$LEVEL"                 # step
      - run: echo "STAMP=$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT" >> "$GITHUB_ENV"
      - run: |
          echo "3. STAMP=$STAMP"
          echo "4. $RUNNER_OS / $GITHUB_REPOSITORY / $GITHUB_SHA"
          echo "### Run $GITHUB_RUN_NUMBER done" >> "$GITHUB_STEP_SUMMARY"
```

2. Run it from the Actions tab.

**Verify:** Logs print `LEVEL=job`, then `LEVEL=step`, then the stamp, then the default values. The summary page shows the heading.

**Hinglish:** Workflow, job aur step level par same naam ka env banao aur dekho ki sabse specific jeetta hai. `$GITHUB_ENV` se agle step ko value do aur default vars print karo.

**हिन्दी:** Workflow, job और step level पर एक ही नाम का env बनाएँ और देखें कि सबसे specific level लागू होता है। `$GITHUB_ENV` से अगले step को value दें और default vars print करें।

---

### Task 4: Artifacts, disable, and enable

**Goal:** Upload an artifact, download it from the UI and CLI, then disable and enable the workflow.

**Solution — Steps**

1. Create `.github/workflows/report.yml`:

```yaml
name: Report
on: workflow_dispatch
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - run: mkdir out && date -u > out/report.txt
      - uses: actions/upload-artifact@v4
        with:
          name: report
          path: out/
          retention-days: 3
```

2. Run it; download from the run summary's **Artifacts** section and with `gh run download <run-id> -n report`.
3. `gh workflow disable report.yml`, try `gh workflow run report.yml` (it is rejected), then `gh workflow enable report.yml`.

**Verify:** The zip contains `report.txt`. While disabled, the workflow shows as disabled and cannot be run; after enabling it runs again. The file never left the repository.

**Hinglish:** Artifact upload karo, UI aur `gh run download` se download karo. Workflow disable karke dekho ki run nahi hota, phir enable karo; file repo mein hi rehti hai.

**हिन्दी:** Artifact upload करें, UI और `gh run download` से download करें। Workflow disable करके देखें कि run नहीं होता, फिर enable करें; file repository में ही रहती है।

---

### Task 5: Use an organization workflow template (organization needed)

**Goal:** Publish a template in an org and create a workflow from it.

**Solution — Steps**

1. In a (free) organization, create a public repository named `.github`.
2. Add `workflow-templates/hello-ci.yml`:

```yaml
name: Hello CI
on:
  push:
    branches: [$default-branch]
jobs:
  hello:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: echo "Org template for ${{ github.repository }}"
```

3. Add `workflow-templates/hello-ci.properties.json`:

```json
{
  "name": "Hello CI",
  "description": "Starter CI from our organization.",
  "iconName": "octicon smiley",
  "categories": ["Automation"]
}
```

4. In another public repo of that org: **Actions > New workflow**, find "Hello CI" under the org section, **Configure**, **Commit changes**.

**Verify:** The committed file has `branches: [main]` (placeholder replaced) and the run succeeds.

**Hinglish:** Org mein public `.github` repo banao, `workflow-templates/` mein YAML aur `.properties.json` daalo. Doosre repo mein New workflow se template choose karke commit karo.

**हिन्दी:** Organization में public `.github` repository बनाएँ, `workflow-templates/` में YAML और `.properties.json` डालें। दूसरी repository में New workflow से template चुनकर commit करें।

---

### Task 6: Pin an action three ways and inspect it

**Goal:** Read an action's metadata and use it by tag, exact version, and full SHA.

**Solution — Steps**

1. Open `https://github.com/actions/checkout/blob/main/action.yml`; note `runs.using`, inputs such as `fetch-depth`, and outputs such as `commit`.
2. Find the SHA of a release tag:

```bash
gh api repos/actions/checkout/git/ref/tags/v4.2.2 -q .object.sha
```

3. Create `.github/workflows/pin.yml` (replace the SHA with the one you got if different):

```yaml
name: Pin
on: workflow_dispatch
jobs:
  pin:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/checkout@v4.2.2
      - id: co
        uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
        with:
          fetch-depth: 1
      - run: echo "Checked out ${{ steps.co.outputs.commit }}"
```

**Verify:** The "Set up job" step lists all three action references being downloaded, and the last step prints the commit SHA.

**Hinglish:** `actions/checkout` ki `action.yml` padho (type `node`, inputs, outputs). Usse major tag, exact tag aur full SHA se use karo aur output print karo.

**हिन्दी:** `actions/checkout` की `action.yml` पढ़ें (type `node`, inputs, outputs)। उसे major tag, exact tag और full SHA से उपयोग करें और output print करें।

---
