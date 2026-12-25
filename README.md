# kyrylo-org/ci

Import lint, build and test as independent GitHub Actions jobs. This library is public so public repositories can call it. Each job checks out the caller, installs dependencies and runs commands with read-only contents access. No secrets are required.

## Consumer workflow

Copy the jobs you need into `.github/workflows/ci.yml`. Replace each `<SHA>` with the full 40-character commit SHA for the release and keep the matching `# v1.0.0` comment. Use the same convention for actions. Enable Renovate with `config:recommended` and `helpers:pinGitHubActionDigests` to maintain the pins.

```yaml
name: CI
on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  lint:
    uses: kyrylo-org/ci/.github/workflows/lint.yml@<SHA> # v1.0.0
    with:
      typecheck-command: bun run typecheck

  build:
    uses: kyrylo-org/ci/.github/workflows/build.yml@<SHA> # v1.0.0
    with:
      artifact-path: dist

  test:
    uses: kyrylo-org/ci/.github/workflows/test.yml@<SHA> # v1.0.0
    with:
      matrix: '{"bun-version":["1.3.14","1.4.4"]}'

  ci-gate:
    name: CI gate
    if: always()
    needs: [lint, build, test]
    runs-on: ubuntu-latest
    steps:
      - name: Require every job to succeed
        env:
          RESULTS: ${{ toJSON(needs) }}
        run: jq -e 'all(.[]; .result == "success")' <<< "$RESULTS"
```

List every required job in `needs`. After the first PR run, require only **CI gate** in the branch ruleset. Its stable name survives matrix and job changes. The gate runs even after a failure and rejects failed, cancelled or skipped dependencies. Avoid workflow path filters that could prevent the gate from reporting.

## Inputs shared by lint, build and test

All inputs are optional. Each workflow accepts the seven inputs below plus its own table. Empty command strings skip individual steps. Commands run as trusted Bash code via `bash -c "$CMD"`. Keep untrusted event data out of commands.

| Input | Type | Default | Behavior |
|---|---|---|---|
| `package-manager` | string | `bun` | Runs `bun install --frozen-lockfile`, `npm ci` or `pnpm install --frozen-lockfile`. For pnpm, set `packageManager` in package.json. |
| `bun-version` | string | empty | Uses package.json's `packageManager` or `engines.bun` unless specified. |
| `node-version` | string | empty | Uses `lts/*` for npm and pnpm. Bun skips Node setup unless specified. |
| `working-directory` | string | `.` | Directory containing package.json and lockfile, relative to checkout. |
| `runs-on` | string | `ubuntu-latest` | Runner label with Bash available. |
| `timeout-minutes` | number | `15` | Time limit per job. |
| `cache` | boolean | `true` | Cache `~/.bun/install/cache` by OS and bun.lock hash, or use setup-node's npm/pnpm package cache. |

Command defaults use Bun regardless of package manager. For npm, set `package-manager: npm` and use `lint-command: npm run lint`, `build-command: npm run build` and `test-command: npm test` in their respective jobs. Substitute pnpm for npm when using pnpm.

### lint.yml

| Input | Type | Default | Purpose |
|---|---|---|---|
| `lint-command` | string | `bun run lint` | Run the linter. |
| `format-command` | string | empty | Check formatting. |
| `typecheck-command` | string | empty | Check types. |
| `audit-command` | string | empty | Audit dependencies. |

### build.yml

| Input | Type | Default | Purpose |
|---|---|---|---|
| `build-command` | string | `bun run build` | Build the application. |
| `verify-command` | string | empty | Verify output before upload. |
| `artifact-path` | string | empty | Upload files relative to the checkout root. Empty skips upload. Missing files fail the job. |
| `artifact-name` | string | `build` | Name of the uploaded artifact. |

### test.yml

| Input | Type | Default | Purpose |
|---|---|---|---|
| `test-command` | string | `bun run test` | Run once per matrix entry. |
| `matrix` | string | `{"run":["default"]}` | JSON matrix. Keys `os`, `node-version` and `bun-version` override the corresponding runner and version inputs. Defaults to one run. |

## Maintenance and releases

Keep setup steps aligned across workflows. A relative action path resolves in the caller checkout, and actionlint 1.7.12 rejects the self-repository action syntax. Self-test calls all three workflows locally for each manager. Regenerate the Bun fixture lockfile with the oldest matrix version.

After self-test passes on main, tag the tested commit with an immutable semantic version such as `v1.0.0` and publish the tag. Create or move the matching major tag (`v1`) to that same commit and publish the updated major tag. Record the full commit SHA in release notes for consumers. For breaking changes, start a new major tag.
