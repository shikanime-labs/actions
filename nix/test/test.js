const { existsSync, realpathSync } = require("node:fs");
const { join } = require("node:path");
const { FLAGS } = require("../../lib/nix.js");
const { run, succeeds } = require("../../lib/process.js");

const TRIES = 3;

const fetchDependencies = async ({ exec }) => {
  for (let count = 1; ; count += 1) {
    try {
      await run(exec, "nix", [
        "build",
        ...FLAGS,
        "--keep-going",
        "--max-silent-time",
        "60",
        "--no-link",
        process.env.INPUT_DEPENDENCIES,
      ]);
      return;
    } catch (error) {
      if (count === TRIES) throw error;
    }
  }
};

const build = ({ exec }) =>
  run(exec, "nix", [
    "build",
    ...FLAGS,
    "--print-build-logs",
    "--keep-failed",
    process.env.INPUT_INSTALLABLE,
  ]);

const push = ({ exec }) =>
  run(exec, "nix", [
    "run",
    "--accept-flake-config",
    "--inputs-from",
    ".",
    "nixpkgs#cachix",
    "--",
    "push",
    process.env.INPUT_CACHIX_NAME,
    realpathSync("result"),
  ]);

// Copies the report here: from the result, or from the build that failed.
const report = async ({ exec }) => {
  const name = process.env.INPUT_REPORT;
  const built = join("result", name);
  if (existsSync(built)) {
    await run(exec, "cp", ["--recursive", "--dereference", built, "."]);
  } else if (!existsSync("result")) {
    await succeeds(exec, "sudo", [
      "sh",
      "-c",
      'cp --recursive /nix/var/nix/builds/*/build/"$1" . && chown --recursive "$2" "$1"',
      "sh",
      name,
      String(process.getuid()),
    ]);
  }
};

module.exports = { build, fetchDependencies, push, report };
