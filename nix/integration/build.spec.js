import { expect, it } from "vitest";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fake } from "../../lib/testing.js";
import { main } from "./build.js";

const build = async (system, paths) => {
  process.env.INPUT_NAME = "image";
  process.env.INPUT_SYSTEM = system;
  const step = fake(() => `${paths.join("\n")}\n`);
  await main(step);
  return step;
};

it("finds the images in every output", async () => {
  const root = await mkdtemp(join(tmpdir(), "build-"));
  await mkdir(join(root, "one.img.d"));
  for (const name of ["one.img.d/notes", "disk.qcow2", "sd.img.zst", "imgs"]) {
    await writeFile(join(root, name), "");
  }
  const iso = join(root, "single.iso");
  await writeFile(iso, "");
  const { calls, outputs } = await build("x86_64-linux", [root, iso]);
  expect(calls[0]).toMatch(/ \.#packages\.x86_64-linux\.image$/);
  expect(outputs).toStrictEqual({
    images: [join(root, "disk.qcow2"), join(root, "sd.img.zst"), iso, iso].join(
      "\n",
    ),
    name: "x86_64-linux-image",
  });
});

it("has nothing to upload for a package without images", async () => {
  const { calls, outputs } = await build("", [import.meta.filename]);
  expect(calls[0]).toMatch(/ \.#packages\.image$/);
  expect(outputs).toStrictEqual({ images: "", name: "image" });
});
