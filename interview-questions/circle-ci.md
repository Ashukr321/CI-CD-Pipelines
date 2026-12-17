**English** | [Hinglish](circle-ci.hinglish.md) | [हिंदी](circle-ci.hi.md)

# CircleCI Interview Questions

Scenario-based questions with answers, from basic to advanced. Read the [CircleCI guide](../circle-ci/README.md) first.

> Limits and prices are from the CircleCI docs, checked in **December 2026**.

---

## Basic

<details>
<summary>

### Q1. The `build` job creates `dist/`, but the `deploy` job cannot find it. Why?

</summary>

**Answer:** Each job runs in its **own new container or VM**, so files do not move between jobs. Save the folder to a **workspace** in the first job and attach it in the second. Add `requires: [build]` in the workflow, because a job only sees the workspace of jobs that ran before it.

```yaml
jobs:
  build:
    executor: node
    steps:
      - checkout
      - run: npm ci && npm run build
      - persist_to_workspace:
          root: .
          paths: [dist]
  deploy:
    executor: node
    steps:
      - attach_workspace:
          at: .
      - run: ls dist/
```

</details>

<details>
<summary>

### Q2. What is the difference between a cache, a workspace, and an artifact?

</summary>

**Answer:**
- **Cache:** saves time between pipelines, like `~/.npm`. The job must still work without it.
- **Workspace:** passes files to later jobs in the **same workflow**, like `dist/`.
- **Artifact:** a file people open or download later, like the coverage report. You find it in the job's **Artifacts** tab.

</details>

<details>
<summary>

### Q3. You created a context named `production`, but `$SSH_HOST` is empty in the deploy job. What do you check?

</summary>

**Answer:** First, is the context **attached to the job** in the workflow? Creating it is not enough.

```yaml
workflows:
  ci-cd:
    jobs:
      - deploy:
          context: [production]
```

Then check that the variable name matches exactly. If the job is **unauthorized** instead, the context has a restriction (security group, project, or expression) that this run does not meet.

</details>

<details>
<summary>

### Q4. `docker build` fails with `Cannot connect to the Docker daemon` in a `cimg/node` job. How do you fix it?

</summary>

**Answer:** The `docker` executor runs your job **inside a container**, and there is no Docker engine in it. You have two options:

- Add the `setup_remote_docker` step to the job.
- Use the `machine` executor, which is a full VM with Docker. It is the simpler choice when the job mostly builds or runs containers.

</details>

---

## Intermediate

<details>
<summary>

### Q5. A broken cache was saved. You fixed the job, but it keeps restoring the old files. Why?

</summary>

**Answer:** Caches are **immutable**. `save_cache` skips a key that already exists, so the bad cache is never replaced. You cannot delete it either. Change the **version prefix** in both steps, for example from `npm-v1` to `npm-v2`:

```yaml
- restore_cache:
    keys:
      - npm-v2-{{ checksum "package-lock.json" }}
- run: npm ci
- save_cache:
    key: npm-v2-{{ checksum "package-lock.json" }}
    paths: [~/.npm]
```

The old cache expires by itself, after 15 days by default.

</details>

<details>
<summary>

### Q6. The test job takes 20 minutes. How do you bring it close to 5?

</summary>

**Answer:** Run it on 4 containers and split the test files **by timing**, so that every container finishes at about the same time. This example uses Jest with the `jest-junit` package:

```yaml
test:
  executor: node
  parallelism: 4
  environment:
    JEST_JUNIT_ADD_FILE_ATTRIBUTE: "true"
  steps:
    - checkout
    - run: npm ci
    - run: |
        circleci tests glob "tests/**/*.test.js" | circleci tests run \
          --command="xargs npx jest --ci --reporters=default --reporters=jest-junit" \
          --split-by=timings
    - store_test_results:
        path: junit.xml
```

`store_test_results` gives CircleCI the timings for the next run, so the first run is not balanced. Credits do not go down: you pay for all 4 containers, and `npm ci` runs 4 times.

</details>

<details>
<summary>

### Q7. A job fails only in CircleCI and passes on your laptop. How do you debug it?

</summary>

**Answer:** Use **Rerun job with SSH**, connect to the machine, and run the failing command there. Compare the Node version, environment variables, and memory.

The machine waits 10 minutes for you to connect, then stays open for up to 1 hour on the Free plan and 2 hours on paid plans. Cancel it when you are done.

Anyone who connects can read the job's secrets. For production contexts, add the restriction `not job.ssh.enabled`.

</details>

<details>
<summary>

### Q8. Your open source project gets pull requests from forks. Should you pass secrets to those builds?

</summary>

**Answer:** **No.** Anyone can open a fork PR, change the config or tests, and print or send out your secrets. CircleCI keeps both **Build forked pull requests** and **Pass secrets to builds from forked pull requests** off by default.

Turn on only the first one. Run lint and tests on forks, and keep publishing and deployment for after the merge.

</details>

<details>
<summary>

### Q9. The team is on the Free plan. A workflow has 5 Docker `medium` jobs of 4 minutes each. How many runs a month do you get?

</summary>

**Answer:** About **150**. A Docker `medium` job costs 10 credits a minute:

```
5 jobs × 4 min × 10 credits = 200 credits per run
30,000 credits ÷ 200        = 150 runs per month
```

To get more runs, use a cache, combine tiny jobs, turn on **Auto-cancel redundant workflows**, and try `small` (5 credits a minute) for light jobs such as lint.

</details>

---

## Advanced

<details>
<summary>

### Q10. Two merges to `main` happen one minute apart, and both deploy at the same time. How do you prevent it?

</summary>

**Answer:** Add a **serial group**. Jobs with the same group name run one at a time, across the whole organization. Newer pipelines get priority, and older waiting jobs are skipped.

```yaml
- deploy:
    requires: [build]
    serial-group: << pipeline.project.slug >>/deploy-production
```

**Auto-cancel redundant workflows** does not solve this, because it never cancels pipelines on the default branch.

</details>

<details>
<summary>

### Q11. Security says: no long-lived AWS keys in contexts. How do you deploy?

</summary>

**Answer:** Use **OIDC**. CircleCI gives the job a signed token that is valid for one hour, and AWS exchanges it for temporary credentials:

```yaml
- run: |
    aws sts assume-role-with-web-identity \
      --role-arn "$ROLE_ARN" \
      --role-session-name "circleci-$CIRCLE_BUILD_NUM" \
      --web-identity-token "$CIRCLE_OIDC_TOKEN_V3"
```

In AWS, add `https://oidc.circleci.com/org/<org-id>` as an identity provider. Then limit the role's **trust policy** to one project and branch with the `sub` claim. If it checks only the organization, every project in it can use the role.

</details>

<details>
<summary>

### Q12. A monorepo has many services, and every push builds all of them. How do you build only what changed?

</summary>

**Answer:** Use **dynamic config**. A small setup config checks which folders changed, then starts the real config with parameters:

```yaml
version: 2.1
setup: true
orbs:
  path-filtering: circleci/path-filtering@x.y.z   # pin a real version
workflows:
  choose:
    jobs:
      - path-filtering/filter:
          base-revision: main
          config-path: .circleci/continue.yml
          mapping: |
            services/api/.* run-api true
            services/web/.* run-web true
```

In `continue.yml`, each workflow runs only `when` its parameter is true. When shared code changes, set the parameters of all the services that use it.

Turn on **Enable dynamic config using setup workflows** in older projects. It is already on in projects created after December 1, 2023.

</details>

---

## Quick Revision

| Topic | Remember |
|---|---|
| Free plan | 30,000 credits a month, jobs up to 1 hour |
| Docker `medium` | 10 credits a minute |
| Cache | Cannot be overwritten, kept 15 days |
| Workspace | Same workflow only, kept 15 days |
| Artifacts | Kept 30 days |
| No output | Job stops after 10 minutes without output |
| Context | Must be attached to the job in the workflow |
| Serial group | One deploy at a time |
| Orbs | Pin the full version, like `1.2.3` |
