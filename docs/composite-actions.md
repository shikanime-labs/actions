# Composite actions

Every directory in this repo is one composite action (`action.yaml`) invoked
directly from caller workflows — nothing here listens for PR comments; the
calling workflow decides when an action runs and passes its inputs.

## Stack methods

The PR-operation actions (`land`, `rebase`, `close`, `backport`, `checkout`)
share a `method` input selecting the stack toolchain (`checkout` does not:
it resolves the method internally and exposes the resolved value as an
output):

| `method` | Toolchain |
| -------- | --------- |
| `ghstack` | `ghstack` from the Nix registry (`nix run $registry#ghstack`) |
| `sapling-pull-request` | Sapling (`nix run $registry#sapling`) |
| `github-pull-request` | Plain `git` + `gh`; `backport` drives this path through jujutsu (`nix run $registry#jujutsu`) |

The default is `github-pull-request` and the input is required when invoking an
action directly. All methods accept a `registry` input (default `nixpkgs`) for
the tool source and a `github-token` input.

## PR operations

| Action | Purpose | Notable inputs |
| ------ | ------- | -------------- |
| `land` | Lands the PR stack | `base`, `pull-request-url` |
| `rebase` | Rebases the PR onto its base | `base`, `pull-request-url` |
| `close` | Closes the PR | `pull-request-url` |
| `backport` | Cherry-picks the PR onto a target branch | `target-branch`, `username` |
| `checkout` | Checks out a PR with method-appropriate defaults | inputs: `pull-request-url`, commit-signing fields (`sign-commits`, `gpg-private-key`, `gpg-passphrase`, `email`, `fullname`, `username`); outputs: `base-ref`, `head-ref`, `parent-pull-request-url`, `method` |
| `checks` | Gates on PR eligibility: the PR is open and not a draft, all checks succeeded, the required label is present and, when a `check_suite` event triggered the workflow, its commit is still the head of the PR; outputs `continue` | `label` (default `auto`), `pull-request-url` |
| `run` | Dispatches a workflow | `workflow`, `ref` |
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

`checkout` is the only action that configures commit signing: `sign-commits`
plus `gpg-private-key`/`gpg-passphrase` import a GPG key (via
`crazy-max/ghaction-import-gpg`) so commits it produces are signed. The other
PR-operation actions carry no signing inputs.

## Nix helpers

| Action | Purpose |
| ------ | ------- |
| `nix/setup` | Installs Nix (`cachix/install-nix-action`), configures Cachix, optionally sets up QEMU. `extra-platforms` accepts `amd64`/`arm64` and configures QEMU plus Nix `extra-platforms`; `extra-config` passes raw Nix config (e.g. `extra-system-features = kvm`). On Linux runners, `purge-level` sets the runner purge depth and defaults to `none`. The values `holster`, `carve`, `cleave` and `rampage` run `wimpysworld/nothing-but-nix` before the Nix install. `compression` defaults to `none` and sets the Btrfs compression for `/nix` on that step. Cachix pushes run in store-scan mode (`useDaemon: false`): the daemon's post-stop upload races job teardown and silently drops multi-GB paths, so the step scans the store and waits for the uploads before it ends. A failed upload does not fail the job. |
| `nix/setup-checks-jobs` | Builds a `{ system, runner }` matrix for checks from a `systems` map. Fails the job when `nix flake show` fails or prints nothing; a flake without `checks` for the configured systems yields an empty matrix with `continue=false` |
| `nix/setup-packages-jobs` | Builds a `{ system, runner, name }` matrix for package builds. Fails the job when `nix flake show` fails or prints nothing; a flake without `packages` for the configured systems yields an empty matrix with `continue=false` |
| `nix/integration` | Builds a flake target; uploads NixOS image artifacts when present |

## Commit checks

`commit-checks` tells whether checks already passed on a commit, so that a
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
  merge-queue:
    permissions:
      checks: read
    runs-on: ubuntu-slim
    outputs:
      passed: ${{ steps.checks.outputs.passed }}
    steps:
      - id: checks
        if: ${{ github.event_name == 'push' && github.ref == 'refs/heads/main' }}
        uses: shikanime-labs/actions/commit-checks@v10.1.0
        with:
          names: Integration
  nix:
    if: ${{ needs.merge-queue.outputs.passed != 'true' }}
    needs:
      - merge-queue
```

## Build-tool integrations

| Action | Purpose |
| ------ | ------- |
| `pnpm/integration` | Runs package-manager stages via corepack |
| `skaffold/integration` | Runs `skaffold build`/`render`, optionally with a profile |
| `skaffold/setup-profiles-jobs` | Builds matrices for Skaffold profiles (render/build) |
| `flux/flux-push` | Publishes a folder of manifests as a Flux OCI artifact |

## The repo's own CI

`.github/workflows/` ships three reusable workflows: `integration.yaml`
(`workflow_call`, `workflow_dispatch` and non-draft PRs to `main` or a stack
base `gh/*/*/base`), `nix.yaml` (`workflow_call` and `workflow_dispatch`,
optional Cachix inputs), and `release.yaml` (push on `main`, `release-*.*`
branches and semver tags; also `workflow_call` and `workflow_dispatch`).

## Consuming

Actions are referenced by org and release tag, e.g.:

```yaml
- uses: shikanime-labs/actions/nix/setup@v9
  with:
    github-token: ${{ secrets.GITHUB_TOKEN }}
    cachix-name: my-cache
    cachix-auth-token: ${{ secrets.CACHIX_AUTH_TOKEN }}
```

The Cachix step runs only when both `cachix-name` and `cachix-auth-token`
are set; supply the token as a secret or the example runs without Cachix.
