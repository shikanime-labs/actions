const assert = require("node:assert/strict");
const { mkdtemp, writeFile } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const test = require("node:test");
const { fake } = require("../../lib/testing.js");
const { main } = require("./profiles.js");

test.beforeEach(async (t) => {
  const before = process.cwd();
  process.chdir(await mkdtemp(join(tmpdir(), "profiles-")));
  t.after(() => process.chdir(before));
});

test("lists the names of the profiles", async () => {
  await writeFile("skaffold.yaml", "");
  const it = fake(() => '[{"name":"a","build":{}},{"name":"b"}]');
  await main(it);
  assert.deepEqual(it.outputs, {
    continue: true,
    matrix: [{ name: "a" }, { name: "b" }],
  });
});

test("warns when there is no skaffold.yaml", async () => {
  const it = fake();
  await main(it);
  assert.deepEqual(it.outputs, { continue: false, matrix: [] });
  assert.equal(it.messages[0], "skaffold.yaml not found");
});
