import { beforeEach, expect, it } from "vitest";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fake } from "../../lib/testing.js";
import { main } from "./profiles.js";

beforeEach(async () => {
  const before = process.cwd();
  process.chdir(await mkdtemp(join(tmpdir(), "profiles-")));
  return () => process.chdir(before);
});

it("lists the names of the profiles", async () => {
  await writeFile("skaffold.yaml", "");
  const step = fake(() => '[{"name":"a","build":{}},{"name":"b"}]');
  await main(step);
  expect(step.outputs).toStrictEqual({
    continue: true,
    matrix: [{ name: "a" }, { name: "b" }],
  });
});

it("warns when there is no skaffold.yaml", async () => {
  const step = fake();
  await main(step);
  expect(step.outputs).toStrictEqual({ continue: false, matrix: [] });
  expect(step.messages[0]).toBe("skaffold.yaml not found");
});
