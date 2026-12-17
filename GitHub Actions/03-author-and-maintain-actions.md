# Domain 3: Author and maintain actions (25%)

This domain covers building your own actions: choosing between JavaScript, Docker container, and composite actions, troubleshooting them, the files and `action.yml` metadata that make up an action, workflow commands and exit codes, and distributing and releasing actions, including the GitHub Marketplace.

## Use available action types

### Q1. How do you choose the right action type for a problem?

**English**

There are three custom action types, plus the option of not writing an action at all.

| Type | `runs.using` | Runs on | Best for |
|---|---|---|---|
| JavaScript | `node20` / `node24` | Linux, Windows, macOS | Fast start, cross-platform logic, calling APIs with `@actions/*` toolkit |
| Docker container | `docker` | Linux runners only | Needs a specific OS, tools, or language runtime packaged together |
| Composite | `composite` | Any (depends on steps) | Bundling several `run` steps and other actions into one reusable step |
| Plain `run` step | n/a | Any | One-off shell commands used in one workflow |

JavaScript actions are the fastest because they run directly on the runner. Docker actions are slower because the image is built or pulled each run, but they give a fully controlled environment. Composite actions are the simplest way to remove duplicated steps. Use a reusable workflow (Domain 4) when you need to share whole jobs rather than steps.

**Steps / Example**

1. Need to run on Windows or macOS? Not Docker.
2. Need a pinned toolchain (for example a specific CLI version) and only Linux? Docker.
3. Need API calls or logic with good error handling? JavaScript.
4. Repeating the same 3-5 steps across workflows? Composite.

```yaml
# composite: reuse a sequence of steps
runs:
  using: composite
  steps:
    - uses: actions/setup-node@v4
      with:
        node-version: 22
    - run: npm ci
      shell: bash
```

**Hinglish**

Teen type ke action: JavaScript (`node20`/`node24`, sab OS par, sabse fast), Docker container (sirf Linux, apna environment), aur composite (kai steps ko ek step mein jodna). Chhota one-off kaam ho to simple `run` step kaafi hai.

**हिन्दी**

तीन प्रकार के action: JavaScript (`node20`/`node24`, सभी OS पर, सबसे तेज़), Docker container (केवल Linux, अपना environment), और composite (कई steps को एक step में जोड़ना)। छोटा one-off काम हो तो साधारण `run` step पर्याप्त है।

> **Exam tip:** "Must run on Windows and macOS runners" rules out Docker container actions. "Fastest execution" points to JavaScript.

---

### Q2. How do you troubleshoot JavaScript actions?

**English**

Common problems and fixes:

- **`Cannot find module '@actions/core'`**: dependencies are not in the repository. The runner does not run `npm install` for you. Either commit `node_modules` or, better, bundle everything into one file with `@vercel/ncc` or Rollup and point `runs.main` at `dist/index.js`.
- **Wrong entry path**: `runs.main` must be a path relative to the action root.
- **Unsupported Node version**: `using: node16` or `node12` no longer runs; use `node20` or `node24`.
- **Step passes when it should fail**: uncaught promise rejections or errors that are logged but not reported; wrap logic in `try/catch` and call `core.setFailed()`, which sets exit code 1.
- **Input empty**: name mismatch between `action.yml` and `core.getInput('name')`; use `{ required: true }` to fail fast.
- **Need more detail**: add `core.debug()` and set `ACTIONS_STEP_DEBUG=true`.
- Test locally by setting `INPUT_<NAME>` env vars and running `node dist/index.js`.

**Steps / Example**

```javascript
// src/index.js
const core = require('@actions/core');

async function run() {
  try {
    const name = core.getInput('who', { required: true });
    core.debug(`Input who=${name}`);
    core.setOutput('message', `Hello ${name}`);
  } catch (err) {
    core.setFailed(err.message); // marks the step failed (exit code 1)
  }
}
run();
```

```bash
npm i @actions/core && npm i -D @vercel/ncc
npx ncc build src/index.js -o dist     # creates dist/index.js with deps inlined
INPUT_WHO=Mona node dist/index.js      # quick local test
git add dist action.yml && git commit -m "build"
```

**Hinglish**

JS action ki common problems: `node_modules` commit nahi kiye (runner `npm install` nahi chalata) to ncc se `dist/index.js` bundle karo; `main` path galat; purana `node16`; error par `core.setFailed` na lagana. Debug ke liye `core.debug` aur `ACTIONS_STEP_DEBUG` use karo.

**हिन्दी**

JS action की आम समस्याएँ: `node_modules` commit नहीं किए (runner `npm install` नहीं चलाता), तो ncc से `dist/index.js` bundle करें; `main` path गलत; पुराना `node16`; error पर `core.setFailed` न लगाना। Debug के लिए `core.debug` और `ACTIONS_STEP_DEBUG` का उपयोग करें।

> **Exam tip:** The runner never installs an action's dependencies. Committing a bundled `dist/` (or `node_modules`) is required.

---

### Q3. How do you troubleshoot Docker container actions?

**English**

Common problems and fixes:

- **Runs only on Linux**: GitHub-hosted Windows/macOS runners and self-hosted runners without Docker cannot run them.
- **`permission denied` on the entrypoint**: the script is not executable. Run `chmod +x entrypoint.sh` and commit the mode (`git update-index --chmod=+x entrypoint.sh`). Windows line endings (CRLF) also break `#!/bin/sh`; use LF.
- **Files not found**: the workspace is mounted at `/github/workspace` and is the working directory. Do not set `WORKDIR` in the Dockerfile, and use paths relative to the workspace. Files outside it are not shared with later steps.
- **`USER` instruction**: the action should run as the default (root) user so it can access `GITHUB_WORKSPACE`.
- **Inputs not received**: inputs reach the container as `INPUT_<NAME>` env vars; to pass them as arguments, map them in `runs.args`.
- **Slow**: a `Dockerfile` is built every run; use a prebuilt image (`image: docker://ghcr.io/org/img:1.0`) to speed up.
- **Outputs**: write to `$GITHUB_OUTPUT` (the file is mounted into the container).

**Steps / Example**

```dockerfile
# Dockerfile
FROM alpine:3.20
COPY entrypoint.sh /entrypoint.sh
ENTRYPOINT ["/entrypoint.sh"]
```

```sh
#!/bin/sh -l
# entrypoint.sh (LF line endings, executable)
echo "Hello $1"
echo "time=$(date -u)" >> "$GITHUB_OUTPUT"
```

```yaml
# action.yml
name: Docker hello
description: Says hello from a container
inputs:
  who:
    description: Name
    default: World
outputs:
  time:
    description: Time of greeting
runs:
  using: docker
  image: Dockerfile
  args:
    - ${{ inputs.who }}
```

**Hinglish**

Docker action sirf Linux runner par chalta hai. `entrypoint.sh` executable aur LF line endings wala hona chahiye. Workspace `/github/workspace` par mount hota hai, Dockerfile mein `WORKDIR` aur `USER` mat lagao. Inputs `INPUT_<NAME>` env ya `args` se milte hain. Speed ke liye prebuilt image use karo.

**हिन्दी**

Docker action केवल Linux runner पर चलता है। `entrypoint.sh` executable और LF line endings वाला होना चाहिए। Workspace `/github/workspace` पर mount होता है; Dockerfile में `WORKDIR` और `USER` न लगाएँ। Inputs `INPUT_<NAME>` env या `args` से मिलते हैं। गति के लिए prebuilt image का उपयोग करें।

> **Exam tip:** Docker container actions run only on Linux runners. `runs.entrypoint` in `action.yml` overrides the Dockerfile `ENTRYPOINT`; `runs.args` overrides `CMD`.

---

## Describe the components of an action

### Q4. What are the files and directory structure of an action?

**English**

Every action needs a metadata file named `action.yml` or `action.yaml`. If the action is the whole repository, the file is at the root and users reference `owner/repo@ref`. If a repository holds several actions, each sits in its own folder (`owner/repo/folder@ref`); local actions in the same repo are referenced with `./path`. Beyond the metadata, each type needs its own files: JavaScript needs the entry script (usually bundled `dist/index.js`) and `package.json`; Docker needs a `Dockerfile` (or an image reference) and usually an `entrypoint.sh`; composite needs only `action.yml` plus any scripts it calls. A `README.md` and `LICENSE` are expected for shared actions.

**Steps / Example**

```text
# JavaScript action repo
hello-js-action/
  action.yml
  package.json
  src/index.js
  dist/index.js        # bundled, committed
  README.md
  LICENSE

# Docker container action repo
hello-docker-action/
  action.yml
  Dockerfile
  entrypoint.sh        # chmod +x
  README.md

# Composite action inside an app repo
app/
  .github/actions/setup/action.yml
  .github/actions/setup/scripts/prepare.sh
  .github/workflows/ci.yml   # uses: ./.github/actions/setup
```

Composite scripts are located with `${{ github.action_path }}`:

```yaml
runs:
  using: composite
  steps:
    - run: ${{ github.action_path }}/scripts/prepare.sh
      shell: bash
```

**Hinglish**

Har action ko `action.yml` (ya `action.yaml`) chahiye. Poora repo ek action ho to file root par; ek repo mein kai actions ho to har ek alag folder mein. JS ko `dist/index.js`, Docker ko `Dockerfile` aur `entrypoint.sh`, composite ko sirf `action.yml` aur scripts chahiye. Script path ke liye `github.action_path` use karo.

**हिन्दी**

हर action को `action.yml` (या `action.yaml`) चाहिए। पूरा repository एक action हो तो file root पर; एक repository में कई actions हों तो हर एक अलग folder में। JS को `dist/index.js`, Docker को `Dockerfile` और `entrypoint.sh`, composite को केवल `action.yml` और scripts चाहिए। Script path के लिए `github.action_path` का उपयोग करें।

> **Exam tip:** The metadata file name is fixed: `action.yml` or `action.yaml`. Any other name (for example `actions.yml`) is not recognized.

---

### Q5. What are the metadata and syntax of `action.yml`?

**English**

Required keys: `name`, `description`, and `runs`. Optional: `author`, `inputs`, `outputs`, and `branding` (icon and color for the Marketplace). Each input has `description`, and optionally `required`, `default`, and `deprecationMessage`. Outputs have `description`; for composite actions each output also needs `value` mapping to a step output. The `runs` block depends on the type:

| Type | `runs` keys |
|---|---|
| JavaScript | `using: node20` or `node24`, `main`, optional `pre`, `post`, `pre-if`, `post-if` |
| Docker | `using: docker`, `image` (`Dockerfile` or `docker://...`), optional `env`, `args`, `entrypoint`, `pre-entrypoint`, `post-entrypoint` |
| Composite | `using: composite`, `steps` (each `run` step needs `shell`; steps can `uses` other actions) |

**Steps / Example**

```yaml
name: Setup and test
description: Installs Node, dependencies, and runs tests
author: octo-org
branding:
  icon: check-circle
  color: green
inputs:
  node-version:
    description: Node.js version
    required: false
    default: "22"
  working-directory:
    description: Folder with package.json
    default: "."
outputs:
  test-result:
    description: pass or fail
    value: ${{ steps.test.outputs.result }}
runs:
  using: composite
  steps:
    - uses: actions/setup-node@v4
      with:
        node-version: ${{ inputs.node-version }}
    - run: npm ci
      shell: bash
      working-directory: ${{ inputs.working-directory }}
    - id: test
      run: |
        if npm test; then echo "result=pass" >> "$GITHUB_OUTPUT"; else echo "result=fail" >> "$GITHUB_OUTPUT"; exit 1; fi
      shell: bash
      working-directory: ${{ inputs.working-directory }}
```

JavaScript `runs` with cleanup:

```yaml
runs:
  using: node20
  pre: dist/setup.js
  main: dist/index.js
  post: dist/cleanup.js
  post-if: always()
```

**Hinglish**

`action.yml` mein `name`, `description`, `runs` zaroori hain. `inputs` (description, required, default), `outputs` (composite mein `value` bhi), aur Marketplace ke liye `branding` optional hain. `runs` type ke hisaab se: JS mein `main`, Docker mein `image`, composite mein `steps` jahan har `run` ko `shell` chahiye.

**हिन्दी**

`action.yml` में `name`, `description`, `runs` आवश्यक हैं। `inputs` (description, required, default), `outputs` (composite में `value` भी), और Marketplace के लिए `branding` वैकल्पिक हैं। `runs` type के अनुसार: JS में `main`, Docker में `image`, composite में `steps` जहाँ हर `run` को `shell` चाहिए।

> **Exam tip:** In a composite action, every `run` step must declare `shell`. `required: true` on an input is not enforced by the runner; the action code must validate it (for example `core.getInput(name, { required: true })`).

---

### Q6. How do actions communicate with the runner using workflow commands and exit codes?

**English**

Actions talk to the runner in two ways. **Workflow commands** are special lines printed to stdout in the form `::command param=value::message`. **Environment files** are files whose paths are in env vars; appending to them sets outputs, env vars, PATH entries, summaries, and saved state. The old `::set-output`, `::save-state`, `::set-env`, and `::add-path` commands are deprecated or disabled; use the files. The **exit code** decides the step result: `0` is success, any non-zero is failure (and fails the job unless `continue-on-error: true`). In JavaScript, `core.setFailed()` logs an error and sets `process.exitCode = 1`.

| Purpose | Command / file | Toolkit (`@actions/core`) |
|---|---|---|
| Debug message | `::debug::msg` | `core.debug()` |
| Notice / warning / error annotation | `::notice file=a.js,line=3::msg`, `::warning ...`, `::error ...` | `core.notice()`, `core.warning()`, `core.error()` |
| Collapsible log group | `::group::title` ... `::endgroup::` | `core.startGroup()`, `core.endGroup()` |
| Mask a value | `::add-mask::value` | `core.setSecret()` |
| Pause command processing | `::stop-commands::TOKEN` ... `::TOKEN::` | n/a |
| Step output | `name=value` >> `$GITHUB_OUTPUT` | `core.setOutput()` |
| Env var for later steps | `NAME=value` >> `$GITHUB_ENV` | `core.exportVariable()` |
| Add to PATH | `dir` >> `$GITHUB_PATH` | `core.addPath()` |
| Job summary (Markdown) | text >> `$GITHUB_STEP_SUMMARY` | `core.summary` |
| State for `pre`/`post` | `name=value` >> `$GITHUB_STATE` | `core.saveState()`, `core.getState()` |

**Steps / Example**

```bash
#!/usr/bin/env bash
echo "::group::Checking files"
ls -la
echo "::endgroup::"

TOKEN=$(openssl rand -hex 8)
echo "::add-mask::$TOKEN"
echo "Token is $TOKEN"                      # shown as ***

if [ ! -f package.json ]; then
  echo "::error file=package.json,title=Missing file::package.json not found"
  exit 1                                     # non-zero = step fails
fi
echo "::warning file=src/app.js,line=10,col=5::Deprecated API used"
echo "status=ok" >> "$GITHUB_OUTPUT"
echo "$HOME/.local/bin" >> "$GITHUB_PATH"
echo "## Checks passed" >> "$GITHUB_STEP_SUMMARY"

# Multiline output uses a delimiter
{
  echo "notes<<EOF"
  cat CHANGELOG.md
  echo "EOF"
} >> "$GITHUB_OUTPUT"
```

**Hinglish**

Action runner se do tarah baat karta hai: stdout par `::error::`, `::warning::`, `::group::`, `::add-mask::` jaise workflow commands, aur `$GITHUB_OUTPUT`, `$GITHUB_ENV`, `$GITHUB_PATH`, `$GITHUB_STEP_SUMMARY`, `$GITHUB_STATE` files mein likhna. Exit code `0` = success, non-zero = failure. JS mein `core.setFailed` exit code 1 set karta hai.

**हिन्दी**

Action runner से दो तरह बात करता है: stdout पर `::error::`, `::warning::`, `::group::`, `::add-mask::` जैसे workflow commands, और `$GITHUB_OUTPUT`, `$GITHUB_ENV`, `$GITHUB_PATH`, `$GITHUB_STEP_SUMMARY`, `$GITHUB_STATE` files में लिखना। Exit code `0` = success, non-zero = failure। JS में `core.setFailed` exit code 1 set करता है।

> **Exam tip:** `::error::` only creates an annotation; it does not fail the step. The step fails only on a non-zero exit code.

---

## Distribute an action

### Q7. How do you choose a distribution model for an action?

**English**

| Model | Where the action lives | Who can use it |
|---|---|---|
| Same repository (local) | Any folder, for example `.github/actions/x` | Workflows in that repository only (`uses: ./.github/actions/x`) |
| Public repository | Its own public repo | Anyone on GitHub |
| Private repository | Private repo with **Access** setting enabled | Repos owned by the same user or organization (as allowed by the setting) |
| Internal repository | Internal repo in an enterprise | Repos in any organization of the enterprise (as allowed by the setting) |
| GitHub Marketplace | Public repo, published via a release | Anyone, and discoverable by search |

For private and internal repositories, go to the action repo's **Settings > Actions > General > Access** and choose who can use it. Local actions are good for actions tied to one project. Public repos plus Marketplace are for open source. Internal repositories are the standard way to share actions across an enterprise without making them public.

**Steps / Example**

1. Decide the audience: one repo, one org, the enterprise, or everyone.
2. Pick the matching repository visibility.
3. For private/internal: **Settings > Actions > General > Access** > "Accessible from repositories in the 'ORG' organization" (or enterprise).
4. Reference it:

```yaml
steps:
  - uses: ./.github/actions/setup                 # local
  - uses: octo-org/private-lint-action@v1         # private/internal, access enabled
  - uses: octo-org/public-greet@v2                # public or Marketplace
```

**Hinglish**

Audience ke hisaab se choose karo: ek repo ke liye local action, sab ke liye public repo/Marketplace, org ke liye private repo jisme Access setting on ho, aur poori enterprise ke liye internal repo. Private/internal mein Settings > Actions > General > Access set karna padta hai.

**हिन्दी**

Audience के अनुसार चुनें: एक repository के लिए local action, सभी के लिए public repository/Marketplace, organization के लिए private repository जिसमें Access setting चालू हो, और पूरी enterprise के लिए internal repository। Private/internal में Settings > Actions > General > Access set करना पड़ता है।

> **Exam tip:** Marketplace publishing requires a public repository. Private and internal actions are shared through the repository's Actions **Access** setting, not the Marketplace.

---

### Q8. What are best practices for distributing custom actions?

**English**

- Keep one action per repository (required for Marketplace) with `action.yml` at the root.
- Write a README with a description, every input and output, defaults, required permissions and secrets, and a usage example.
- Use semantic version tags and GitHub releases with release notes; maintain a moving major tag.
- Commit the built output (`dist/`) for JavaScript actions, and keep the source next to it; check in CI that `dist/` matches the source.
- Never hardcode secrets; take tokens as inputs (default `${{ github.token }}`) and mask sensitive values with `core.setSecret`.
- Validate inputs and fail with clear error messages and correct exit codes.
- Test the action with a workflow in its own repository (`uses: ./`) across the OSes you support.
- Add a `LICENSE`, `SECURITY.md`, and `CODEOWNERS`; enable Dependabot.
- Prefer prebuilt images for Docker actions to reduce run time.

**Steps / Example**

```yaml
# .github/workflows/test-action.yml inside the action's repo
name: Test action
on: [push, pull_request]
jobs:
  test:
    strategy:
      matrix:
        os: [ubuntu-latest, windows-latest, macos-latest]
    runs-on: ${{ matrix.os }}
    steps:
      - uses: actions/checkout@v4
      - id: me
        uses: ./                       # the action in this repo
        with:
          who: CI
      - run: echo "${{ steps.me.outputs.message }}"
```

**Hinglish**

Best practices: ek repo mein ek action, achha README (inputs, outputs, permissions, example), semver tags aur releases, JS ke liye `dist/` commit, secrets hardcode mat karo, inputs validate karo, apne repo mein `uses: ./` se test karo, LICENSE aur SECURITY.md rakho.

**हिन्दी**

Best practices: एक repository में एक action, अच्छा README (inputs, outputs, permissions, example), semver tags और releases, JS के लिए `dist/` commit, secrets hardcode न करें, inputs validate करें, अपनी repository में `uses: ./` से test करें, LICENSE और SECURITY.md रखें।

> **Exam tip:** If the action repo is also meant for the Marketplace, keep the test workflow in a separate repository, because a Marketplace action's repository must not contain workflow files.

---

### Q9. What release strategy should you use for an action?

**English**

Use semantic versioning: `vMAJOR.MINOR.PATCH`. Create an immutable tag and a GitHub release for every version (`v1.4.2`). Also maintain a **moving major tag** (`v1`) that you move to the latest compatible release, so users on `@v1` get fixes automatically. Breaking changes go in a new major (`v2`) and never move `v1` onto them. Release from a release branch or `main` after CI passes, write release notes, and optionally turn on immutable releases so published release tags and assets cannot be changed. Tell users who want maximum security to pin the full SHA of a specific release.

**Steps / Example**

```bash
# Release v1.4.2
git checkout main && git pull
git tag -a v1.4.2 -m "v1.4.2: fix input parsing"
git push origin v1.4.2
gh release create v1.4.2 --title "v1.4.2" --generate-notes

# Move the major tag to the same commit
git tag -fa v1 -m "Update v1 to v1.4.2"
git push origin v1 --force

# Breaking change later
git tag -a v2.0.0 -m "v2.0.0" && git push origin v2.0.0
git tag -a v2 -m "v2" && git push origin v2
```

Automating the major tag after a release:

```yaml
name: Move major tag
on:
  release:
    types: [published]
permissions:
  contents: write
jobs:
  tag:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: |
          MAJOR="${GITHUB_REF_NAME%%.*}"      # v1.4.2 -> v1
          git tag -f "$MAJOR" "$GITHUB_REF_NAME"
          git push origin "$MAJOR" --force
```

**Hinglish**

Semver use karo (`v1.4.2`), har version ka tag aur release banao. Ek moving major tag (`v1`) rakho jise naye compatible release par force-push se move karo. Breaking change par `v2` banao, `v1` ko kabhi breaking code par mat le jao.

**हिन्दी**

Semver का उपयोग करें (`v1.4.2`), हर version का tag और release बनाएँ। एक moving major tag (`v1`) रखें जिसे नए compatible release पर force-push से move करें। Breaking change पर `v2` बनाएँ; `v1` को कभी breaking code पर न ले जाएँ।

> **Exam tip:** Users pinned to `@v1` follow the moved tag; users pinned to `@v1.4.2` or a SHA do not. Moving a major tag requires a force push of the tag.

---

### Q10. How do you publish an action to the GitHub Marketplace?

**English**

Requirements: the repository is public, contains a single action with `action.yml` (or `action.yaml`) at the root, contains no workflow files, and the action `name` is unique (not the name of an existing Marketplace action, an existing GitHub user or organization unless you own it, or a Marketplace category). You must accept the GitHub Marketplace Developer Agreement and have two-factor authentication enabled. Publishing happens through a release: when you draft a release, GitHub detects `action.yml` and shows **Publish this Action to the GitHub Marketplace**; tick it, choose primary and secondary categories, and publish. Actions are listed immediately without review. Each later release can be published as a new version; you can unpublish from the Marketplace listing.

**Steps / Example**

1. Make the repository public; put `action.yml` with `name`, `description`, and `branding` at the root.
2. Remove `.github/workflows/` from that repository.
3. **Releases > Draft a new release**.
4. Tick **Publish this Action to the GitHub Marketplace**; accept the agreement if asked; fix any metadata errors shown.
5. Choose a tag (`v1.0.0`), primary category, title, and notes; **Publish release**.
6. Move the `v1` tag to the same commit.

```yaml
name: Friendly Greeter
description: Prints a friendly greeting and returns it as an output
author: your-handle
branding:
  icon: smile
  color: blue
inputs:
  who:
    description: Name to greet
    default: World
outputs:
  message:
    description: The greeting
runs:
  using: node20
  main: dist/index.js
```

**Hinglish**

Marketplace ke liye: public repo, root par ek hi `action.yml`, koi workflow file nahi, unique name, Developer Agreement accept aur 2FA on. Release draft karte waqt "Publish this Action to the GitHub Marketplace" tick karo, category choose karo aur publish karo. Koi review nahi hota, turant list ho jata hai.

**हिन्दी**

Marketplace के लिए: public repository, root पर एक ही `action.yml`, कोई workflow file नहीं, unique name, Developer Agreement स्वीकार और 2FA चालू। Release draft करते समय "Publish this Action to the GitHub Marketplace" चुनें, category चुनें और publish करें। कोई review नहीं होता; action तुरंत list हो जाता है।

> **Exam tip:** Publishing is done from a release, not from a settings page. `branding` is optional but controls the Marketplace icon and color.

---

## Practice Tasks

All tasks work on a free personal account with public repositories. Task 6 needs an organization to share a private action (a free organization is enough); on a personal account you can share a private action with your own other repositories.

### Task 1: Build a JavaScript action with ncc

**Goal:** Create a JavaScript action with an input, an output, an annotation, and correct failure handling.

**Solution — Steps**

1. Create a public repo `hello-js-action`:

```bash
mkdir hello-js-action && cd hello-js-action && git init -b main
npm init -y
npm i @actions/core
npm i -D @vercel/ncc
mkdir src
```

2. `action.yml`:

```yaml
name: Hello JS Task
description: Greets someone and outputs the greeting
inputs:
  who:
    description: Name to greet
    required: true
outputs:
  message:
    description: The greeting
runs:
  using: node20
  main: dist/index.js
```

3. `src/index.js`:

```javascript
const core = require('@actions/core');
try {
  const who = core.getInput('who', { required: true });
  if (who.toLowerCase() === 'fail') throw new Error('Asked to fail');
  const message = `Hello ${who}`;
  core.notice(message);
  core.setOutput('message', message);
  core.summary.addHeading('Greeting').addRaw(message).write();
} catch (err) {
  core.setFailed(err.message);
}
```

4. Build and add a test workflow `.github/workflows/test.yml`:

```bash
npx ncc build src/index.js -o dist
```

```yaml
name: Test
on: [push, workflow_dispatch]
jobs:
  test:
    strategy:
      matrix:
        os: [ubuntu-latest, windows-latest]
    runs-on: ${{ matrix.os }}
    steps:
      - uses: actions/checkout@v4
      - id: hi
        uses: ./
        with:
          who: Mona
      - run: echo "${{ steps.hi.outputs.message }}"
      - uses: ./
        continue-on-error: true
        with:
          who: fail
```

5. `printf 'node_modules/\n' > .gitignore`, commit everything including `dist/`, and push.

**Verify:** Both OS jobs print `Hello Mona`, show a notice annotation and a summary, and the `who: fail` step shows as failed while the job stays green due to `continue-on-error`.

**Hinglish:** `@actions/core` ke saath JS action banao, ncc se `dist/index.js` bundle karo aur commit karo. `uses: ./` se Linux aur Windows par test karo; `fail` input par `setFailed` step ko fail karta hai.

**हिन्दी:** `@actions/core` के साथ JS action बनाएँ, ncc से `dist/index.js` bundle करके commit करें। `uses: ./` से Linux और Windows पर test करें; `fail` input पर `setFailed` step को fail करता है।

---

### Task 2: Build a Docker container action

**Goal:** Create a Docker action that takes an input as an argument and sets an output.

**Solution — Steps**

1. In a public repo, add `Dockerfile`:

```dockerfile
FROM alpine:3.20
COPY entrypoint.sh /entrypoint.sh
ENTRYPOINT ["/entrypoint.sh"]
```

2. `entrypoint.sh` (LF endings):

```sh
#!/bin/sh -l
echo "::group::Container info"
cat /etc/os-release
echo "::endgroup::"
echo "Hello $1 from $(pwd)"
echo "time=$(date -u +%FT%TZ)" >> "$GITHUB_OUTPUT"
```

3. `action.yml`:

```yaml
name: Hello Docker Task
description: Greets from a container
inputs:
  who:
    description: Name
    default: World
outputs:
  time:
    description: Greeting time
runs:
  using: docker
  image: Dockerfile
  args:
    - ${{ inputs.who }}
```

4. Make the script executable in Git and add `.github/workflows/test.yml`:

```bash
git add . && git update-index --chmod=+x entrypoint.sh
```

```yaml
name: Test
on: [push, workflow_dispatch]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - id: d
        uses: ./
        with:
          who: Docker
      - run: echo "Greeted at ${{ steps.d.outputs.time }}"
```

5. Commit and push.

**Verify:** The log shows an image build step, a collapsible "Container info" group, `Hello Docker from /github/workspace`, and the time output. (Change `runs-on` to `windows-latest` to see it fail: Docker actions are Linux only.)

**Hinglish:** Dockerfile, executable `entrypoint.sh` aur `action.yml` (`using: docker`, `args`) banao. Ubuntu runner par test karo; working dir `/github/workspace` dikhegi. Windows par ye fail hoga.

**हिन्दी:** Dockerfile, executable `entrypoint.sh` और `action.yml` (`using: docker`, `args`) बनाएँ। Ubuntu runner पर test करें; working dir `/github/workspace` दिखेगी। Windows पर यह fail होगा।

---

### Task 3: Build a composite action with an output

**Goal:** Package setup and test steps into a local composite action and read its output.

**Solution — Steps**

1. In a Node repo, create `.github/actions/node-test/action.yml`:

```yaml
name: Node test
description: Sets up Node, installs, and tests
inputs:
  node-version:
    description: Node version
    default: "22"
outputs:
  result:
    description: pass or fail
    value: ${{ steps.t.outputs.result }}
runs:
  using: composite
  steps:
    - uses: actions/setup-node@v4
      with:
        node-version: ${{ inputs.node-version }}
    - run: npm ci || npm install
      shell: bash
    - id: t
      shell: bash
      run: |
        if npm test; then echo "result=pass" >> "$GITHUB_OUTPUT"; else echo "result=fail" >> "$GITHUB_OUTPUT"; exit 1; fi
```

2. `.github/workflows/ci.yml`:

```yaml
name: CI
on: [push, workflow_dispatch]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - id: nt
        uses: ./.github/actions/node-test
        with:
          node-version: "20"
      - run: echo "Tests: ${{ steps.nt.outputs.result }}"
```

3. Make sure `package.json` has a `test` script (`npm pkg set scripts.test="node -e 0"`), commit, push.

**Verify:** The log shows the composite's inner steps under one step, and the last step prints `Tests: pass`. Removing `shell: bash` from a step makes the workflow fail validation.

**Hinglish:** Composite action mein setup-node, install aur test steps daalo; har `run` mein `shell` zaroori hai. Output ko `value: ${{ steps.t.outputs.result }}` se map karo aur workflow mein padho.

**हिन्दी:** Composite action में setup-node, install और test steps डालें; हर `run` में `shell` आवश्यक है। Output को `value: ${{ steps.t.outputs.result }}` से map करें और workflow में पढ़ें।

---

### Task 4: Release with semver and a moving major tag

**Goal:** Release `v1.0.0`, `v1.0.1`, keep `v1` pointing at the latest, and consume it.

**Solution — Steps**

1. In the Task 1 repo:

```bash
git tag -a v1.0.0 -m "v1.0.0" && git push origin v1.0.0
gh release create v1.0.0 --generate-notes
git tag -a v1 -m "v1" && git push origin v1

# make a fix, rebuild dist, commit, push, then:
git tag -a v1.0.1 -m "v1.0.1" && git push origin v1.0.1
gh release create v1.0.1 --generate-notes
git tag -fa v1 -m "v1 -> v1.0.1" && git push origin v1 --force
```

2. In another public repo, `.github/workflows/use.yml`:

```yaml
name: Use action
on: workflow_dispatch
jobs:
  use:
    runs-on: ubuntu-latest
    steps:
      - uses: YOUR-USER/hello-js-action@v1
        with:
          who: Major tag
      - uses: YOUR-USER/hello-js-action@v1.0.0
        with:
          who: Exact tag
```

**Verify:** `git ls-remote --tags origin` shows `v1` and `v1.0.1` at the same commit. The `@v1` step runs the fixed code; the `@v1.0.0` step runs the old code.

**Hinglish:** Har release par semver tag aur GitHub release banao, phir `v1` tag ko force-push karke naye release par le jao. `@v1` wale users ko fix mil jaata hai, `@v1.0.0` wale ko nahi.

**हिन्दी:** हर release पर semver tag और GitHub release बनाएँ, फिर `v1` tag को force-push करके नए release पर ले जाएँ। `@v1` वाले users को fix मिल जाता है, `@v1.0.0` वालों को नहीं।

---

### Task 5: Publish to the GitHub Marketplace

**Goal:** List your JavaScript action on the Marketplace.

**Solution — Steps**

1. Copy the Task 1 action into a new public repo whose `name:` in `action.yml` is unique (for example "Hello JS Task YOURHANDLE").
2. Add `branding` to `action.yml`:

```yaml
branding:
  icon: smile
  color: purple
```

3. Do not include `.github/workflows/` (keep tests in the Task 1 repo). Enable 2FA on your account.
4. **Releases > Draft a new release**, tick **Publish this Action to the GitHub Marketplace**, accept the agreement, pick a primary category, tag `v1.0.0`, publish.

**Verify:** The release page shows a Marketplace badge/link, and searching the name on `github.com/marketplace?type=actions` finds it. You can later unpublish from the listing.

**Hinglish:** Public repo, unique naam, root par `action.yml`, branding, koi workflow file nahi, 2FA on. Release draft karte waqt Marketplace option tick karke publish karo.

**हिन्दी:** Public repository, unique नाम, root पर `action.yml`, branding, कोई workflow file नहीं, 2FA चालू। Release draft करते समय Marketplace option चुनकर publish करें।

---

### Task 6: Share a private action (organization recommended)

**Goal:** Use an action stored in a private repository from another repository of the same owner.

**Solution — Steps**

1. Create a private repo `org/private-greet` containing the composite action:

```yaml
name: Private greet
description: Greets privately
inputs:
  who:
    description: Name
    default: team
runs:
  using: composite
  steps:
    - run: echo "Hi ${{ inputs.who }} from a private action"
      shell: bash
```

2. Tag it: `git tag v1 && git push origin v1`.
3. In `private-greet`: **Settings > Actions > General > Access** > choose "Accessible from repositories in the 'ORG' organization" (or "owned by the user" on a personal account).
4. In another repo of the same owner:

```yaml
name: Use private action
on: workflow_dispatch
jobs:
  greet:
    runs-on: ubuntu-latest
    steps:
      - uses: ORG/private-greet@v1
        with:
          who: Platform team
```

**Verify:** The run succeeds. Set Access back to "Not accessible" and re-run: it fails with a "repository not found" style error when downloading the action.

**Hinglish:** Private repo mein action rakho, tag karo, aur Settings > Actions > General > Access mein org/user ke repos ko access do. Doosre repo se `uses: ORG/private-greet@v1` se use karo.

**हिन्दी:** Private repository में action रखें, tag करें, और Settings > Actions > General > Access में organization/user की repositories को access दें। दूसरी repository से `uses: ORG/private-greet@v1` से उपयोग करें।

---
