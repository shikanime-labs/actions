# Pull-based GitOps-style CI evaluation

## Question

This repo ships the fleet's PR orchestration and CI matrix generation as
composite GitHub Actions, wired into push-based workflows. That couples the
decision logic to the GitHub Actions runtime: an event-driven push model with
no durable pending-work queue, opaque scheduling, no local execution path,
and logic embedded in action YAML.

Can a pull-based CI controller — one that reconciles the desired state
declared in the repo against the state it observes — replace the build
slice, and if so, which candidate fits the fleet?

## Agreed criteria

Settled on #270 (2026-08-28). A candidate must be all of:

- Truly open source: no commercial incentive, no vendor lead-gen.
- Self-hosted: runs on fleet infrastructure, not a hosted service.
- Zero-config: no per-job pipeline file in the repo; flake outputs are
  auto-discovered.

License and hosting claims below were verified from primary source on
2026-12-07 (`LICENSE` file via the GitHub API; nixbot README).

## Inventory: what lives in GitHub Actions today

Two slices, with different coupling:

### PR operations (GitHub-forge-specific)

Composite actions invoked from caller workflows, mostly shelling out to
`gh`, `git`, or `nix run`:

| Action | Logic |
| ------ | ----- |
| `land/` | Merge PR (`gh pr merge --rebase`) or hand off to `ghstack`/Sapling |
| `rebase/` | Rebase onto base, force-with-lease push (or `ghstack submit`) |
| `close/` | Close the PR and delete its branch |
| `backport/` | Replay commits to a target branch (jujutsu, plain-git) |
| `run/` | `gh workflow run` dispatch |
| `checks/` | Gate: PR open, not draft, `auto` label, rollup SUCCESS |

The head-SHA comparison in `checks/` only runs when the event
provides `check_suite.head_sha`; otherwise it passes without comparing.

These act on GitHub PR objects (comments, labels, check rollups). No
candidate below dispatches on PR comments or labels, so this slice stays on
GitHub Actions whatever replaces the build slice. Moving it requires a
small forge-webhook controller of our own, not a CI migration.

### Build matrix generation (the pull-based target)

| Action | Logic |
| ------ | ----- |
| `nix/setup-checks-jobs/` | Flake-show discovery for `.checks` (see below) |
| `nix/setup-packages-jobs/` | Same discovery for `.packages` |
| `skaffold/setup-profiles-jobs/` | Same pattern over `skaffold.yaml` profiles |
| `nix/integration/` | Builds one selected `packages.<system>.<name>` |
| `skaffold/integration/` | Runs skaffold build/render, optional profile |
| `pnpm/integration/` | Installs deps, runs pnpm stages in order |

This slice is what a flake-aware pull-based CI replaces for the flake
outputs: evaluate the flake, schedule every `checks`/`packages`
output it discovers, report status back to the PR. Skaffold profile
discovery and the pnpm stages are not flake evaluation — a migration
must preserve them outside the flake-aware controller (the
`skaffold/` and `pnpm/` actions above stay, or their callers keep
those steps). The hand-rolled `nix flake show` + `jq` projection
exists only because GitHub Actions has no flake model.

## Candidates

### nixbot (Mic92/nixbot)

- **License:** MIT.
- **Self-hosted:** Yes — a single NixOS service; one process handles
  forge webhooks, `nix-eval-jobs` evaluation, builds via the local
  Nix daemon (remote builders optional), commit statuses, and a web
  frontend.
- **Zero-config:** Yes — auto-triggers on PR open and default-branch
  push; evaluates `.#checks` in parallel, one build step per
  attribute; no pipeline file.
- **Verdict:** **Recommended** (see caveats below).

### Hydra (NixOS/hydra)

- **License:** GPL-3.0-only.
- **Self-hosted:** Yes — Postgres plus several services, Perl codebase.
- **Zero-config:** Partial — a flake jobset auto-evaluates, but a
  `hydraJobs` attrset must map the outputs; `checks`/`packages` are
  not auto-discovered. PR gating is poll-based (githubpulls +
  githubstatus), needs declarative per-PR jobsets, and disables
  restricted evaluation.
- **Verdict:** Viable fallback; heavier and less zero-config than
  nixbot.

### Woodpecker CI

- **License:** Apache-2.0. **Self-hosted:** Yes.
- **Zero-config:** No — requires `.woodpecker/*.yml` pipeline files
  in the repo.
- **Verdict:** Fails zero-config.

### Forgejo Actions

- **License:** not load-bearing. **Self-hosted:** Yes (Forgejo itself).
- **Zero-config:** No — requires `.forgejo/workflows/*.yml` per job,
  and a forge migration off GitHub.
- **Verdict:** Fails zero-config before license matters.

### Hercules CI, nix-ci.com, Garnix, Drone/Harness

- **Self-hosted:** No — commercial or hosted (Garnix shut down
  2026-07-15; Drone is Harness-owned). Hercules/nix-ci are
  zero-config.
- **Verdict:** Fail no-commercial-incentive / self-hosted.

Notes on the two finalists:

- nixbot is the June 2026 standalone rewrite of buildbot-nix
  (nix-community/buildbot-nix, also MIT), dropping the Buildbot
  master/worker pair. Same maintainer (Mic92, a nixpkgs maintainer).
  Optional paid support via Numtide is revenue, so under a strict
  reading it is a commercial incentive — the criterion as settled
  ("no commercial incentive") is therefore met only under the weaker
  reading that optional support is not lead-gen for a hosted product.
  License and governance are unaffected either way. Real deployments
  exist on GitHub repos (Mic92 dotfiles, nix-community
  infrastructure, TUM) per its README.
- Hydra's GPL-3.0 (not LGPL — that is Nix itself) and operational weight
  are the costs of the mature, NixOS-org-governed option. Its own
  community does not recommend it for new deployments.

## Recommendation

Adopt nixbot for the `.#checks` slice, piloted on one repo before
any fleet commit.

Rationale: it is the only candidate that passes license,
self-hosted, and zero-config — MIT under community governance, a
single self-hosted NixOS service, and true zero-config flake
discovery (`#checks` auto-evaluated per PR and push, status reported
back on the PR). The commercial-incentive criterion is the one
judgement call (see the Numtide note above) and is recorded as such,
not passed cleanly. A checks-only pilot replaces
`nix/setup-checks-jobs` for `.#checks`; it does not by itself
replace the `.packages` matrix or the Skaffold profile matrices,
which stay hand-rolled until a controller covers those outputs.
Hydra remains the fallback if nixbot's churn proves unacceptable on
the pilot.

Caveat: nixbot's own rename commit marks the project alpha. It is a fresh
rewrite (albeit in production at nix-community), so the pilot exists to
validate it on one fleet repo before the matrix slice moves.

Next step, when taken: one-repo nixbot pilot (single NixOS service,
GitHub app/webhook, `.#checks` on PRs), with the `nix/setup-checks-jobs`
matrix as the rollback path. The PR-operations slice (`land/`, `rebase/`,
`close/`, `backport/`, `run/`, `checks/`) is untouched by this migration;
it stays on GitHub Actions or gets its own controller later.

Related: <https://github.com/shikanime-labs/actions/issues/270>
