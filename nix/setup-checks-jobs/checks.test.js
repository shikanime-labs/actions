const assert = require("node:assert/strict");
const test = require("node:test");
const { fake } = require("../../lib/testing.js");
const { main } = require("./checks.js");

const checks = async (flake) => {
  process.env.INPUT_SYSTEMS =
    '{"x86":["x86_64-linux"],"arm":["aarch64-linux"]}';
  const it = fake(() => JSON.stringify(flake));
  await main(it);
  return it.outputs;
};

test("lists the systems that have checks and a runner", async () => {
  assert.deepEqual(
    await checks({ checks: { "aarch64-darwin": {}, "x86_64-linux": {} } }),
    { continue: true, matrix: [{ runner: "x86", system: "x86_64-linux" }] },
  );
});

test("lists nothing for a flake without checks", async () => {
  assert.deepEqual(await checks({}), { continue: false, matrix: [] });
});
