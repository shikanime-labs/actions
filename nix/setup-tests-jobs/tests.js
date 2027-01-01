const { evaluate, isCached, setMatrix } = require("../../lib/nix.js");

const OUT_PATHS = `
  checks: builtins.mapAttrs (_: check: check.outPath) (
    builtins.removeAttrs checks (
      builtins.filter
        (name: builtins.match (builtins.getEnv "PATTERN") name == null)
        (builtins.attrNames checks)
    )
  )
`;

const main = async ({ core, exec }) => {
  const {
    INPUT_CACHIX_NAME: cache,
    INPUT_PATTERN: pattern,
    INPUT_SYSTEM: system,
  } = process.env;
  const checks = await evaluate(exec, `.#checks.${system}`, OUT_PATHS, {
    PATTERN: pattern,
  });
  const matrix = [];
  for (const [name, path] of Object.entries(checks)) {
    const passed = cache !== "" && (await isCached(exec, cache, path));
    core.info(
      `${name} ${passed ? "has passed with the same sources" : "is left to run"}.`,
    );
    if (!passed) matrix.push(name);
  }
  setMatrix(core, matrix);
};

module.exports = { main };
