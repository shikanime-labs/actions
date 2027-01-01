const assert = require("node:assert/strict");
const { mkdir, mkdtemp, writeFile } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const test = require("node:test");
const { fake } = require("../lib/testing.js");
const { create, publish } = require("./release.js");

test.beforeEach(async (t) => {
  const before = process.cwd();
  process.chdir(await mkdtemp(join(tmpdir(), "release-")));
  t.after(() => process.chdir(before));
  process.env.GITHUB_REF_NAME = "v1.0.0";
  process.env.GITHUB_REPOSITORY = "o/r";
});

test("creates a draft only when the release is missing", async () => {
  const missing = fake((line) => (line.includes("view") ? 1 : ""));
  await create(missing);
  assert.equal(
    missing.calls[1],
    "gh release create v1.0.0 --repo o/r --draft --generate-notes",
  );
  const there = fake();
  await create(there);
  assert.equal(there.calls.length, 1);
});

test("uploads every file, then publishes", async () => {
  await mkdir("artifacts/sub", { recursive: true });
  await writeFile("artifacts/a b.txt", "");
  await writeFile("artifacts/sub/c", "");
  const it = fake();
  await publish(it);
  assert.deepEqual(it.calls, [
    "gh release upload v1.0.0 artifacts/a b.txt --repo o/r --clobber",
    "gh release upload v1.0.0 artifacts/sub/c --repo o/r --clobber",
    "gh release edit v1.0.0 --repo o/r --draft=false",
  ]);
});

test("publishes a release without files", async () => {
  const it = fake();
  await publish(it);
  assert.equal(it.calls.length, 1);
});

test("keeps the draft when an upload fails", async () => {
  await mkdir("artifacts");
  await writeFile("artifacts/a", "");
  const it = fake(() => 1);
  await assert.rejects(publish(it));
  assert.equal(it.calls.length, 1);
});
