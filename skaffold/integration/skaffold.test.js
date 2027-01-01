const assert = require("node:assert/strict");
const test = require("node:test");
const { fake } = require("../../lib/testing.js");
const { main } = require("./skaffold.js");

test("builds, then renders, with the platforms of the input", async () => {
  process.env.INPUT_PLATFORMS = '["linux/amd64","linux/arm64"]';
  process.env.INPUT_PROFILE = "app";
  process.env.INPUT_PUSH = "false";
  const it = fake((_, { env }) => {
    assert.equal(env.SKAFFOLD_PLATFORM, "linux/amd64,linux/arm64");
    assert.equal(env.SKAFFOLD_PROFILE, "app");
    assert.equal(env.SKAFFOLD_PUSH, "false");
  });
  await main(it);
  assert.deepEqual(it.calls, [
    "skaffold config set --global collect-metrics false",
    "skaffold build",
    "skaffold render",
  ]);
});
