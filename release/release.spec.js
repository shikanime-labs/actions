import { beforeEach, expect, it } from "vitest";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fake } from "../lib/testing.js";
import { create, publish } from "./release.js";

beforeEach(async () => {
  const before = process.cwd();
  process.chdir(await mkdtemp(join(tmpdir(), "release-")));
  process.env.GITHUB_REF_NAME = "v1.0.0";
  process.env.GITHUB_REPOSITORY = "o/r";
  return () => process.chdir(before);
});

it("creates a draft only when the release is missing", async () => {
  const missing = fake((line) => (line.includes("view") ? 1 : ""));
  await create(missing);
  expect(missing.calls[1]).toBe(
    "gh release create v1.0.0 --repo o/r --draft --generate-notes",
  );
  const there = fake();
  await create(there);
  expect(there.calls.length).toBe(1);
});

it("uploads every file, then publishes", async () => {
  await mkdir("artifacts/sub", { recursive: true });
  await writeFile("artifacts/a b.txt", "");
  await writeFile("artifacts/sub/c", "");
  const step = fake();
  await publish(step);
  expect(step.calls).toStrictEqual([
    "gh release upload v1.0.0 artifacts/a b.txt --repo o/r --clobber",
    "gh release upload v1.0.0 artifacts/sub/c --repo o/r --clobber",
    "gh release edit v1.0.0 --repo o/r --draft=false",
  ]);
});

it("publishes a release without files", async () => {
  const step = fake();
  await publish(step);
  expect(step.calls.length).toBe(1);
});

it("keeps the draft when an upload fails", async () => {
  await mkdir("artifacts");
  await writeFile("artifacts/a", "");
  const step = fake(() => 1);
  await expect(publish(step)).rejects.toThrow();
  expect(step.calls.length).toBe(1);
});
