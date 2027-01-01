const assert = require("node:assert/strict");
const { mkdir, mkdtemp, writeFile } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const test = require("node:test");
const { fake } = require("../../lib/testing.js");
const { main } = require("./build.js");

const build = async (system, paths) => {
  process.env.INPUT_NAME = "image";
  process.env.INPUT_SYSTEM = system;
  const it = fake(() => `${paths.join("\n")}\n`);
  await main(it);
  return it;
};

test("finds the images in every output", async () => {
  const root = await mkdtemp(join(tmpdir(), "build-"));
  await mkdir(join(root, "one.img.d"));
  for (const name of ["one.img.d/notes", "disk.qcow2", "sd.img.zst", "imgs"]) {
    await writeFile(join(root, name), "");
  }
  const iso = join(root, "single.iso");
  await writeFile(iso, "");
  const { calls, outputs } = await build("x86_64-linux", [root, iso]);
  assert.match(calls[0], / \.#packages\.x86_64-linux\.image$/);
  assert.deepEqual(outputs, {
    images: [join(root, "disk.qcow2"), join(root, "sd.img.zst"), iso, iso].join(
      "\n",
    ),
    name: "x86_64-linux-image",
  });
});

test("has nothing to upload for a package without images", async () => {
  const { calls, outputs } = await build("", [__filename]);
  assert.match(calls[0], / \.#packages\.image$/);
  assert.deepEqual(outputs, { images: "", name: "image" });
});
