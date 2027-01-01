const assert = require("node:assert/strict");
const { mkdir, mkdtemp, writeFile } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const test = require("node:test");
const { fake } = require("../../lib/testing.js");
const { build, fetchDependencies, push, report } = require("./test.js");

test.beforeEach(async (t) => {
  const before = process.cwd();
  process.chdir(await mkdtemp(join(tmpdir(), "test-")));
  t.after(() => process.chdir(before));
});

test("tries the downloads three times", async () => {
  process.env.INPUT_DEPENDENCIES = ".#deps";
  const broken = fake(() => 1);
  await assert.rejects(fetchDependencies(broken));
  assert.equal(broken.calls.length, 3);

  const flaky = fake(() => (flaky.calls.length < 2 ? 1 : ""));
  await fetchDependencies(flaky);
  assert.equal(flaky.calls.length, 2);
});

test("fails with the test", async () => {
  process.env.INPUT_INSTALLABLE = ".#checks.x86_64-linux.e2e";
  const it = fake(() => 1);
  await assert.rejects(build(it));
  assert.match(it.calls[0], /--keep-failed \.#checks\.x86_64-linux\.e2e$/);
});

test("pushes the result to the cache", async () => {
  process.env.INPUT_CACHIX_NAME = "labs";
  await mkdir("result");
  const it = fake();
  await push(it);
  assert.match(it.calls[0], /cachix -- push labs \/.*\/result$/);
});

test("copies the report of a test that passed", async () => {
  process.env.INPUT_REPORT = "report";
  await mkdir("result/report", { recursive: true });
  const it = fake();
  await report(it);
  assert.deepEqual(it.calls, ["cp --recursive --dereference result/report ."]);
});

test("copies the report of a test that failed, if there is one", async () => {
  process.env.INPUT_REPORT = "report";
  const it = fake(() => 1);
  await report(it);
  assert.match(it.calls[0], /^sudo sh -c .* sh report \d+$/);
});

test("copies nothing from a result without a report", async () => {
  process.env.INPUT_REPORT = "report";
  await writeFile("result", "");
  const it = fake();
  await report(it);
  assert.deepEqual(it.calls, []);
});
