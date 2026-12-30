# Actions

Composite GitHub Actions for PR operations, Nix CI setup and build-tool
integrations. Every action is a directory with an `action.yaml`, invoked
directly from caller workflows; the calling workflow decides when it runs
and passes its inputs.

**Language:** Nix + JS/TS

## Actions

`docs/composite-actions.md` lists every action, the stack methods and the CI of
this repository. Read it before you invoke, add or change an action, and update
it in the same PR.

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
