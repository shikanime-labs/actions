const lines = (text) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

// Whether GitHub Actions reported a success for every one of these checks.
const passed = async (github, repo, ref, names) => {
  for (const name of names) {
    const { data } = await github.rest.checks.listForRef({
      ...repo,
      check_name: name,
      per_page: 100,
      ref,
    });
    const success = data.check_runs.some(
      (run) =>
        run.app?.slug === "github-actions" && run.conclusion === "success",
    );
    if (!success) return false;
  }
  return true;
};

const main = async ({ context, core, github }) => {
  const names = lines(process.env.INPUT_NAMES);
  if (names.length === 0) throw new Error("no check name given");
  const result = await passed(
    github,
    context.repo,
    process.env.INPUT_REF,
    names,
  );
  core.info(`${names.join(", ")}: ${result}`);
  core.setOutput("passed", result);
};

module.exports = { lines, main, passed };
