const assert = require("node:assert/strict");
const test = require("node:test");
const { fake } = require("../../lib/testing.js");
const { main } = require("./stages.js");

test("installs, then runs every stage in order", async () => {
  process.env.INPUT_RECURSIVE = "false";
  process.env.INPUT_STAGES = '["check","build"]';
  const it = fake();
  await main(it);
  assert.deepEqual(it.calls, [
    "corepack pnpm install --frozen-lockfile",
    "corepack pnpm run --if-present check",
    "corepack pnpm run --if-present build",
  ]);
});

test("stops at the stage that fails", async () => {
  process.env.INPUT_RECURSIVE = "true";
  process.env.INPUT_STAGES = '["check","build"]';
  const it = fake((line) => (line.endsWith("check") ? 1 : ""));
  await assert.rejects(main(it));
  assert.equal(
    it.calls.at(-1),
    "corepack pnpm --recursive run --if-present check",
  );
});
