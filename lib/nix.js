const { output, succeeds } = require("./process.js");

const FLAGS = ["--accept-flake-config", "--no-pure-eval"];

const json = async (...args) => {
  const value = JSON.parse((await output(...args)) || "null");
  if (value === null) throw new Error("nix printed nothing");
  return value;
};

const evaluate = (exec, installable, apply, env) =>
  json(
    exec,
    "nix",
    ["eval", "--json", ...FLAGS, installable, "--apply", apply],
    { env },
  );

const show = (exec) =>
  json(exec, "nix", ["flake", "show", "--json", "--all-systems", ...FLAGS]);

const isCached = (exec, cache, path) =>
  succeeds(exec, "nix", [
    "path-info",
    "--store",
    `https://${cache}.cachix.org`,
    path,
  ]);

// Turns { runner: [system] } into { system: runner }.
const runners = (systems) =>
  Object.fromEntries(
    Object.entries(JSON.parse(systems)).flatMap(([runner, names]) =>
      names.map((system) => [system, runner]),
    ),
  );

const setMatrix = (core, matrix) => {
  core.info(JSON.stringify(matrix, null, 2));
  core.setOutput("matrix", matrix);
  core.setOutput("continue", matrix.length > 0);
};

module.exports = { FLAGS, evaluate, isCached, runners, setMatrix, show };
