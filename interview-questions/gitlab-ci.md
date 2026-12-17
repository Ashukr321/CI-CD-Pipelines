**English** | [Hinglish](gitlab-ci.hinglish.md) | [हिंदी](gitlab-ci.hi.md)

# GitLab CI Interview Questions

Scenario-based questions with answers, from basic to advanced. Read the [GitLab CI guide](../gitlab-ci/README.md) first.

> Limits and prices are from the GitLab docs, checked in **December 2026**.

---

## Basic

<details>
<summary>

### Q1. The `build` job creates `dist/`, but the `deploy` job cannot find it. Why?

</summary>

**Answer:** Each job starts with a **fresh copy of the repo**, so generated files are lost. Save the folder as an **artifact**. Jobs in later stages download artifacts from earlier stages **automatically**.

```yaml
build:
  stage: build
  script:
    - npm ci
    - npm run build
  artifacts:
    paths: [dist/]
    expire_in: 3 days

deploy:
  stage: deploy
  script:
    - ls dist/   # already here
```

</details>

<details>
<summary>

### Q2. You want to keep the `coverage/` report, and also make `npm ci` faster. Artifacts or cache?

</summary>

**Answer:** `coverage/` is an **artifact**: a result you want to view or pass to another job. The `.npm/` folder is a **cache**: it only saves time, and the job must still work when it is empty.

Use `package-lock.json` as the cache key, so the cache changes only when the packages change.

</details>

<details>
<summary>

### Q3. `$SSH_PRIVATE_KEY` works on `main`, but is empty on a feature branch. Why?

</summary>

**Answer:** The variable is **protected**, so only pipelines on **protected branches and tags** can read it. For a production key this is correct, so do not remove the protection. Run the deploy job only on `main`, and create a separate variable for test environments.

</details>

<details>
<summary>

### Q4. Every push to a branch with an open merge request starts two pipelines. How do you fix it?

</summary>

**Answer:** One is a **branch pipeline** and the other is a **merge request pipeline**. Use `workflow:rules` to skip the branch pipeline when a merge request is open:

```yaml
workflow:
  rules:
    - if: $CI_PIPELINE_SOURCE == "merge_request_event"
    - if: $CI_COMMIT_BRANCH && $CI_OPEN_MERGE_REQUESTS
      when: never
    - if: $CI_COMMIT_BRANCH
```

</details>

---

## Intermediate

<details>
<summary>

### Q5. `lint` takes 1 minute and `test` takes 10, both in the same stage. `build` only needs `lint`, but it waits for both. What do you do?

</summary>

**Answer:** By default, a stage starts only when the **whole** previous stage has passed. `needs` lets a job start as soon as the jobs it lists are done:

```yaml
build:
  stage: build
  needs: [lint]
  script: npm run build
```

Two things change: `build` now downloads artifacts **only from the jobs in `needs`**, and it can run even if `test` fails later. Keep `deploy` waiting for `test`.

</details>

<details>
<summary>

### Q6. The cache works on `main`, but jobs on feature branches often start with an empty cache. Why?

</summary>

**Answer:** Check these three:
1. **Protected and unprotected branches do not share a cache** by default.
2. The **cache key** contains the branch name, so every branch has its own cache. Use `key: files: [package-lock.json]`.
3. Jobs run on **different runners**. Each runner keeps its own cache unless you set up distributed caching, for example on S3.

Keep the protected split. It stops a feature branch from putting bad files into the cache that `main` uses.

</details>

<details>
<summary>

### Q7. You added a manual deploy job, and now the pipeline stays "blocked". Why?

</summary>

**Answer:** `when: manual` **inside `rules`** has `allow_failure: false` by default, so the pipeline waits for the click. Outside `rules` the default is `true`, and the pipeline does not wait.

If the job is optional, set it yourself:

```yaml
deploy:
  stage: deploy
  script: ./deploy.sh
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
      when: manual
      allow_failure: true   # optional job, does not block
```

If later stages must wait for approval, the blocking behaviour is what you want.

</details>

<details>
<summary>

### Q8. `docker build` fails with `Cannot connect to the Docker daemon`. What do you check?

</summary>

**Answer:**
1. Does the job have the `docker:dind` **service**? The `docker` image only has the client.
2. Is `DOCKER_TLS_CERTDIR: "/certs"` set?
3. On your own runner, is **privileged mode** on? Docker-in-Docker needs it. GitLab's hosted Linux runners already have it.

Privileged mode weakens the isolation between the job and the host. If that is not acceptable, build with **rootless BuildKit** or **Buildah**, which do not need a Docker daemon.

</details>

<details>
<summary>

### Q9. A private project runs 20 pipelines a day. Each has 5 jobs of 4 minutes. Is the Free plan enough?

</summary>

**Answer:** **No.** 20 × 5 × 4 = **400 minutes a day**, and the Free plan gives 400 compute minutes a **month**. They would be gone on the first day. Parallel jobs do not help, because every job's minutes are counted. A medium Linux runner also counts **double**.

- Run jobs only when their files change, with `rules:changes`.
- Set `interruptible: true`, so a new push cancels the old pipeline.
- Use a cache.
- Use your own runner. Its jobs do not use compute minutes.

</details>

---

## Advanced

<details>
<summary>

### Q10. Two merge requests are merged one minute apart, and production ends up on the older version. Why, and how do you stop it?

</summary>

**Answer:** Both pipelines deployed at the same time, and the older one finished last. Put the deploy job in a **resource group**, so only one runs at a time:

```yaml
deploy:
  stage: deploy
  script: ./deploy.sh
  resource_group: production
```

That alone does not fix the order, because the default mode is `unordered`. Change the process mode to `oldest_first` through the API, so the newest version is deployed last. Also keep **Prevent outdated deployment jobs** on in the project's CI/CD settings.

</details>

<details>
<summary>

### Q11. Security says: no long-lived AWS keys in CI/CD variables. How do you deploy?

</summary>

**Answer:** Use **OIDC**. GitLab gives the job a signed, short-lived token, and AWS exchanges it for temporary credentials:

```yaml
deploy:
  id_tokens:
    AWS_TOKEN:
      aud: https://gitlab.com
  script:
    - >
      aws sts assume-role-with-web-identity
      --role-arn "$ROLE_ARN"
      --role-session-name "gitlab-$CI_PIPELINE_ID"
      --web-identity-token "$AWS_TOKEN"
```

The important part is the role's **trust policy**. Limit the `sub` claim to one project and branch, for example `project_path:mygroup/myproject:ref_type:branch:ref:main`. If it trusts the whole group, any project in it can deploy.

</details>

<details>
<summary>

### Q12. A monorepo has 8 services and one huge `.gitlab-ci.yml`. A small change runs everything. How would you redesign it?

</summary>

**Answer:** Use **parent-child pipelines**. Each service gets its own file, and the parent starts only the services that changed:

```yaml
api:
  trigger:
    include: services/api/.gitlab-ci.yml
    strategy: mirror
  rules:
    - changes: [services/api/**/*]
```

- `strategy: mirror` shows the child's result in the parent. Without it, the parent can pass while the child fails.
- Put shared jobs in one file and reuse them with `include` and `extends`.
- When shared code changes, run **all** the services that use it.

</details>

---

## Quick Revision

| Topic | Remember |
|---|---|
| Free plan | 400 compute minutes a month |
| Artifacts | Kept 30 days by default on GitLab.com, latest ones stay longer |
| Job timeout | 60 minutes by default |
| Protected variable | Only on protected branches and tags |
| `needs` | Starts early, and limits which artifacts are downloaded |
| `when: manual` in `rules` | Blocks the pipeline by default |
| `resource_group` | One deploy at a time |
| Child pipeline | `strategy: mirror` (`depend` is no longer recommended) |
