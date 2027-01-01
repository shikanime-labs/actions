const assert = require("node:assert/strict");
const test = require("node:test");
const { fake } = require("../../lib/testing.js");
const { main } = require("./tests.js");

const tests = async (cache) => {
  process.env.INPUT_CACHIX_NAME = cache;
  process.env.INPUT_PATTERN = ".*-e2e";
  process.env.INPUT_SYSTEM = "x86_64-linux";
  const it = fake((line, { env }) => {
    if (line.includes("path-info")) return line.endsWith("/a") ? "" : 1;
    assert.equal(env.PATTERN, ".*-e2e");
    return '{"a-e2e":"/a","b-e2e":"/b"}';
  });
  await main(it);
  return it;
};

test("leaves out the tests that passed with the same sources", async () => {
  const { outputs } = await tests("labs");
  assert.deepEqual(outputs, { continue: true, matrix: ["b-e2e"] });
});

test("lists every test without a cache", async () => {
  const { calls, outputs } = await tests("");
  assert.equal(calls.length, 1);
  assert.deepEqual(outputs.matrix, ["a-e2e", "b-e2e"]);
});
