const assert = require("node:assert/strict");
const { mkdir, mkdtemp, symlink, writeFile } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const test = require("node:test");
const { files } = require("./files.js");

test("lists files below a folder, through links, but not in circles", async () => {
  const root = await mkdtemp(join(tmpdir(), "files-"));
  await mkdir(join(root, "sub"));
  await mkdir(join(root, "other"));
  await writeFile(join(root, "other", "a b"), "");
  await symlink(join(root, "other"), join(root, "sub", "link"));
  await symlink(root, join(root, "sub", "up"));
  await symlink(join(root, "nowhere"), join(root, "broken"));
  assert.deepEqual(await files(root), [
    join(root, "other", "a b"),
    join(root, "sub", "link", "a b"),
  ]);
});

test("takes a file as it is, and a missing path as nothing", async () => {
  assert.deepEqual(await files(__filename), [__filename]);
  assert.deepEqual(await files(join(__dirname, "missing")), []);
});
