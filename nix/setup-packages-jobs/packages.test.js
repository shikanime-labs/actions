const assert = require("node:assert/strict");
const test = require("node:test");
const { fake } = require("../../lib/testing.js");
const { main } = require("./packages.js");

const packages = async (cache, answer) => {
  process.env.INPUT_CACHIX_NAME = cache;
  process.env.INPUT_EXCLUDES = '["devenv-up"]';
  process.env.INPUT_SYSTEMS =
    '{"x86":["x86_64-linux"],"arm":["aarch64-linux"]}';
  const it = fake(answer);
  await main(it);
  return it;
};

const entry = (name) => ({ name, runner: "x86", system: "x86_64-linux" });

test("lists every package without a cache", async () => {
  const { calls, outputs } = await packages("", () =>
    JSON.stringify({
      packages: {
        "aarch64-darwin": { tool: {} },
        "x86_64-linux": { "devenv-up": {}, other: {}, tool: {} },
      },
    }),
  );
  assert.equal(calls.length, 1);
  assert.deepEqual(outputs, {
    continue: true,
    matrix: [entry("other"), entry("tool")],
  });
});

test("leaves out the packages that the cache holds", async () => {
  const { calls, outputs } = await packages("labs", (line, { env }) => {
    if (line.includes("path-info")) return line.endsWith("/old") ? "" : 1;
    if (line.includes(".#packages.x86_64-linux")) {
      assert.equal(env.EXCLUDES, '["devenv-up"]');
      return '{"new":"/new","old":"/old"}';
    }
    return '["aarch64-darwin","x86_64-linux"]';
  });
  assert.deepEqual(outputs, { continue: true, matrix: [entry("new")] });
  assert.ok(
    calls.includes("nix path-info --store https://labs.cachix.org /old"),
  );
});

test("lists every package of a system that can't be compared", async () => {
  const { messages, outputs } = await packages("labs", (line) => {
    if (line.includes("outPath")) return 1;
    return line.includes(".#packages.x86_64-linux")
      ? '["devenv-up","tool"]'
      : '["x86_64-linux"]';
  });
  assert.deepEqual(outputs.matrix, [entry("tool")]);
  assert.match(messages[0], /can't compare x86_64-linux/);
});

test("fails when nix can't read the flake", async () => {
  await assert.rejects(packages("labs", () => 1));
  await assert.rejects(packages("", () => 1));
});
