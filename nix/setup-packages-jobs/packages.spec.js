import { expect, it } from "vitest";
import { fake } from "../../lib/testing.js";
import { main } from "./packages.js";

const packages = async (cache, answer) => {
  process.env.INPUT_CACHIX_NAME = cache;
  process.env.INPUT_EXCLUDES = '["devenv-up"]';
  process.env.INPUT_SYSTEMS =
    '{"x86":["x86_64-linux"],"arm":["aarch64-linux"]}';
  const step = fake(answer);
  await main(step);
  return step;
};

const entry = (name) => ({ name, runner: "x86", system: "x86_64-linux" });

it("lists every package without a cache", async () => {
  const { calls, outputs } = await packages("", () =>
    JSON.stringify({
      packages: {
        "aarch64-darwin": { tool: {} },
        "x86_64-linux": { "devenv-up": {}, other: {}, tool: {} },
      },
    }),
  );
  expect(calls.length).toBe(1);
  expect(outputs).toStrictEqual({
    continue: true,
    matrix: [entry("other"), entry("tool")],
  });
});

it("leaves out the packages that the cache holds", async () => {
  const { calls, outputs } = await packages("labs", (line, { env }) => {
    if (line.includes("path-info")) return line.endsWith("/old") ? "" : 1;
    if (line.includes(".#packages.x86_64-linux")) {
      expect(env.EXCLUDES).toBe('["devenv-up"]');
      return '{"new":"/new","old":"/old"}';
    }
    return '["aarch64-darwin","x86_64-linux"]';
  });
  expect(outputs).toStrictEqual({ continue: true, matrix: [entry("new")] });
  expect(
    calls.includes("nix path-info --store https://labs.cachix.org /old"),
  ).toBe(true);
});

it("lists every package of a system that can't be compared", async () => {
  const { messages, outputs } = await packages("labs", (line) => {
    if (line.includes("outPath")) return 1;
    return line.includes(".#packages.x86_64-linux")
      ? '["devenv-up","tool"]'
      : '["x86_64-linux"]';
  });
  expect(outputs.matrix).toStrictEqual([entry("tool")]);
  expect(messages[0]).toMatch(/can't compare x86_64-linux/);
});

it("fails when nix can't read the flake", async () => {
  await expect(packages("labs", () => 1)).rejects.toThrow();
  await expect(packages("", () => 1)).rejects.toThrow();
});
