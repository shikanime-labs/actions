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
| `nix/setup-packages-jobs` | Builds a `{ system, runner, name }` matrix for package builds. With `cachix-name`, it leaves out the packages that this Cachix cache already holds, which takes a full evaluation: give it a runner with enough memory. Fails the job when the flake can't be listed; nothing to build yields an empty matrix with `continue=false` |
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

## Promote

`promote` moves a branch forward to the newest commit that is ready, so that
what deploys from it goes live. It does nothing when the branch already has that
commit, and never forces: when the branch has a commit of its own, the job
fails.

| Input | Purpose | Default |
| ----- | ------- | ------- |
| `branch` | Branch to move; created when it doesn't exist | `release-unstable` |
| `ref` | Branch, tag or commit SHA to move it to, or whose newest ready commit to take | the commit of the run |
| `github-token` | Token that moves the branch, with `contents: write` | the token of the job |
| `checks` | Checks that must have passed on the commit, one per line | none |
| `soak` | Least age of the commit, such as `30m`, `2h` or `1d` | `0m` |
| `interval` | Least time between two moves, such as `30m`, `2h` or `1d` | `0m` |
| `window` | When the branch may move, one `Mon-Fri 08:00-18:00` per line | at any time |
| `timezone` | Time zone of `window`, such as `Europe/Paris` | `UTC` |
| `now` | Skip `interval`, `soak` and `window` | `false` |

The output `commit` is the commit that the branch was moved to. It is empty when
the branch didn't move.

### After the checks

As the last job of `release.yaml`, it moves the branch to each commit of `main`
that passed:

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
When a rule protects the branch, pass the token of an app that the rule lets
through.

GitHub refuses the token of the job when the workflow files have changed on
`main` since. The job then passes with a note, because the run of the newer
commit moves the branch.

### At chosen times

A run that comes too early passes and moves nothing, and nothing starts it
again. So `interval`, `soak` and `window` belong in a workflow with a
`schedule`. Its `checks` name the job of `release.yaml` that comes after all the
tests, spelled as GitHub shows it. When the newest commit isn't ready, it takes
the one before, up to 50 back.

Never let `checks` name the scheduled job itself, and give the two jobs
different names. A scheduled run passes even when it moves nothing, so its own
check would make an untested commit look ready:

```yaml
"on":
  schedule:
    - cron: 23 * * * *
  workflow_dispatch: {}
jobs:
  round:
    permissions:
      checks: read
      contents: write
    runs-on: ubuntu-slim
    steps:
      - uses: shikanime-labs/actions/promote@<version>
        with:
          checks: promote
          interval: 2h
          now: ${{ github.event_name == 'workflow_dispatch' }}
          soak: 30m
          timezone: Europe/Paris
          window: |
            Mon-Thu 08:00-18:00
            Fri 08:00-12:00
```

A window stays within one day, and its days within one week. For a night, write
two lines: `Mon-Fri 22:00-24:00` and `Tue-Sat 00:00-06:00`.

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
