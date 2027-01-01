const { output, run } = require("../../lib/process.js");

const main = async ({ exec }) => {
  const env = {
    SKAFFOLD_PLATFORM: JSON.parse(process.env.INPUT_PLATFORMS).join(","),
    SKAFFOLD_PROFILE: process.env.INPUT_PROFILE,
    SKAFFOLD_PUSH: process.env.INPUT_PUSH,
  };
  await run(
    exec,
    "skaffold",
    ["config", "set", "--global", "collect-metrics", "false"],
    { env },
  );
  await run(exec, "skaffold", ["build"], { env });
  await output(exec, "skaffold", ["render"], { env });
};

module.exports = { main };
