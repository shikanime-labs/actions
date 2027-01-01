const { existsSync } = require("node:fs");
const { setMatrix } = require("../../lib/nix.js");
const { output } = require("../../lib/process.js");

const FILE = "skaffold.yaml";

const main = async ({ core, exec }) => {
  if (!existsSync(FILE)) {
    core.warning(`${FILE} not found`);
    setMatrix(core, []);
    return;
  }
  const profiles = JSON.parse(
    await output(exec, "yq", ["-o=json", "-I=0", ".profiles // []", FILE]),
  );
  setMatrix(
    core,
    profiles.map(({ name }) => ({ name })),
  );
};

module.exports = { main };
