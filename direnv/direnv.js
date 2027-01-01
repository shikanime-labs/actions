const { mkdtemp, writeFile } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { output, run } = require("../lib/process.js");

// From the nixpkgs that the flake locks.
const LOCKED = ["--accept-flake-config", "--inputs-from", "."];

const main = async ({ core, exec }) => {
  const config = await mkdtemp(
    join(process.env.RUNNER_TEMP ?? tmpdir(), "direnv-"),
  );
  const env = { DIRENV_CONFIG: config, DIRENV_WARN_TIMEOUT: "0" };
  const direnv = ["run", ...LOCKED, "nixpkgs#direnv", "--"];

  const nixDirenv = await output(exec, "nix", [
    "build",
    ...LOCKED,
    "--no-link",
    "--print-out-paths",
    "nixpkgs#nix-direnv",
  ]);
  await writeFile(
    join(config, "direnvrc"),
    `source "${nixDirenv.trim()}/share/nix-direnv/direnvrc"\n`,
  );

  await run(exec, "nix", [...direnv, "allow", "."], { env });
  const exported = JSON.parse(
    (await output(exec, "nix", [...direnv, "export", "json"], { env })) || "{}",
  );
  for (const [name, value] of Object.entries(exported)) {
    if (value === null) continue;
    if (name === "PATH") core.addPath(value);
    else core.exportVariable(name, value);
  }
};

module.exports = { main };
