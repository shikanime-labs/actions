const { run } = require("../../lib/process.js");

const main = async ({ exec }) => {
  const pnpm = (...args) => run(exec, "corepack", ["pnpm", ...args]);
  const recursive =
    process.env.INPUT_RECURSIVE === "true" ? ["--recursive"] : [];
  await pnpm("install", "--frozen-lockfile");
  for (const stage of JSON.parse(process.env.INPUT_STAGES)) {
    await pnpm(...recursive, "run", "--if-present", stage);
  }
};

module.exports = { main };
