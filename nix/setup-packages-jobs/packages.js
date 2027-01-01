const {
  evaluate,
  isCached,
  runners,
  setMatrix,
  show,
} = require("../../lib/nix.js");

const OUT_PATHS = `
  packages: builtins.mapAttrs (_: package: package.outPath) (
    builtins.removeAttrs packages (
      builtins.fromJSON (builtins.getEnv "EXCLUDES")
    )
  )
`;

// The packages of a system that the cache doesn't hold.
const missing = async ({ cache, core, excludes, exec, system }) => {
  const installable = `.#packages.${system}`;
  let paths;
  try {
    paths = await evaluate(exec, installable, OUT_PATHS, {
      EXCLUDES: JSON.stringify(excludes),
    });
  } catch {
    core.warning(
      `can't compare ${system} with the cache, so all its packages are listed`,
    );
    return evaluate(exec, installable, "builtins.attrNames");
  }
  const names = [];
  for (const [name, path] of Object.entries(paths)) {
    const cached = await isCached(exec, cache, path);
    core.info(
      `${name} for ${system} is ${cached ? "in the cache" : "left to build"}.`,
    );
    if (!cached) names.push(name);
  }
  return names;
};

const main = async ({ core, exec }) => {
  const cache = process.env.INPUT_CACHIX_NAME;
  const excludes = JSON.parse(process.env.INPUT_EXCLUDES);
  const systems = runners(process.env.INPUT_SYSTEMS);

  const packages = {};
  if (cache) {
    const available = await evaluate(exec, ".#packages", "builtins.attrNames");
    for (const system of available.filter((name) => systems[name])) {
      packages[system] = await missing({ cache, core, excludes, exec, system });
    }
  } else {
    const shown = (await show(exec)).packages ?? {};
    for (const system of Object.keys(shown).filter((name) => systems[name])) {
      packages[system] = Object.keys(shown[system]);
    }
  }

  setMatrix(
    core,
    Object.entries(packages).flatMap(([system, names]) =>
      names
        .filter((name) => !excludes.includes(name))
        .map((name) => ({ system, runner: systems[system], name })),
    ),
  );
};

module.exports = { main };
