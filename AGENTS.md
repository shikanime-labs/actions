# Actions

Composite GitHub Actions for PR operations, Nix CI setup and build-tool
integrations. Every action is a directory with an `action.yaml`, invoked
directly from caller workflows; the calling workflow decides when it runs
and passes its inputs.

**Language:** Nix + JS/TS

## Actions

`docs/composite-actions.md` is the canonical inventory: read it for an
action's inputs, outputs and behavior before invoking or changing it. The
list below mirrors it.

### PR operations

| Action | Purpose |
| ------ | ------- |
| `land` | Lands the PR stack |
| `rebase` | Rebases the PR onto its base |
| `close` | Closes the PR |
| `backport` | Cherry-picks the PR onto a target branch |
| `checkout` | Checks out a PR with method-appropriate defaults |
| `checks` | Gates on PR eligibility: the PR is open and not a draft, all checks succeeded, the required label is present and, when a head SHA is given, it is still the head of the PR; outputs `continue` |
| `run` | Dispatches a workflow |
| `direnv` | Allows `.envrc` and exports its environment to the job |
| `release` | Creates or updates a GitHub release and uploads artifacts |

### Nix helpers

| Action | Purpose |
| ------ | ------- |
| `nix/setup` | Installs Nix (`cachix/install-nix-action`), configures Cachix, optionally sets up QEMU. `extra-platforms` accepts `amd64`/`arm64` and configures QEMU plus Nix `extra-platforms`; `extra-config` passes raw Nix config (e.g. `extra-system-features = kvm`). On Linux runners, `purge-level` sets the runner purge depth and defaults to `none`. The values `holster`, `carve`, `cleave` and `rampage` run `wimpysworld/nothing-but-nix` before the Nix install. `compression` defaults to `none` and sets the Btrfs compression for `/nix` on that step. Cachix pushes run in store-scan mode (`useDaemon: false`): the daemon's post-stop upload races job teardown and silently drops multi-GB paths, so the step scans the store and waits for the uploads before it ends. A failed upload does not fail the job. |
| `nix/setup-checks-jobs` | Builds a `{ system, runner }` matrix for checks from a `systems` map. Fails the job when `nix flake show` fails or prints nothing; a flake without `checks` for the configured systems yields an empty matrix with `continue=false` |
| `nix/setup-packages-jobs` | Builds a `{ system, runner, name }` matrix for package builds. Fails the job when `nix flake show` fails or prints nothing; a flake without `packages` for the configured systems yields an empty matrix with `continue=false` |
| `nix/integration` | Builds a flake target; uploads NixOS image artifacts when present |

### Build-tool integrations

| Action | Purpose |
| ------ | ------- |
| `pnpm/integration` | Runs package-manager stages via corepack |
| `skaffold/integration` | Runs `skaffold build`/`render`, optionally with a profile |
| `skaffold/setup-profiles-jobs` | Builds matrices for Skaffold profiles (render/build) |
| `flux/flux-push` | Publishes a folder of manifests as a Flux OCI artifact |

`land`, `rebase`, `close` and `backport` share a `method` input selecting the
stack toolchain; `checkout` resolves the method internally and exposes it as
an output. See "Stack methods" in `docs/composite-actions.md`.

## The repo's own CI

`.github/workflows/` ships three reusable workflows: `integration.yaml`
(`workflow_call`, `workflow_dispatch` and non-draft PRs to `main` or a stack base
`gh/*/*/base`), `nix.yaml`
(`workflow_call` and `workflow_dispatch`, optional Cachix inputs), and
`release.yaml` (push on `main`, `release-*.*` branches and semver tags; also
`workflow_call` and `workflow_dispatch`).

## Conventions

- Pin every `uses:` in an `action.yaml` to the full commit SHA, with the
  version tag in a trailing `# vN` line
- `.github/CODEOWNERS` routes every file to `@shikanime-labs/core`

## Commit Style

- Plain-text capitalized title, no conventional-commit prefix
- Body with labels: `Design:`, `Related:`, `Closes #`
- Nix: dotted assignment (`a.b.c = v;`) for a single leaf under a shared
  parent key; a record literal once two or more keys share the parent, keys
  sorted
- Keep Markdown lines wrapped at 80 columns and run `nix fmt` before shipping
- Bot PRs: the reviewer takes the lead — the bot author never acts on review
  comments, so apply the verdict at review time (merge clean PRs, fix or close
  broken ones) instead of commenting and waiting.

## Environment

This repository ships a `.envrc` for direnv. Run `direnv allow` once after
cloning; when `nix` is on `PATH`, `.envrc` runs
`use flake . --accept-flake-config --no-pure-eval` and loads the flake dev
shell. Without direnv, enter the same shell manually with `nix develop`.
