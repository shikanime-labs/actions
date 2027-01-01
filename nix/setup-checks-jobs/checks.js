const { runners, setMatrix, show } = require("../../lib/nix.js");

const main = async ({ core, exec }) => {
  const { checks = {} } = await show(exec);
  const matrix = Object.entries(runners(process.env.INPUT_SYSTEMS))
    .filter(([system]) => system in checks)
    .map(([system, runner]) => ({ system, runner }));
  setMatrix(core, matrix);
};

module.exports = { main };
