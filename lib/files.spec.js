import { expect, it } from "vitest";
import { mkdir, mkdtemp, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { files } from "./files.js";

it("lists files below a folder, through links, but not in circles", async () => {
  const root = await mkdtemp(join(tmpdir(), "files-"));
  await mkdir(join(root, "sub"));
  await mkdir(join(root, "other"));
  await writeFile(join(root, "other", "a b"), "");
  await symlink(join(root, "other"), join(root, "sub", "link"));
  await symlink(root, join(root, "sub", "up"));
  await symlink(join(root, "nowhere"), join(root, "broken"));
  expect(await files(root)).toStrictEqual([
    join(root, "other", "a b"),
    join(root, "sub", "link", "a b"),
  ]);
});

it("takes a file as it is, and a missing path as nothing", async () => {
  expect(await files(import.meta.filename)).toStrictEqual([
    import.meta.filename,
  ]);
  expect(await files(join(import.meta.dirname, "missing"))).toStrictEqual([]);
});
