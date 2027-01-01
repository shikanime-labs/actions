# Composite actions

Every directory in this repo is one composite action (`action.yaml`) invoked
directly from caller workflows — nothing here listens for PR comments; the
calling workflow decides when an action runs and passes its inputs.

## General

| Action | Purpose | Notable inputs |
| ------ | ------- | -------------- |
| `checkout` | Checks out a commit, or a pull request with defaults that fit its `method` | inputs: `pull-request-url`, commit-signing fields (`sign-commits`, `gpg-private-key`, `gpg-passphrase`, `email`, `fullname`, `username`); outputs: `base-ref`, `head-ref`, `parent-pull-request-url`, `method` |
| `direnv` | Allows `.envrc` and exports its environment to the job | `cache-key`, `path` |
| `release` | Creates or updates a GitHub release and uploads artifacts | `ref`, `repo` |

`release` is draft-first for newly created releases: when the release does
not exist yet, it creates it as a draft, uploads assets, then publishes
(`gh release edit --draft=false`). When the release already exists, draft
creation is skipped and assets are uploaded to the existing release with
`--clobber`; if that release is published, GitHub's immutability can make
the upload fail. GitHub treats published releases as immutable — an asset
upload after a published create 422s — so draft-first keeps a new release
invisible until every asset landed.

A new release gets its notes from GitHub: the titles of the pull requests merged
since the tag before it. An existing release keeps the notes it has.

`checkout` is the only action that configures commit signing: `sign-commits`
plus `gpg-private-key`/`gpg-passphrase` import a GPG key (via
`crazy-max/ghaction-import-gpg`) so commits it produces are signed.

## Nix helpers

| Action | Purpose |
| ------ | ------- |
| `nix/setup` | Installs Nix (`cachix/install-nix-action`), configures Cachix, optionally sets up QEMU. `extra-platforms` accepts `amd64`/`arm64` and configures QEMU plus Nix `extra-platforms`; `extra-config` passes raw Nix config (e.g. `extra-system-features = kvm`). On Linux runners, `purge-level` sets the runner purge depth and defaults to `none`. The values `holster`, `carve`, `cleave` and `rampage` run `wimpysworld/nothing-but-nix` before the Nix install. `compression` defaults to `none` and sets the Btrfs compression for `/nix` on that step. Cachix pushes run in store-scan mode (`useDaemon: false`): the daemon's post-stop upload races job teardown and silently drops multi-GB paths, so the step scans the store and waits for the uploads before it ends. A failed upload does not fail the job. |
| `nix/setup-checks-jobs` | Builds a `{ system, runner }` matrix for checks from a `systems` map. Fails the job when `nix flake show` fails or prints nothing; a flake without `checks` for the configured systems yields an empty matrix with `continue=false` |
| `nix/setup-packages-jobs` | Builds a `{ system, runner, name }` matrix for package builds. Fails the job when `nix flake show` fails or prints nothing; a flake without `packages` for the configured systems yields an empty matrix with `continue=false` |
| `nix/setup-tests-jobs` | Lists the checks whose name matches `pattern` and that the Cachix cache `cachix-name` doesn't hold yet, as a JSON array of names in `matrix`, with `continue`. A test that passed with the same sources is left out. Fails the job when the flake doesn't evaluate |
| `nix/test` | Builds one test given as `installable`, uploads its `report` also when it fails, and pushes the result to `cachix-name` so that `nix/setup-tests-jobs` leaves it out next time. `dependencies` names an installable to fetch first, tried three times. Run `nix/setup` before it, with the `extra-config` that the test needs |
| `nix/integration` | Builds a flake target; uploads NixOS image artifacts when present |

## Status

`status` tells whether checks already passed on a commit, so that a
workflow can skip work that another one has done. It outputs `passed`, which is
`false` when a check is missing or the lookup fails. The job needs
`checks: read`.

| Input | Purpose | Default |
| ----- | ------- | ------- |
| `names` | Checks that must all have passed, one per line | required |
| `ref` | Commit SHA, branch or tag | the commit of the run |
| `repo` | Repository in `owner/name` format | the repository of the run |
| `app` | GitHub App that must have reported the checks | `github-actions` |
| `conclusions` | Conclusions that count as passed, one per line | `success` |

For example, to build on `main` only what the merge queue didn't build:

```yaml
jobs:
  status:
    permissions:
      checks: read
    runs-on: ubuntu-slim
    outputs:
      passed: ${{ steps.status.outputs.passed }}
    steps:
      - id: status
        if: ${{ github.event_name == 'push' && github.ref == 'refs/heads/main' }}
        uses: shikanime-labs/actions/status@<version>
        with:
          names: Integration
  nix:
    if: ${{ needs.status.outputs.passed != 'true' }}
    needs:
      - status
```

## Risk

`risk` tells how risky a merge is, so that the merge queue can leave heavy tests
of a low-risk one to `main`. It outputs `level`, which is `low` only when all of
this is true, and `high` otherwise, also when something can't be read:

- Every path that the merge changes matches a line of `low`, renamed ones with
  both names.
- The pull request has none of the `labels`. A label only ever raises the level:
  `risk:low` changes nothing.
- The last run of `workflow` on the default branch passed. Cancelled runs don't
  count.

Outside a merge queue it is `high`. The job needs `actions: read`,
`contents: read` and `pull-requests: read`.

| Input | Purpose | Default |
| ----- | ------- | ------- |
| `low` | Regular expressions for whole paths, one per line | required |
| `labels` | Labels that make it high, one per line | `risk:high`, `risk:medium` |
| `workflow` | Workflow that runs the heavy tests on the default branch | `release.yaml` |
| `base`, `head` | Commits to compare | those of the merge queue |
| `pull-request` | Number of the pull request | that of the merge queue |

For example, in the workflow of the merge queue:

```yaml
jobs:
  risk:
    permissions:
      actions: read
      contents: read
      pull-requests: read
    runs-on: ubuntu-slim
    outputs:
      level: ${{ steps.risk.outputs.level }}
    steps:
      - id: risk
        uses: shikanime-labs/actions/risk@<version>
        with:
          low: |
            docs/.*
            apps/[^/]+/src/.*
```

Two checks then stand for two things. `Integration`, which the rule of `main`
requires, passes when every test that the level asks for passed. A second one,
`Full tests`, passes only when all of them ran. `release.yaml` gives
`Full tests` to `status`, so `main` runs what the queue left out, and `promote`
waits for it.

## Promote

`promote` moves a branch forward to a commit, so that what deploys from it goes
live. It does nothing when the branch already has the commit, and never forces:
when the branch has a commit of its own, the job fails. The job needs
`contents: write`, and a token that the rules of the repository let push to that
branch.

| Input | Purpose | Default |
| ----- | ------- | ------- |
| `branch` | Branch to move; created when it doesn't exist | `release-unstable` |
| `ref` | Branch, tag or commit SHA to move it to | the commit of the run |
| `minutes-between` | Do nothing when the branch moved less than this many minutes ago | `0` |

For example, as the last job of `release.yaml`, after the checks on `main`:

```yaml
jobs:
  promote:
    if: ${{ github.ref == 'refs/heads/main' && !failure() && !cancelled() }}
    needs:
      - status
      - nix
    permissions:
      contents: write
    runs-on: ubuntu-slim
    steps:
      - uses: shikanime-labs/actions/promote@<version>
```

`!failure()` lets it run when the checks were skipped because the merge queue
already did them. A push with the token of the job starts no other workflow.

GitHub refuses to move the branch to a commit whose workflow files have changed
on `main` since. The job then passes with a note, because the run of the newer
commit moves the branch.

## Build-tool integrations

| Action | Purpose |
| ------ | ------- |
| `pnpm/integration` | Runs package-manager stages via corepack |
| `skaffold/integration` | Runs `skaffold build`/`render`, optionally with a profile |
| `skaffold/setup-profiles-jobs` | Builds matrices for Skaffold profiles (render/build) |

## The repo's own CI

`.github/workflows/` ships three reusable workflows: `integration.yaml`
(`workflow_call`, `workflow_dispatch` and non-draft PRs to `main` or a stack
base `gh/*/*/base`), `nix.yaml` (`workflow_call` and `workflow_dispatch`,
optional Cachix inputs), and `release.yaml` (push on `main`, `release-*.*`
branches and semver tags; also `workflow_call` and `workflow_dispatch`).

## Consuming

Actions are referenced by org and release tag, e.g.:

```yaml
- uses: shikanime-labs/actions/nix/setup@<version>
  with:
    github-token: ${{ secrets.GITHUB_TOKEN }}
    cachix-name: my-cache
    cachix-auth-token: ${{ secrets.CACHIX_AUTH_TOKEN }}
```

The Cachix step runs only when both `cachix-name` and `cachix-auth-token`
are set; supply the token as a secret or the example runs without Cachix.
