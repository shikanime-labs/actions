const assert = require("node:assert/strict");
const test = require("node:test");
const { fake } = require("../../lib/testing.js");
const { main } = require("./platforms.js");

const platforms = (value) => {
  process.env.INPUT_EXTRA_PLATFORMS = value;
  const it = fake();
  main(it);
  return it;
};

test("names the systems of the platforms", () => {
  const { messages, outputs } = platforms(" arm64, amd64,,");
  assert.deepEqual(outputs, {
    "nix-config": "extra-platforms = aarch64-linux x86_64-linux",
  });
  assert.deepEqual(messages, []);
});

test("warns about a platform that it doesn't know", () => {
  const { messages, outputs } = platforms("riscv64");
  assert.deepEqual(outputs, {});
  assert.deepEqual(messages, ["unsupported platform: riscv64"]);
});
