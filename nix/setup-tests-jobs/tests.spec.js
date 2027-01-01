import { expect, it } from "vitest";
import { fake } from "../../lib/testing.js";
import { main } from "./tests.js";

const tests = async (cache) => {
  process.env.INPUT_CACHIX_NAME = cache;
  process.env.INPUT_PATTERN = ".*-e2e";
  process.env.INPUT_SYSTEM = "x86_64-linux";
  const step = fake((line, { env }) => {
    if (line.includes("path-info")) return line.endsWith("/a") ? "" : 1;
    expect(env.PATTERN).toBe(".*-e2e");
    return '{"a-e2e":"/a","b-e2e":"/b"}';
  });
  await main(step);
  return step;
};

it("leaves out the tests that passed with the same sources", async () => {
  const { outputs } = await tests("labs");
  expect(outputs).toStrictEqual({ continue: true, matrix: ["b-e2e"] });
});

it("lists every test without a cache", async () => {
  const { calls, outputs } = await tests("");
  expect(calls.length).toBe(1);
  expect(outputs.matrix).toStrictEqual(["a-e2e", "b-e2e"]);
});
