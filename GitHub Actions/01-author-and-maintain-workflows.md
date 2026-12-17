# Domain 1: Author and maintain workflows (40%)

The largest domain. It covers triggers, workflow syntax, secrets and variables, purpose-built workflows (packages, containers, CodeQL, releases, deployments), and managing runs (cache, artifacts, matrices, environments).

## Work with events that trigger workflows

### Q1. How do you configure a workflow to run for one or more events?

**English**

The `on` key defines what triggers a workflow. It accepts a single event (`on: push`), a list of events (`on: [push, pull_request]`), or a map where each event has its own filters such as `branches`, `paths`, `tags`, or `types`. If any listed event fires, the workflow runs once for that event.

**Steps / Example**

1. Create `.github/workflows/ci.yml`.
2. Under `on`, list every event as a map key.
3. Add filters (`branches`, `paths`, `types`) per event as needed.

```yaml
name: CI
on:
  push:
    branches: [main]
    paths-ignore: ["docs/**"]
  pull_request:
    types: [opened, synchronize, reopened]
  workflow_dispatch:
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: echo "Triggered by ${{ github.event_name }}"
```

**Hinglish**

`on` key batata hai ki workflow kab chalega. Isme ek event, events ki list, ya map de sakte ho jisme har event ke filters (`branches`, `paths`, `types`) hote hain. Koi bhi listed event fire ho to workflow chal jaata hai.

**हिन्दी**

`on` key बताती है कि workflow कब चलेगा। इसमें एक event, events की list, या map दिया जा सकता है जिसमें हर event के अपने filters (`branches`, `paths`, `types`) होते हैं। कोई भी listed event होने पर workflow चल जाता है।

> **Exam tip:** `branches` and `branches-ignore` (likewise `paths` and `paths-ignore`) cannot be used together for the same event; use `!` negative patterns inside `branches` instead.

---

### Q2. How do you run a workflow on a schedule?

**English**

The `schedule` event uses POSIX cron syntax (minute, hour, day-of-month, month, day-of-week) and runs in UTC. Scheduled workflows run only from the workflow file on the default branch, the shortest interval is every 5 minutes, and runs can be delayed during periods of high load. In public repositories, scheduled workflows are automatically disabled after 60 days without repository activity.

**Steps / Example**

1. Add `schedule` under `on` with one or more `cron` entries.
2. Quote the cron string (`*` is special in YAML).
3. Merge the file to the default branch.

```yaml
on:
  schedule:
    - cron: "30 5 * * 1-5"   # 05:30 UTC, Monday to Friday
    - cron: "0 0 1 * *"      # midnight UTC on the 1st of each month
jobs:
  nightly:
    runs-on: ubuntu-latest
    steps:
      - run: echo "Schedule: ${{ github.event.schedule }}"
```

**Hinglish**

Schedule trigger cron syntax use karta hai aur UTC time mein chalta hai. Ye sirf default branch wali workflow file se chalta hai, minimum interval 5 minute hai, aur load zyada ho to delay ho sakta hai.

**हिन्दी**

Schedule trigger cron syntax का उपयोग करता है और UTC समय में चलता है। यह केवल default branch वाली workflow file से चलता है, न्यूनतम interval 5 मिनट है, और load अधिक होने पर देर हो सकती है।

> **Exam tip:** Cron is always UTC, not your local time zone, and a schedule in a feature branch never fires.

---

### Q3. How do you run a workflow manually?

**English**

Add the `workflow_dispatch` event. It adds a "Run workflow" button on the workflow's page in the Actions tab, and it can also be triggered with the REST API or `gh workflow run`. You can define `inputs` with types `string`, `boolean`, `choice`, `number`, and `environment`, read through the `inputs` context. The workflow file must be on the default branch for the button to appear.

**Steps / Example**

1. Add `workflow_dispatch` with optional `inputs`.
2. Commit to the default branch.
3. Trigger from the Actions tab, or run `gh workflow run deploy.yml -f env=staging -f dry_run=true`.

```yaml
on:
  workflow_dispatch:
    inputs:
      env:
        description: Target environment
        type: choice
        options: [staging, production]
        required: true
      dry_run:
        type: boolean
        default: true
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - run: echo "Deploying to ${{ inputs.env }} (dry run = ${{ inputs.dry_run }})"
```

**Hinglish**

Manual run ke liye `workflow_dispatch` lagao. Isse Actions tab mein "Run workflow" button aata hai, aur REST API ya `gh workflow run` se bhi trigger hota hai. `inputs` define karke values `inputs` context se padh sakte ho.

**हिन्दी**

Manual run के लिए `workflow_dispatch` जोड़ें। इससे Actions tab में "Run workflow" button आता है, और REST API या `gh workflow run` से भी trigger किया जा सकता है। `inputs` define करके values को `inputs` context से पढ़ा जाता है।

> **Exam tip:** `repository_dispatch` is the other "manual/external" trigger: it is fired by a REST API call with a custom `event_type` and `client_payload`, not by a UI button.

---

### Q4. How do you run a workflow for webhook events such as `check_run`, `check_suite`, or `deployment`?

**English**

Most repository webhook events can be used as triggers; many accept `types` to narrow which activity fires the workflow. `check_run` and `check_suite` fire on check activity, `deployment` and `deployment_status` fire when deployments are created or change status, and events like `issues`, `issue_comment`, `release`, and `label` cover repository activity. Several of these events only run workflows that exist on the default branch.

**Steps / Example**

1. Pick the event and the activity `types` you need.
2. Read event details from `github.event` (the webhook payload).
3. Ensure the file is on the default branch for events that require it.

```yaml
on:
  check_run:
    types: [completed]
  deployment_status:
  issues:
    types: [opened, labeled]
jobs:
  react:
    runs-on: ubuntu-latest
    steps:
      - run: |
          echo "Event: ${{ github.event_name }}"
          echo "Action: ${{ github.event.action }}"
```

**Hinglish**

Repository ke webhook events (jaise `check_run`, `check_suite`, `deployment`, `issues`) ko trigger bana sakte ho, aur `types` se specific activity choose karte ho. Payload `github.event` mein milta hai. Kai events sirf default branch ki workflow file se chalte hain.

**हिन्दी**

Repository के webhook events (जैसे `check_run`, `check_suite`, `deployment`, `issues`) को trigger बनाया जा सकता है, और `types` से विशेष activity चुनी जाती है। Payload `github.event` में मिलता है। कई events केवल default branch की workflow file से चलते हैं।

> **Exam tip:** Events created by a workflow using `GITHUB_TOKEN` do not start new workflow runs (to prevent loops); `workflow_dispatch` and `repository_dispatch` are the exceptions.

---

### Q5. Which event would you use for a practical use case, for example "label new issues" or "build when a PR is opened"?

**English**

Match the use case to the event that represents it: code changes map to `push`/`pull_request`, repository activity maps to `issues`, `issue_comment`, `release`, chaining workflows maps to `workflow_run`, and external systems map to `repository_dispatch`. Then narrow with `types` and filters so the workflow runs only when needed.

**Steps / Example**

1. Use case: when a new issue is opened, add a `triage` label.
2. Trigger on `issues` with `types: [opened]`.
3. Grant only the permission needed (`issues: write`) and call the GitHub CLI.

```yaml
name: Triage new issues
on:
  issues:
    types: [opened]
permissions:
  issues: write
jobs:
  label:
    runs-on: ubuntu-latest
    steps:
      - run: gh issue edit "$NUMBER" --add-label triage --repo "$GITHUB_REPOSITORY"
        env:
          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
          NUMBER: ${{ github.event.issue.number }}
```

**Hinglish**

Use case ke hisaab se event choose karo: code change ke liye `push`/`pull_request`, issue activity ke liye `issues`, ek workflow ke baad doosra chalane ke liye `workflow_run`, external system ke liye `repository_dispatch`. Phir `types` aur filters se narrow karo.

**हिन्दी**

Use case के अनुसार event चुनें: code बदलने पर `push`/`pull_request`, issue activity के लिए `issues`, एक workflow के बाद दूसरा चलाने के लिए `workflow_run`, बाहरी system के लिए `repository_dispatch`। फिर `types` और filters से सीमित करें।

> **Exam tip:** Use `pull_request` (not `pull_request_target`) for building untrusted PR code; `pull_request_target` runs in the base repo context with secrets and is a common security trap.

---

## Use the components of a workflow

### Q6. What is the correct syntax and indentation for workflow jobs?

**English**

A workflow is YAML: top-level keys are `name`, `on`, optional `permissions`/`env`/`defaults`/`concurrency`, and `jobs`. Each job is a map under `jobs` keyed by a job ID, and must have `runs-on` (or `uses` for a reusable workflow) and `steps`. Steps are a list (each item starts with `-`) and each step has either `uses` or `run`. Indentation must use spaces, never tabs, and be consistent.

**Steps / Example**

1. Top level: `name`, `on`, `jobs`.
2. Under `jobs`: job IDs (letters, numbers, `-`, `_`; start with letter or `_`).
3. Under each job: `runs-on`, then `steps` as a list.

```yaml
name: Build
on: push
jobs:
  build:                 # job ID
    name: Build and test # display name
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - name: Checkout
        uses: actions/checkout@v4
      - name: Test
        run: npm test
```

**Hinglish**

Workflow YAML hota hai: top level pe `name`, `on`, `jobs`. Har job ek job ID ke under hoti hai jisme `runs-on` aur `steps` hote hain. Steps list hain (`-` se shuru) aur har step mein `uses` ya `run` hota hai. Indentation sirf spaces se.

**हिन्दी**

Workflow एक YAML file है: top level पर `name`, `on`, `jobs`। हर job एक job ID के नीचे होती है जिसमें `runs-on` और `steps` होते हैं। Steps एक list हैं (`-` से शुरू) और हर step में `uses` या `run` होता है। Indentation केवल spaces से करें।

> **Exam tip:** A single step cannot have both `uses` and `run`; and `steps` belong to a job, not directly under `jobs`.

---

### Q7. How do you use job steps for actions and shell commands?

**English**

A step with `uses` runs an action (from a repository, a local path, or a Docker image) and passes parameters with `with`. A step with `run` executes shell commands; you can choose the shell with `shell` and the folder with `working-directory`. Steps in a job run sequentially on the same runner and share the workspace.

**Steps / Example**

1. Use `uses: owner/repo@ref` with `with:` for actions.
2. Use `run:` (multi-line with `|`) for commands.
3. Give steps an `id` if later steps need their outputs.

```yaml
steps:
  - uses: actions/checkout@v4
  - uses: actions/setup-node@v4
    with:
      node-version: 22
  - name: Install and test
    run: |
      npm ci
      npm test
    working-directory: ./app
  - name: PowerShell step
    shell: pwsh
    run: Write-Output "Hello"
  - uses: ./.github/actions/my-local-action   # local action
  - uses: docker://alpine:3.20                # Docker Hub image
```

**Hinglish**

`uses` wala step action chalata hai aur `with` se inputs deta hai. `run` wala step shell commands chalata hai; `shell` aur `working-directory` set kar sakte ho. Ek job ke steps same runner pe ek ke baad ek chalte hain.

**हिन्दी**

`uses` वाला step एक action चलाता है और `with` से inputs देता है। `run` वाला step shell commands चलाता है; `shell` और `working-directory` set किए जा सकते हैं। एक job के steps एक ही runner पर क्रम से चलते हैं।

> **Exam tip:** Local actions (`./path`) require `actions/checkout` first, because the action files must be in the workspace.

---

### Q8. How do you use conditional keywords for steps?

**English**

The `if` key on a job or step evaluates an expression; the step runs only if it is true. Status-check functions control behavior after failures: `success()` (default), `failure()`, `always()`, and `cancelled()`. `${{ }}` can be omitted in `if`, except when the expression starts with `!`. `continue-on-error: true` lets a step fail without failing the job.

**Steps / Example**

1. Add `if:` with an expression using contexts (`github`, `env`, `steps`, `vars`, etc.).
2. Use `failure()` / `always()` for notification and cleanup steps.
3. Use `continue-on-error` for non-blocking steps.

```yaml
steps:
  - name: Deploy only from main
    if: github.ref == 'refs/heads/main' && github.event_name == 'push'
    run: ./deploy.sh
  - name: Lint (non-blocking)
    run: npm run lint
    continue-on-error: true
  - name: Notify on failure
    if: failure()
    run: echo "Something failed"
  - name: Cleanup
    if: always()
    run: rm -rf tmp/
```

**Hinglish**

`if` key expression check karti hai; true ho tabhi step chalta hai. `success()`, `failure()`, `always()`, `cancelled()` status functions hain. `continue-on-error: true` se step fail hone par bhi job fail nahi hoti.

**हिन्दी**

`if` key एक expression जाँचती है; true होने पर ही step चलता है। `success()`, `failure()`, `always()`, `cancelled()` status functions हैं। `continue-on-error: true` से step fail होने पर भी job fail नहीं होती।

> **Exam tip:** Secrets cannot be referenced directly in `if:`; copy the secret into `env` and test the env var instead.

---

### Q9. How do actions, workflows, jobs, steps, runs, and the Marketplace work together?

**English**

An **event** triggers a **workflow** (a YAML file in `.github/workflows`). Each trigger creates a **workflow run**. A workflow contains **jobs**, which run in parallel by default, each on its own **runner**. A job is a sequence of **steps**; each step runs a shell command or an **action**, a reusable unit you can write yourself or find on the **GitHub Marketplace**.

**Steps / Example**

1. Event (`push`) fires.
2. Workflow `ci.yml` matches and a run is created (with a run ID and number).
3. Jobs `test` and `lint` start on separate runners; steps inside each run in order.
4. Steps call Marketplace actions such as `actions/setup-node`.

```yaml
on: push                          # event
jobs:                             # workflow -> jobs
  test:
    runs-on: ubuntu-latest        # runner
    steps:                        # steps
      - uses: actions/checkout@v4 # action (from Marketplace)
      - run: npm test             # shell command
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm run lint
```

**Hinglish**

Event workflow ko trigger karta hai, har trigger ek workflow run banata hai. Workflow mein jobs hoti hain jo default parallel chalti hain, har job alag runner pe. Job mein steps hote hain jo command ya action chalate hain; actions Marketplace se mil sakte hain.

**हिन्दी**

Event workflow को trigger करता है, हर trigger एक workflow run बनाता है। Workflow में jobs होती हैं जो default रूप से parallel चलती हैं, हर job अलग runner पर। Job में steps होते हैं जो command या action चलाते हैं; actions Marketplace से मिल सकते हैं।

> **Exam tip:** Jobs are parallel unless you add `needs`; steps within a job are always sequential.

---

### Q10. When should you use GitHub-hosted versus self-hosted runners?

**English**

GitHub-hosted runners are fresh, managed VMs (Ubuntu, Windows, macOS) with preinstalled tools, billed per minute for private repositories, and clean for every job. Self-hosted runners are machines you manage; use them for custom hardware (GPU, ARM, large memory), specific OS or software, access to private networks, or cost control at high volume. Self-hosted runners should not be used with public repositories because fork PRs could run untrusted code on your machine.

**Steps / Example**

1. Default choice: `runs-on: ubuntu-latest` (GitHub-hosted).
2. Need more power or static IPs: GitHub-hosted larger runners.
3. Need internal network or special hardware: self-hosted with labels.

```yaml
jobs:
  unit-tests:
    runs-on: ubuntu-latest            # GitHub-hosted
  integration:
    runs-on: [self-hosted, linux, x64, internal-db]  # self-hosted
```

**Hinglish**

GitHub-hosted runners GitHub manage karta hai, har job ke liye fresh VM milta hai. Self-hosted runners aap manage karte ho; special hardware, private network access, ya custom software ke liye use karo. Public repo mein self-hosted runner avoid karo.

**हिन्दी**

GitHub-hosted runners GitHub द्वारा manage होते हैं और हर job के लिए नया VM मिलता है। Self-hosted runners आप स्वयं manage करते हैं; विशेष hardware, private network access या custom software के लिए इनका उपयोग करें। Public repo में self-hosted runner से बचें।

> **Exam tip:** GitHub-hosted runners are ephemeral and clean every job; self-hosted runners keep state between jobs unless configured as ephemeral.

---

### Q11. How do you use workflow commands in a run step to communicate with the runner?

**English**

Workflow commands are special strings echoed to stdout (`::command param=value::message`) or values appended to environment files. Echo commands create annotations (`::error::`, `::warning::`, `::notice::`), group log lines (`::group::` / `::endgroup::`), mask values (`::add-mask::`), and print debug messages (`::debug::`). Environment files set outputs (`$GITHUB_OUTPUT`), env vars (`$GITHUB_ENV`), PATH entries (`$GITHUB_PATH`), and job summaries (`$GITHUB_STEP_SUMMARY`).

**Steps / Example**

1. Echo `::<command>::` lines for annotations, groups, and masking.
2. Append `name=value` to `$GITHUB_OUTPUT` / `$GITHUB_ENV`.
3. Append Markdown to `$GITHUB_STEP_SUMMARY`.

```yaml
steps:
  - id: meta
    run: |
      echo "::group::Build info"
      echo "::notice file=app.js,line=1::Building app"
      echo "::add-mask::$TEMP_PASSWORD"
      echo "version=1.4.0" >> "$GITHUB_OUTPUT"
      echo "$HOME/.local/bin" >> "$GITHUB_PATH"
      echo "### Build OK" >> "$GITHUB_STEP_SUMMARY"
      echo "::endgroup::"
  - run: echo "Version is ${{ steps.meta.outputs.version }}"
```

**Hinglish**

Workflow commands `::command::message` format mein stdout pe print hote hain ya environment files mein likhe jaate hain. `::error::`, `::warning::`, `::group::`, `::add-mask::` jaise commands hain. Outputs ke liye `$GITHUB_OUTPUT`, env ke liye `$GITHUB_ENV`, summary ke liye `$GITHUB_STEP_SUMMARY`.

**हिन्दी**

Workflow commands `::command::message` format में stdout पर print होते हैं या environment files में लिखे जाते हैं। `::error::`, `::warning::`, `::group::`, `::add-mask::` जैसे commands हैं। Outputs के लिए `$GITHUB_OUTPUT`, env के लिए `$GITHUB_ENV`, summary के लिए `$GITHUB_STEP_SUMMARY`।

> **Exam tip:** `::set-output` and `::set-env` are deprecated/disabled; any answer using them is the trap. Use `$GITHUB_OUTPUT` and `$GITHUB_ENV`.

---

### Q12. How do you create dependent jobs?

**English**

`needs` makes a job wait for one or more other jobs to complete successfully. If a needed job fails or is skipped, the dependent job is skipped unless its `if` uses a status function such as `always()`. Dependent jobs can read outputs of needed jobs through the `needs` context.

**Steps / Example**

1. Add `needs: <job-id>` or `needs: [a, b]`.
2. Expose values with job `outputs`.
3. Read them in the dependent job with `needs.<job>.outputs.<name>`.

```yaml
jobs:
  build:
    runs-on: ubuntu-latest
    outputs:
      tag: ${{ steps.t.outputs.tag }}
    steps:
      - id: t
        run: echo "tag=v${{ github.run_number }}" >> "$GITHUB_OUTPUT"
  test:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - run: echo "Testing ${{ needs.build.outputs.tag }}"
  report:
    needs: [build, test]
    if: always()
    runs-on: ubuntu-latest
    steps:
      - run: echo "test result = ${{ needs.test.result }}"
```

**Hinglish**

`needs` se ek job doosri job ke successful complete hone ka wait karti hai. Needed job fail ho to dependent job skip hoti hai, jab tak `if: always()` na lagao. Outputs `needs.<job>.outputs` se milte hain.

**हिन्दी**

`needs` से एक job दूसरी job के सफलतापूर्वक पूरा होने की प्रतीक्षा करती है। Needed job fail होने पर dependent job skip हो जाती है, जब तक `if: always()` न लगाया जाए। Outputs `needs.<job>.outputs` से मिलते हैं।

> **Exam tip:** Without `needs`, jobs run in parallel; `needs` is the only way to order jobs within one workflow.

---

## Use encrypted secrets and environment variables as part of a workflow

### Q13. How do you use encrypted secrets to store sensitive information?

**English**

Secrets are encrypted values stored at the organization, repository, or environment level and are read with the `secrets` context. They are redacted (masked) in logs and are not passed to workflows triggered from forked repositories (except a read-only `GITHUB_TOKEN`). Pass secrets to commands through `env` or action `with` inputs rather than inline in scripts.

**Steps / Example**

1. Create the secret in the repository settings (Secrets and variables > Actions) or with `gh secret set API_KEY`.
2. Reference it as `${{ secrets.API_KEY }}`.
3. Map it to an env var for shell use.

```yaml
steps:
  - name: Call API
    env:
      API_KEY: ${{ secrets.API_KEY }}
    run: curl -H "Authorization: Bearer $API_KEY" https://api.example.com/health
```

**Hinglish**

Secrets encrypted values hain jo org, repo ya environment level pe store hote hain aur `secrets` context se milte hain. Logs mein mask hote hain aur fork se aaye PR workflows ko nahi milte. Inhe `env` ya `with` se pass karo.

**हिन्दी**

Secrets encrypted values हैं जो org, repo या environment स्तर पर रखे जाते हैं और `secrets` context से पढ़े जाते हैं। Logs में ये mask होते हैं और fork से आए PR workflows को नहीं मिलते। इन्हें `env` या `with` के माध्यम से pass करें।

> **Exam tip:** Secret names cannot start with `GITHUB_`, and non-sensitive config should go in configuration variables (`vars` context), not secrets.

---

### Q14. Which default environment variables are available during a workflow?

**English**

GitHub sets default variables on every runner, including `CI=true`, `GITHUB_SHA`, `GITHUB_REF`, `GITHUB_REF_NAME`, `GITHUB_REPOSITORY`, `GITHUB_ACTOR`, `GITHUB_EVENT_NAME`, `GITHUB_EVENT_PATH`, `GITHUB_WORKSPACE`, `GITHUB_RUN_ID`, `GITHUB_RUN_NUMBER`, `GITHUB_JOB`, `RUNNER_OS`, and `RUNNER_TEMP`. They are available to shell commands on the runner; most have an equivalent in the `github` or `runner` context for use in expressions.

**Steps / Example**

1. Use `$GITHUB_*` directly in `run` steps.
2. Use `${{ github.* }}` in YAML expressions (for example in `if`).

```yaml
steps:
  - run: |
      echo "Repo:   $GITHUB_REPOSITORY"
      echo "Commit: $GITHUB_SHA"
      echo "Ref:    $GITHUB_REF_NAME"
      echo "Run:    $GITHUB_RUN_ID / #$GITHUB_RUN_NUMBER"
      echo "OS:     $RUNNER_OS"
  - if: github.event_name == 'push'
    run: echo "pushed by ${{ github.actor }}"
```

**Hinglish**

Har runner pe default variables milte hain jaise `GITHUB_SHA`, `GITHUB_REF`, `GITHUB_REPOSITORY`, `GITHUB_WORKSPACE`, `GITHUB_RUN_ID`, `RUNNER_OS`, `CI`. Shell mein `$GITHUB_SHA` aur expressions mein `${{ github.sha }}` use karo.

**हिन्दी**

हर runner पर default variables मिलते हैं जैसे `GITHUB_SHA`, `GITHUB_REF`, `GITHUB_REPOSITORY`, `GITHUB_WORKSPACE`, `GITHUB_RUN_ID`, `RUNNER_OS`, `CI`। Shell में `$GITHUB_SHA` और expressions में `${{ github.sha }}` का उपयोग करें।

> **Exam tip:** Default env vars exist only on the runner, so they cannot be used in places evaluated before the job starts (like `runs-on`); use contexts there.

---

### Q15. Where can you set custom environment variables in a workflow?

**English**

`env` can be set at three levels: workflow (all jobs), job (all steps in that job), and step (that step only). The most specific level wins when names collide. Reusable, non-secret values can also be stored as configuration variables at org, repo, or environment level and read with `${{ vars.NAME }}`.

**Steps / Example**

1. Workflow-level `env` under the top level.
2. Job-level `env` under the job.
3. Step-level `env` under the step.

```yaml
env:
  APP: web                # workflow level
jobs:
  build:
    runs-on: ubuntu-latest
    env:
      STAGE: test         # job level
    steps:
      - run: echo "$APP $STAGE $REGION ${{ vars.TEAM }}"
        env:
          REGION: eu-west # step level
```

**Hinglish**

`env` teen level pe set hota hai: workflow, job aur step. Same naam ho to sabse specific (step) wala jeet-ta hai. Non-secret values ke liye configuration variables (`vars`) bhi use kar sakte ho.

**हिन्दी**

`env` तीन स्तरों पर set होता है: workflow, job और step। एक ही नाम होने पर सबसे विशिष्ट (step) स्तर वाला मान लागू होता है। Non-secret values के लिए configuration variables (`vars`) का भी उपयोग किया जा सकता है।

> **Exam tip:** Precedence is step > job > workflow; know that `vars` (variables) are plain text while `secrets` are masked.

---

### Q16. When should you use the `GITHUB_TOKEN` secret?

**English**

`GITHUB_TOKEN` is an installation token created automatically for each job and scoped to the repository that runs the workflow. Use it to call the GitHub API, push commits, comment on PRs, publish to GitHub Packages, or create releases in the same repository. Set least-privilege access with the `permissions` key; the token expires when the job finishes. Use a GitHub App token or PAT only when you need cross-repository access or need the resulting events to trigger other workflows.

**Steps / Example**

1. Set `permissions` at workflow or job level.
2. Pass `secrets.GITHUB_TOKEN` (or `github.token`) to the tool.

```yaml
permissions:
  contents: read
  pull-requests: write
jobs:
  comment:
    runs-on: ubuntu-latest
    steps:
      - run: gh pr comment "${{ github.event.pull_request.number }}" --body "Thanks!" --repo "$GITHUB_REPOSITORY"
        env:
          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

**Hinglish**

`GITHUB_TOKEN` har job ke liye apne aap banta hai aur sirf usi repo tak limited hota hai. API calls, PR comments, packages publish, releases ke liye use karo. `permissions` se minimum access do; job khatam hote hi token expire ho jaata hai.

**हिन्दी**

`GITHUB_TOKEN` हर job के लिए अपने आप बनता है और केवल उसी repo तक सीमित होता है। API calls, PR comments, packages publish और releases के लिए इसका उपयोग करें। `permissions` से न्यूनतम access दें; job समाप्त होते ही token expire हो जाता है।

> **Exam tip:** If any permission is listed in `permissions`, all unlisted permissions become `none`; and pushes made with `GITHUB_TOKEN` do not trigger new workflow runs.

---

### Q17. How do you use workflow commands to set environment variables?

**English**

Append `NAME=value` to the file at `$GITHUB_ENV`; the variable becomes available to all subsequent steps in the same job (not the current step). For multi-line values use the delimiter syntax `NAME<<EOF ... EOF`. The old `::set-env` command is disabled for security reasons.

**Steps / Example**

1. In a step, write to `$GITHUB_ENV`.
2. Read the variable in a later step.

```yaml
steps:
  - run: |
      echo "BUILD_DATE=$(date -u +%F)" >> "$GITHUB_ENV"
      {
        echo "NOTES<<EOF"
        cat CHANGELOG.md
        echo "EOF"
      } >> "$GITHUB_ENV"
  - run: echo "Built on $BUILD_DATE"
  - shell: pwsh
    run: "\"MODE=release\" >> $env:GITHUB_ENV"
```

**Hinglish**

`$GITHUB_ENV` file mein `NAME=value` likho; ye variable usi job ke agle steps mein milta hai, current step mein nahi. Multi-line ke liye `NAME<<EOF` syntax. `::set-env` ab disabled hai.

**हिन्दी**

`$GITHUB_ENV` file में `NAME=value` लिखें; यह variable उसी job के अगले steps में उपलब्ध होता है, वर्तमान step में नहीं। Multi-line के लिए `NAME<<EOF` syntax है। `::set-env` अब disabled है।

> **Exam tip:** `$GITHUB_ENV` does not cross job boundaries; use job `outputs` or artifacts to pass data to another job.

---

## Create a workflow for a particular purpose

### Q18. How do you add a script to a workflow?

**English**

Either write commands inline in a `run` step or commit a script file and call it. A committed script needs `actions/checkout` first and must be executable (or invoked through its interpreter). Use `shell` to choose bash, pwsh, python, and so on.

**Steps / Example**

1. Commit `scripts/build.sh` and mark it executable (`git update-index --chmod=+x scripts/build.sh`).
2. Check out the repo, then run it.

```yaml
steps:
  - uses: actions/checkout@v4
  - run: ./scripts/build.sh
  - run: bash scripts/other.sh        # no exec bit needed
  - shell: python
    run: |
      import platform
      print(platform.system())
```

**Hinglish**

Script inline `run` mein likho ya repo mein file commit karke chalao. File chalane se pehle `actions/checkout` zaroori hai aur file executable honi chahiye. `shell` se bash, pwsh, python choose kar sakte ho.

**हिन्दी**

Script को inline `run` में लिखें या repo में file commit करके चलाएँ। File चलाने से पहले `actions/checkout` आवश्यक है और file executable होनी चाहिए। `shell` से bash, pwsh, python चुना जा सकता है।

> **Exam tip:** "Permission denied" on a script usually means the executable bit was not committed.

---

### Q19. How do you publish to GitHub Packages using a workflow?

**English**

Authenticate to the package registry with `GITHUB_TOKEN` and grant `packages: write`. For npm, `actions/setup-node` writes an `.npmrc` pointing at `https://npm.pkg.github.com` when you set `registry-url`, and `NODE_AUTH_TOKEN` supplies the token. A common trigger is a published release.

**Steps / Example**

1. Set the package name scope to the owner (for example `@my-org/my-lib`).
2. Use `setup-node` with `registry-url`.
3. Run `npm publish` with `NODE_AUTH_TOKEN`.

```yaml
on:
  release:
    types: [published]
permissions:
  contents: read
  packages: write
jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          registry-url: https://npm.pkg.github.com
      - run: npm ci
      - run: npm publish
        env:
          NODE_AUTH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

**Hinglish**

GitHub Packages ke liye `GITHUB_TOKEN` se login karo aur `packages: write` permission do. npm ke liye `setup-node` mein `registry-url` set karo aur `NODE_AUTH_TOKEN` se `npm publish` chalao.

**हिन्दी**

GitHub Packages के लिए `GITHUB_TOKEN` से login करें और `packages: write` permission दें। npm के लिए `setup-node` में `registry-url` set करें और `NODE_AUTH_TOKEN` के साथ `npm publish` चलाएँ।

> **Exam tip:** Missing `packages: write` is the usual cause of a 403 when publishing.

---

### Q20. How do you publish an image to GitHub Container Registry (GHCR)?

**English**

Log in to `ghcr.io` with `docker/login-action` using `github.actor` and `GITHUB_TOKEN`, then build and push with `docker/build-push-action`. Image names follow `ghcr.io/<owner>/<image>:<tag>` and must be lowercase. The job needs `packages: write`.

**Steps / Example**

1. Grant `packages: write`.
2. Log in, generate tags with `docker/metadata-action`, build and push.

```yaml
permissions:
  contents: read
  packages: write
jobs:
  image:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - id: meta
        uses: docker/metadata-action@v5
        with:
          images: ghcr.io/${{ github.repository }}
      - uses: docker/build-push-action@v6
        with:
          context: .
          push: true
          tags: ${{ steps.meta.outputs.tags }}
          labels: ${{ steps.meta.outputs.labels }}
```

**Hinglish**

`docker/login-action` se `ghcr.io` pe `GITHUB_TOKEN` ke saath login karo, phir `docker/build-push-action` se build aur push. Image naam `ghcr.io/owner/image:tag` aur lowercase hona chahiye. `packages: write` chahiye.

**हिन्दी**

`docker/login-action` से `ghcr.io` पर `GITHUB_TOKEN` के साथ login करें, फिर `docker/build-push-action` से build और push करें। Image का नाम `ghcr.io/owner/image:tag` और lowercase होना चाहिए। `packages: write` आवश्यक है।

> **Exam tip:** The registry host is `ghcr.io`; the older `docker.pkg.github.com` Docker registry is replaced by the Container registry.

---

### Q21. How do you use database and service containers in a workflow?

**English**

`services` starts Docker containers (for example Postgres or Redis) alongside the job and removes them when it ends. If the job runs directly on the runner, reach a service on `localhost` with mapped `ports`; if the job runs in a `container`, reach it by its service label as hostname. Service containers require a Linux runner (with Docker on self-hosted).

**Steps / Example**

1. Define the service, image, env, ports, and a health check.
2. Connect from steps using `localhost:<port>`.

```yaml
jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16
        env:
          POSTGRES_PASSWORD: postgres
        ports:
          - 5432:5432
        options: >-
          --health-cmd "pg_isready -U postgres"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
    steps:
      - uses: actions/checkout@v4
      - run: npm ci && npm test
        env:
          DATABASE_URL: postgres://postgres:postgres@localhost:5432/postgres
```

**Hinglish**

`services` se job ke saath Postgres/Redis jaise containers chalte hain. Job runner pe ho to `localhost` + mapped port, job container mein ho to service label hostname hota hai. Linux runner chahiye.

**हिन्दी**

`services` से job के साथ Postgres/Redis जैसे containers चलते हैं। Job runner पर हो तो `localhost` और mapped port से, और job container में हो तो service label को hostname के रूप में उपयोग करें। Linux runner आवश्यक है।

> **Exam tip:** Hostname depends on where the job runs: `localhost` on the runner, the service name (e.g. `postgres`) inside a job container.

---

### Q22. How do you use labels to route workflows to specific runners?

**English**

`runs-on` accepts a label or an array of labels; a job is sent only to a runner that has all listed labels. Self-hosted runners get default labels (`self-hosted`, OS such as `linux`, architecture such as `x64`) plus custom labels you add. You can also target a runner group with `runs-on: { group: ..., labels: ... }`.

**Steps / Example**

1. Add a custom label (e.g. `gpu`) to the runner during `config.sh --labels gpu` or in settings.
2. Reference all required labels in `runs-on`.

```yaml
jobs:
  train:
    runs-on: [self-hosted, linux, x64, gpu]
  build:
    runs-on:
      group: prod-runners
      labels: [linux]
```

**Hinglish**

`runs-on` mein label ya labels ki list do; job sirf us runner pe jaati hai jiske paas saare labels hon. Self-hosted runners ke default labels `self-hosted`, OS, architecture hote hain, aur custom labels add kar sakte ho.

**हिन्दी**

`runs-on` में label या labels की list दें; job केवल उस runner पर जाती है जिसके पास सभी labels हों। Self-hosted runners के default labels `self-hosted`, OS और architecture होते हैं, और custom labels जोड़े जा सकते हैं।

> **Exam tip:** Label matching is AND, not OR; if no runner has every label, the job stays queued.

---

### Q23. How do you use CodeQL as a step in a workflow?

**English**

CodeQL code scanning uses the `github/codeql-action` actions: `init` (choose languages), optionally `autobuild` or your own build, and `analyze` (uploads SARIF results to the Security tab). The job needs `security-events: write`. Run it on push, pull request, and a schedule.

**Steps / Example**

1. Grant `security-events: write` (and `contents: read`).
2. Add `init`, build, `analyze`.

```yaml
on:
  push:
    branches: [main]
  pull_request:
  schedule:
    - cron: "0 3 * * 1"
permissions:
  contents: read
  security-events: write
jobs:
  analyze:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        language: [javascript-typescript, python]
    steps:
      - uses: actions/checkout@v4
      - uses: github/codeql-action/init@v4
        with:
          languages: ${{ matrix.language }}
      - uses: github/codeql-action/autobuild@v4
      - uses: github/codeql-action/analyze@v4
```

**Hinglish**

CodeQL ke liye `github/codeql-action` ke `init`, `autobuild`, `analyze` steps use karo. `security-events: write` permission chahiye. Results Security tab mein code scanning alerts ke roop mein dikhte hain.

**हिन्दी**

CodeQL के लिए `github/codeql-action` के `init`, `autobuild`, `analyze` steps का उपयोग करें। `security-events: write` permission आवश्यक है। Results Security tab में code scanning alerts के रूप में दिखते हैं।

> **Exam tip:** Remember the order `init` -> build -> `analyze`, and the `security-events: write` permission. (Older material shows `@v3`; `@v4` is the current major.)

---

### Q24. How do you publish a component as a GitHub release using Actions?

**English**

Trigger on a version tag push, build the artifact, and create a release with the GitHub CLI (`gh release create`) or a release action, uploading files as release assets. The job needs `contents: write`. `--generate-notes` builds release notes from merged PRs.

**Steps / Example**

1. Trigger on tags `v*`.
2. Build the files.
3. Create the release and upload assets.

```yaml
on:
  push:
    tags: ["v*.*.*"]
permissions:
  contents: write
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: tar czf app-${{ github.ref_name }}.tar.gz dist/
      - run: gh release create "${{ github.ref_name }}" app-*.tar.gz --generate-notes
        env:
          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

**Hinglish**

Version tag push pe trigger karo, build karo, aur `gh release create` se release banao aur files upload karo. `contents: write` permission chahiye. `--generate-notes` se release notes apne aap bante hain.

**हिन्दी**

Version tag push पर trigger करें, build करें, और `gh release create` से release बनाकर files upload करें। `contents: write` permission आवश्यक है। `--generate-notes` से release notes अपने आप बनते हैं।

> **Exam tip:** Creating releases needs `contents: write`, not `packages: write`.

---

### Q25. How do you deploy a release to a cloud provider from a workflow?

**English**

Use the provider's official login action and prefer OpenID Connect (OIDC) over long-lived keys: the workflow requests a short-lived token (`id-token: write`) that the cloud trusts through a federated identity configured for your repo/branch/environment. Combine it with an environment for approvals and environment-scoped secrets.

**Steps / Example**

1. In the cloud, create a federated credential/role trusting `token.actions.githubusercontent.com` for your repo.
2. Grant `id-token: write` and `contents: read`.
3. Log in, then deploy.

```yaml
on:
  release:
    types: [published]
permissions:
  id-token: write
  contents: read
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production
    steps:
      - uses: actions/checkout@v4
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::123456789012:role/gh-deploy
          aws-region: us-east-1
      - run: aws s3 sync ./dist s3://my-site-bucket --delete
```

**Hinglish**

Cloud ke official login action use karo aur OIDC prefer karo: workflow `id-token: write` se short-lived token leta hai jise cloud trust karta hai. Long-lived keys secrets mein rakhne ki zaroorat nahi. Approval ke liye environment lagao.

**हिन्दी**

Cloud के official login action का उपयोग करें और OIDC को प्राथमिकता दें: workflow `id-token: write` से short-lived token लेता है जिस पर cloud भरोसा करता है। Long-lived keys secrets में रखने की आवश्यकता नहीं होती। Approval के लिए environment जोड़ें।

> **Exam tip:** OIDC requires `permissions: id-token: write`; forgetting it is the most common OIDC failure.

---

## Manage workflow runs

### Q26. How do you configure caching of workflow dependencies?

**English**

`actions/cache` saves and restores directories keyed by a string you build, usually from the OS and a hash of the lock file. On a miss, `restore-keys` provide prefix fallbacks, and the cache is saved at the end of the job. Many setup actions (e.g. `setup-node` with `cache: npm`) cache automatically. Caches not accessed in 7 days are evicted and there is a per-repository size limit (10 GB by default).

**Steps / Example**

1. Choose the path to cache and a key based on the lock file.
2. Add `restore-keys` fallbacks.
3. Or use the built-in `cache` option of a setup action.

```yaml
steps:
  - uses: actions/checkout@v4
  - uses: actions/cache@v4
    with:
      path: ~/.npm
      key: ${{ runner.os }}-npm-${{ hashFiles('**/package-lock.json') }}
      restore-keys: |
        ${{ runner.os }}-npm-
  - run: npm ci
  # alternative:
  # - uses: actions/setup-node@v4
  #   with: { node-version: 22, cache: npm }
```

**Hinglish**

`actions/cache` key ke basis pe directories save/restore karta hai; key usually OS + lock file hash hoti hai. Miss hone pe `restore-keys` fallback dete hain. `setup-node` jaise actions mein `cache: npm` built-in hai. 7 din unused cache hat jaata hai.

**हिन्दी**

`actions/cache` key के आधार पर directories को save/restore करता है; key सामान्यतः OS और lock file hash से बनती है। Miss होने पर `restore-keys` fallback देते हैं। `setup-node` जैसे actions में `cache: npm` built-in है। 7 दिन तक उपयोग न होने वाला cache हटा दिया जाता है।

> **Exam tip:** Cache is for dependencies reused across runs; artifacts are for outputs you keep or share between jobs. Don't confuse them.

---

### Q27. How do you pass data between jobs in a workflow?

**English**

Small values: set a step output via `$GITHUB_OUTPUT`, map it to a job `outputs` entry, and read it with `needs.<job>.outputs.<name>`. Files: upload with `actions/upload-artifact` and download in the next job with `actions/download-artifact`. Each job runs on a fresh runner, so files do not persist otherwise.

**Steps / Example**

1. Producer job: write files and upload artifact; expose outputs.
2. Consumer job: `needs` the producer, download artifact, read outputs.

```yaml
jobs:
  build:
    runs-on: ubuntu-latest
    outputs:
      version: ${{ steps.v.outputs.version }}
    steps:
      - uses: actions/checkout@v4
      - id: v
        run: echo "version=$(jq -r .version package.json)" >> "$GITHUB_OUTPUT"
      - run: npm ci && npm run build
      - uses: actions/upload-artifact@v4
        with:
          name: dist
          path: dist/
  deploy:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - uses: actions/download-artifact@v4
        with:
          name: dist
          path: dist/
      - run: echo "Deploying ${{ needs.build.outputs.version }}"
```

**Hinglish**

Chhoti values ke liye step output -> job `outputs` -> `needs.<job>.outputs`. Files ke liye `upload-artifact` aur `download-artifact`. Har job naye runner pe chalti hai, isliye files apne aap nahi milti.

**हिन्दी**

छोटी values के लिए step output -> job `outputs` -> `needs.<job>.outputs` का उपयोग करें। Files के लिए `upload-artifact` और `download-artifact`। हर job नए runner पर चलती है, इसलिए files अपने आप उपलब्ध नहीं होतीं।

> **Exam tip:** With `upload-artifact@v4`, artifact names must be unique within a run and artifacts are immutable; uploading twice to the same name fails.

---

### Q28. How do you remove workflow artifacts from GitHub?

**English**

Artifacts can be deleted manually from the workflow run's summary page (delete icon next to the artifact), or with the REST API (`DELETE /repos/{owner}/{repo}/actions/artifacts/{artifact_id}`). To limit storage, set `retention-days` on upload or change the default retention in repository/organization Actions settings. Deleted artifacts cannot be restored.

**Steps / Example**

1. Open the run summary and delete the artifact, or
2. List and delete via API/CLI.
3. Prevent buildup with `retention-days`.

```yaml
- uses: actions/upload-artifact@v4
  with:
    name: test-report
    path: reports/
    retention-days: 5
```

```bash
gh api repos/OWNER/REPO/actions/artifacts --jq '.artifacts[] | "\(.id) \(.name)"'
gh api -X DELETE repos/OWNER/REPO/actions/artifacts/123456789
```

**Hinglish**

Artifacts run summary page se delete kar sakte ho ya REST API `DELETE .../actions/artifacts/{id}` se. Storage control ke liye `retention-days` set karo ya settings mein default retention badlo. Delete ke baad wapas nahi aate.

**हिन्दी**

Artifacts को run summary page से या REST API `DELETE .../actions/artifacts/{id}` से delete किया जा सकता है। Storage नियंत्रित करने के लिए `retention-days` set करें या settings में default retention बदलें। Delete करने के बाद ये वापस नहीं आते।

> **Exam tip:** Default retention is 90 days; `retention-days` cannot exceed the repository/organization limit.

---

### Q29. How do you add a workflow status badge?

**English**

A badge is an SVG served from the workflow's URL: `https://github.com/OWNER/REPO/actions/workflows/FILE.yml/badge.svg`. Add `?branch=` or `?event=` query parameters to show the status for a specific branch or event. The Actions UI also offers a "Create status badge" option that generates the Markdown.

**Steps / Example**

1. Identify the workflow file name (e.g. `ci.yml`).
2. Add the Markdown to `README.md`.

```markdown
[![CI](https://github.com/OWNER/REPO/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/OWNER/REPO/actions/workflows/ci.yml)
```

**Hinglish**

Badge URL `https://github.com/OWNER/REPO/actions/workflows/FILE.yml/badge.svg` hota hai. `?branch=main` ya `?event=push` se filter karo. README mein Markdown image ki tarah daalo.

**हिन्दी**

Badge का URL `https://github.com/OWNER/REPO/actions/workflows/FILE.yml/badge.svg` होता है। `?branch=main` या `?event=push` से filter करें। README में इसे Markdown image की तरह जोड़ें।

> **Exam tip:** The badge path uses the workflow file name, and by default shows the status of the default branch.

---

### Q30. How do you add environment protections?

**English**

Environments (repository settings > Environments) group deployment targets with protection rules: required reviewers, a wait timer, allowed deployment branches/tags, prevent self-review, and custom deployment protection rules (GitHub Apps). A job that references `environment:` waits until all rules pass, and only then gets access to that environment's secrets and variables.

**Steps / Example**

1. Create an environment such as `production` in repository settings.
2. Add rules: reviewers, wait timer, "selected branches" = `main`.
3. Add environment secrets.
4. Reference the environment in the job.

```yaml
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: production
      url: https://app.example.com
    steps:
      - run: ./deploy.sh
        env:
          TOKEN: ${{ secrets.PROD_DEPLOY_TOKEN }}   # environment secret
```

**Hinglish**

Environment mein protection rules hote hain: required reviewers, wait timer, allowed branches, custom protection rules. Job `environment:` reference karti hai to rules pass hone tak rukti hai, aur tabhi environment secrets milte hain.

**हिन्दी**

Environment में protection rules होते हैं: required reviewers, wait timer, allowed branches और custom protection rules। Job जब `environment:` को reference करती है तो rules पास होने तक रुकती है, और उसके बाद ही environment secrets मिलते हैं।

> **Exam tip:** Environment secrets are not available until protection rules pass, which is why they are safer than repository secrets for production.

---

### Q31. How do you define a matrix of different job configurations?

**English**

`strategy.matrix` creates one job per combination of variable values. `include` adds extra combinations or variables, `exclude` removes combinations, `fail-fast` (default `true`) cancels remaining jobs when one fails, and `max-parallel` limits concurrency. A matrix can generate at most 256 jobs per workflow run.

**Steps / Example**

1. Define variables (e.g. `os`, `node`).
2. Reference them with `matrix.<name>`.
3. Tune with `include`, `exclude`, `fail-fast`, `max-parallel`.

```yaml
jobs:
  test:
    runs-on: ${{ matrix.os }}
    strategy:
      fail-fast: false
      max-parallel: 4
      matrix:
        os: [ubuntu-latest, windows-latest]
        node: [20, 22]
        exclude:
          - os: windows-latest
            node: 20
        include:
          - os: ubuntu-latest
            node: 24
            experimental: true
    continue-on-error: ${{ matrix.experimental == true }}
    steps:
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ matrix.node }}
      - run: node --version
```

**Hinglish**

`strategy.matrix` har combination ke liye alag job banata hai. `include` extra combination add karta hai, `exclude` hatata hai, `fail-fast` ek fail hone pe baaki cancel karta hai, `max-parallel` concurrency limit karta hai. Max 256 jobs.

**हिन्दी**

`strategy.matrix` हर combination के लिए अलग job बनाता है। `include` अतिरिक्त combination जोड़ता है, `exclude` हटाता है, `fail-fast` एक के fail होने पर बाकी cancel करता है, और `max-parallel` concurrency सीमित करता है। अधिकतम 256 jobs।

> **Exam tip:** Count matrix jobs carefully: 2 OS x 2 versions = 4, minus excludes, plus includes that don't match an existing combination.

---

### Q32. How do you implement workflow approval gates?

**English**

Approval gates are implemented with environments that have required reviewers. When a job targets the environment, the run pauses with a "waiting" status and the listed reviewers (users or teams) get a notification to approve or reject. Combine with `needs` so the gated deployment runs only after build/test succeed.

**Steps / Example**

1. Create environment `production` with required reviewers (optionally prevent self-review).
2. Put the deploy job behind `needs` and `environment`.
3. A reviewer approves from the run page; the job then starts.

```yaml
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - run: echo build
  deploy-prod:
    needs: build
    runs-on: ubuntu-latest
    environment: production   # has required reviewers
    steps:
      - run: echo "Approved, deploying"
```

**Hinglish**

Approval gate environment ke required reviewers se banta hai. Job us environment ko target kare to run "waiting" mein rukta hai aur reviewers approve/reject karte hain. `needs` ke saath lagao taaki build/test ke baad hi deploy ho.

**हिन्दी**

Approval gate environment के required reviewers से बनाया जाता है। Job उस environment को target करे तो run "waiting" स्थिति में रुकता है और reviewers approve/reject करते हैं। `needs` के साथ जोड़ें ताकि build/test के बाद ही deploy हो।

> **Exam tip:** There is no `approval:` YAML key; approvals are configured on the environment, not in the workflow file.

---

## Practice Tasks

All tasks work on a free personal account with a public repository.

### Task 1: CI with multiple triggers and a matrix

**Goal:** Build a CI workflow that runs on push to `main`, on pull requests, and manually, testing on two OSes and two Node versions.

**Solution — Steps**

1. Create a public repo with a minimal Node project:

```bash
mkdir ci-demo && cd ci-demo && git init -b main
npm init -y
npm pkg set scripts.test="node -e \"console.log('tests pass')\""
mkdir -p .github/workflows
```

2. Create `.github/workflows/ci.yml`:

```yaml
name: CI
on:
  push:
    branches: [main]
  pull_request:
  workflow_dispatch:
jobs:
  test:
    runs-on: ${{ matrix.os }}
    strategy:
      fail-fast: false
      matrix:
        os: [ubuntu-latest, windows-latest]
        node: [20, 22]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ matrix.node }}
      - run: npm test
```

3. Commit and push to GitHub (`git add . && git commit -m "ci" && git remote add origin <url> && git push -u origin main`).

**Verify:** The Actions tab shows one "CI" run with 4 matrix jobs, all green. The workflow page shows a "Run workflow" button.

**Hinglish:** Node project banao, `ci.yml` mein `push`, `pull_request`, `workflow_dispatch` triggers aur 2x2 matrix lagao, push karo. Actions tab mein 4 jobs green dikhni chahiye.

**हिन्दी:** एक Node project बनाएँ, `ci.yml` में `push`, `pull_request`, `workflow_dispatch` triggers और 2x2 matrix जोड़ें, फिर push करें। Actions tab में 4 jobs green दिखनी चाहिए।

---

### Task 2: Pass data between jobs with outputs and artifacts

**Goal:** One job builds a file and a version string; a second job uses both.

**Solution — Steps**

1. Create `.github/workflows/handoff.yml`:

```yaml
name: Handoff
on: workflow_dispatch
jobs:
  build:
    runs-on: ubuntu-latest
    outputs:
      version: ${{ steps.v.outputs.version }}
    steps:
      - id: v
        run: echo "version=1.0.${{ github.run_number }}" >> "$GITHUB_OUTPUT"
      - run: |
          mkdir dist
          echo "built at $(date -u)" > dist/build.txt
      - uses: actions/upload-artifact@v4
        with:
          name: dist
          path: dist/
          retention-days: 3
  use:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - uses: actions/download-artifact@v4
        with:
          name: dist
      - run: |
          echo "Version: ${{ needs.build.outputs.version }}"
          cat build.txt
          echo "### Released ${{ needs.build.outputs.version }}" >> "$GITHUB_STEP_SUMMARY"
```

2. Push and run it from the Actions tab.

**Verify:** The `use` job log prints the version and the file content; the run summary shows the heading and a `dist` artifact.

**Hinglish:** `build` job `$GITHUB_OUTPUT` se version deti hai aur `upload-artifact` se file. `use` job `needs` se version padhti hai aur `download-artifact` se file. Summary mein heading dikhni chahiye.

**हिन्दी:** `build` job `$GITHUB_OUTPUT` से version और `upload-artifact` से file देती है। `use` job `needs` से version पढ़ती है और `download-artifact` से file लेती है। Summary में heading दिखनी चाहिए।

---

### Task 3: Service container integration test

**Goal:** Run a query against a Postgres service container in CI.

**Solution — Steps**

1. Create `.github/workflows/db.yml`:

```yaml
name: DB test
on: workflow_dispatch
jobs:
  db:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16
        env:
          POSTGRES_PASSWORD: postgres
        ports:
          - 5432:5432
        options: >-
          --health-cmd "pg_isready -U postgres"
          --health-interval 5s
          --health-timeout 5s
          --health-retries 10
    steps:
      - run: psql "postgres://postgres:postgres@localhost:5432/postgres" -c "select version();"
```

2. Push and run manually.

**Verify:** The log shows the "Initialize containers" step and the Postgres version string from `psql`.

**Hinglish:** `services` mein Postgres container define karo health check ke saath, phir `localhost:5432` pe `psql` chalao. Log mein Postgres version aana chahiye.

**हिन्दी:** `services` में health check के साथ Postgres container define करें, फिर `localhost:5432` पर `psql` चलाएँ। Log में Postgres version दिखना चाहिए।

---

### Task 4: Publish a container image to GHCR on a tag

**Goal:** Pushing a `v*` tag builds a Docker image and publishes it to `ghcr.io`, then creates a GitHub release.

**Solution — Steps**

1. Add a `Dockerfile`:

```dockerfile
FROM alpine:3.20
CMD ["echo", "hello from ghcr"]
```

2. Create `.github/workflows/release.yml` (the image tag must be lowercase; if your username has capitals, hard-code it in lowercase):

```yaml
name: Release
on:
  push:
    tags: ["v*"]
permissions:
  contents: write
  packages: write
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/build-push-action@v6
        with:
          context: .
          push: true
          tags: ghcr.io/${{ github.repository_owner }}/hello:${{ github.ref_name }}
      - run: gh release create "${{ github.ref_name }}" --generate-notes
        env:
          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

3. Tag and push: `git tag v0.1.0 && git push origin v0.1.0`.

**Verify:** A package `hello` appears under your profile's Packages and a release `v0.1.0` appears on the repo. `docker run ghcr.io/<you>/hello:v0.1.0` prints the message (make the package public or `docker login ghcr.io` first).

**Hinglish:** Dockerfile banao, workflow mein `ghcr.io` login, build-push, aur `gh release create` lagao, `contents: write` aur `packages: write` do. `v0.1.0` tag push karo; package aur release dono dikhne chahiye.

**हिन्दी:** Dockerfile बनाएँ, workflow में `ghcr.io` login, build-push और `gh release create` जोड़ें, तथा `contents: write` और `packages: write` permissions दें। `v0.1.0` tag push करें; package और release दोनों दिखने चाहिए।

---

### Task 5: Approval gate with an environment

**Goal:** A deploy job pauses until you approve it.

**Solution — Steps**

1. In the repository settings, open Environments, create `production`, add yourself as a required reviewer (available for public repos on a free plan), and add an environment secret `DEPLOY_TOKEN` with any dummy value.
2. Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy
on: workflow_dispatch
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - run: echo "build ok"
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment: production
    steps:
      - run: echo "token length is ${#DEPLOY_TOKEN}"
        env:
          DEPLOY_TOKEN: ${{ secrets.DEPLOY_TOKEN }}
```

3. Run the workflow manually.

**Verify:** After `build`, the run shows "Waiting" with a review prompt. After you approve, `deploy` runs and the secret value never appears in the log.

**Hinglish:** Settings mein `production` environment banao, khud ko required reviewer banao, environment secret daalo. Deploy job `environment: production` use kare; run approval ke liye rukega, approve karne pe chalega.

**हिन्दी:** Settings में `production` environment बनाएँ, स्वयं को required reviewer बनाएँ और environment secret जोड़ें। Deploy job `environment: production` का उपयोग करे; run approval के लिए रुकेगा और approve करने पर चलेगा।

---

### Task 6: Scheduled CodeQL scan with a status badge

**Goal:** Run CodeQL weekly and on PRs, and show its status badge in the README.

**Solution — Steps**

1. Create `.github/workflows/codeql.yml`:

```yaml
name: CodeQL
on:
  pull_request:
  schedule:
    - cron: "0 4 * * 1"
  workflow_dispatch:
permissions:
  contents: read
  security-events: write
jobs:
  analyze:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: github/codeql-action/init@v4
        with:
          languages: javascript-typescript
      - uses: github/codeql-action/analyze@v4
```

2. Add the badge to `README.md`:

```markdown
![CodeQL](https://github.com/OWNER/REPO/actions/workflows/codeql.yml/badge.svg)
```

3. Push and trigger it once manually.

**Verify:** The run completes, the Security tab shows code scanning results, and the README badge shows "passing".

**Hinglish:** CodeQL workflow `init` aur `analyze` ke saath, `security-events: write` permission aur weekly cron. README mein badge URL daalo. Security tab mein results aur badge "passing" dikhna chahiye.

**हिन्दी:** CodeQL workflow में `init` और `analyze`, `security-events: write` permission और साप्ताहिक cron जोड़ें। README में badge URL डालें। Security tab में results और badge पर "passing" दिखना चाहिए।

---
