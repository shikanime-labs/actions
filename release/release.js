const { files } = require("../lib/files.js");
const { run, succeeds } = require("../lib/process.js");

const release = () => {
  const { GITHUB_REF_NAME: tag, GITHUB_REPOSITORY: repo } = process.env;
  return { repo: ["--repo", repo], tag };
};

const create = async ({ exec }) => {
  const { repo, tag } = release();
  if (await succeeds(exec, "gh", ["release", "view", tag, ...repo])) return;
  await run(exec, "gh", [
    "release",
    "create",
    tag,
    ...repo,
    "--draft",
    "--generate-notes",
  ]);
};

const publish = async ({ exec }) => {
  const { repo, tag } = release();
  for (const file of await files("artifacts")) {
    await run(exec, "gh", [
      "release",
      "upload",
      tag,
      file,
      ...repo,
      "--clobber",
    ]);
  }
  await run(exec, "gh", ["release", "edit", tag, ...repo, "--draft=false"]);
};

module.exports = { create, publish };
