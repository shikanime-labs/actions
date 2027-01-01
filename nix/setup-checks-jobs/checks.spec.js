import { expect, it } from "vitest";
import { fake } from "../../lib/testing.js";
import { main } from "./checks.js";

const checks = async (flake) => {
  process.env.INPUT_SYSTEMS =
    '{"x86":["x86_64-linux"],"arm":["aarch64-linux"]}';
  const step = fake(() => JSON.stringify(flake));
  await main(step);
  return step.outputs;
};

it("lists the systems that have checks and a runner", async () => {
  expect(
    await checks({ checks: { "aarch64-darwin": {}, "x86_64-linux": {} } }),
  ).toStrictEqual({
    continue: true,
    matrix: [{ runner: "x86", system: "x86_64-linux" }],
  });
});

it("lists nothing for a flake without checks", async () => {
  expect(await checks({})).toStrictEqual({ continue: false, matrix: [] });
});
