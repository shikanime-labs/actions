# Actions

Composite GitHub Actions for Nix CI setup, build tools and releases. Every
action is a directory with an `action.yaml`, invoked directly from caller
workflows; the calling workflow decides when it runs and passes its inputs.

**Language:** YAML, with the scripts in JavaScript

## Start here

The workflows of every repository call these actions by tag. A merge reaches none
of them until there is a new tag, and then a mistake stops all their checks.

1. Start from the newest `main`:

   ```sh
   git fetch origin
   git switch -c fix/<short-name> origin/main
   ```

   The name starts with `feat/`, `fix/`, `docs/`, `refactor/`, `test/`, `ci/`,
   `build/`, `perf/` or `chore/`, in small letters. GitHub refuses others.
   Without a network, start from what you have, and name that commit.

2. Get the tools with `direnv allow`, once, or with
   `nix develop --accept-flake-config --no-pure-eval`. When one tool is still
   missing, borrow it: `nix shell nixpkgs#<tool> -c <command>`.

3. Read `docs/composite-actions.md`. It lists every action with its inputs and
   outputs. Change it in the same pull request as the action.

4. Look before you write. Search the name with `git grep -n "<name>"`, read the
   whole file, then the closest file that does the same job, and copy its shape.

5. Change only what the task asks for. One pull request has one subject.

6. Run [Check](#check). Then read your own `git diff` once more.

7. Open the pull request, and stop there. A person decides on the merge.

**When you are not sure:**

- Never make up a name, an option, a version or a path. Look it up in this
  repository or in the documentation of the tool. If you can't find it, say so.
- The same check fails twice for the same reason: stop. Report the command, its
  last lines and what you tried.
- The files don't look as the task or this file says: trust the files, and say
  what differs.
- Write only what you ran and saw. "Not checked" is a good answer.

## Find the file

| To change | Look in |
| --- | --- |
| an action | `<action>/action.yaml`, such as `status/action.yaml` |
| an action for Nix, pnpm or Skaffold | `<tool>/<action>/action.yaml` |
| the checks of this repository | `.github/workflows/` |
| what several scripts share | `lib/` |
| what the documentation says | `docs/composite-actions.md`, `README.md` |

Copy the shape of `skaffold/setup-profiles-jobs` for a new action: inputs with a
description, each given to the script through `env`, and outputs from a step.
The script is a `.js` file beside `action.yaml` that exports functions, and
`actions/github-script` calls them with `core` and `exec`. Beside it, a
`.spec.js` file tests it with Vitest and the stand-ins of `lib/testing.js`.
Start commands with `lib/process.js`, which keeps the token of
`actions/github-script` from them.

## Check

```sh
nix fmt               # run it again: the second run changes nothing
nix flake check --accept-flake-config --no-pure-eval
```

This checks the format, the commit hooks and the unit tests, which `pnpm test`
runs alone. The tests run no real command. Try a changed script yourself on a
repository that uses it, and say in the pull request what came out.

The unit tests run while Nix builds the package of `flake.nix`. After a change
to `pnpm-lock.yaml`, set its `hash` to `""`, run the check again, and copy the
hash that Nix got.

## Commit and pull request

```text
Say what changes, capitalized, at most 72 characters

Why it was needed, and what someone would not see in the diff. Lines of at
most 80 characters.

Related: #12
```

- Commit with `git commit -s`. It adds the `Signed-off-by` line, and the Git
  hook refuses a commit without it. No `feat:` or `fix:` before the title. An
  agent adds one `Co-authored-by` line below it, with its own name, and what else
  its tool asks for.
- A hook refuses the commit: fix what it names. Never use `--no-verify`.
- Push with `git push -u origin HEAD`, then `gh pr create --base main`. The
  title is the commit's. The body says why, what changes, what restarts or moves
  when it's merged, and which checks you ran.
- A draft skips nearly all checks. Mark it ready before you trust a green result.
- `main` needs green checks and the approval of a code owner. The merge queue
  then tests the change on the newest `main` and merges it.
- A bot never answers comments. When you review its pull request, give the verdict
  at once: approve a clean one, and fix or close a broken one.

## Ask first

Do none of these without a clear yes in this task:

- Merge, push to `main`, force-push to a branch that isn't yours, or go around a
  required check.
- Delete data, or something that only looks unused. It may be kept on purpose.
- Push a tag or make a release. Every repository gets it.
- Remove or rename an action, an input or an output, or change a default. Each
  is a break for who calls it.

## Never

- Commit a secret, or print one, not even a part of it.
- Write `${{ inputs.… }}` inside a script. Hand it over through `env`, so that
  nobody can slip a command in.
- Name an action of others by tag alone. Write the full commit, with the tag
  behind it: `uses: owner/name@<commit> # v1.2.3`.

## Nix style

- `a.b.c = v;` for one value below a shared key, and a record from two on, with
  sorted keys.

## Learn more

- [Composite actions](docs/composite-actions.md)
- [Development lifecycle](https://docs.shikanime.studio/contributing/lifecycle):
  from an idea to what runs
- [Checks](https://docs.shikanime.studio/contributing/ci): what GitHub runs, and
  when
- [Fix a failed check](https://docs.shikanime.studio/contributing/fix-a-failed-check)
