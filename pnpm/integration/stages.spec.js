import { expect, it } from "vitest";
import { fake } from "../../lib/testing.js";
import { main } from "./stages.js";

it("installs, then runs every stage in order", async () => {
  process.env.INPUT_RECURSIVE = "false";
  process.env.INPUT_STAGES = '["check","build"]';
  const step = fake();
  await main(step);
  expect(step.calls).toStrictEqual([
    "corepack pnpm install --frozen-lockfile",
    "corepack pnpm run --if-present check",
    "corepack pnpm run --if-present build",
  ]);
});

it("stops at the stage that fails", async () => {
  process.env.INPUT_RECURSIVE = "true";
  process.env.INPUT_STAGES = '["check","build"]';
  const step = fake((line) => (line.endsWith("check") ? 1 : ""));
  await expect(main(step)).rejects.toThrow();
  expect(step.calls.at(-1)).toBe(
    "corepack pnpm --recursive run --if-present check",
  );
});
