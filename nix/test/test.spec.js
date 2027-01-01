import { beforeEach, expect, it } from "vitest";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fake } from "../../lib/testing.js";
import { build, fetchDependencies, push, report } from "./test.js";

beforeEach(async () => {
  const before = process.cwd();
  process.chdir(await mkdtemp(join(tmpdir(), "test-")));
  return () => process.chdir(before);
});

it("tries the downloads three times", async () => {
  process.env.INPUT_DEPENDENCIES = ".#deps";
  const broken = fake(() => 1);
  await expect(fetchDependencies(broken)).rejects.toThrow();
  expect(broken.calls.length).toBe(3);

  const flaky = fake(() => (flaky.calls.length < 2 ? 1 : ""));
  await fetchDependencies(flaky);
  expect(flaky.calls.length).toBe(2);
});

it("fails with the test", async () => {
  process.env.INPUT_INSTALLABLE = ".#checks.x86_64-linux.e2e";
  const step = fake(() => 1);
  await expect(build(step)).rejects.toThrow();
  expect(step.calls[0]).toMatch(/--keep-failed \.#checks\.x86_64-linux\.e2e$/);
});

it("pushes the result to the cache", async () => {
  process.env.INPUT_CACHIX_NAME = "labs";
  await mkdir("result");
  const step = fake();
  await push(step);
  expect(step.calls[0]).toMatch(/cachix -- push labs \/.*\/result$/);
});

it("copies the report of a test that passed", async () => {
  process.env.INPUT_REPORT = "report";
  await mkdir("result/report", { recursive: true });
  const step = fake();
  await report(step);
  expect(step.calls).toStrictEqual([
    "cp --recursive --dereference result/report .",
  ]);
});

it("copies the report of a test that failed, if there is one", async () => {
  process.env.INPUT_REPORT = "report";
  const step = fake(() => 1);
  await report(step);
  expect(step.calls[0]).toMatch(/^sudo sh -c .* sh report \d+$/);
});

it("copies nothing from a result without a report", async () => {
  process.env.INPUT_REPORT = "report";
  await writeFile("result", "");
  const step = fake();
  await report(step);
  expect(step.calls).toStrictEqual([]);
});
