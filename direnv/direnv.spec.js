import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fake } from "../lib/testing.js";
import { main } from "./direnv.js";

const load = async (exported) => {
  let config;
  const step = fake((line, { env }) => {
    if (line.includes("nix-direnv")) return "/nix/store/x-nix-direnv\n";
    config = readFileSync(join(env.DIRENV_CONFIG, "direnvrc"), "utf8");
    return line.endsWith("export json") ? exported : "";
  });
  await main(step);
  expect(config).toBe(
    'source "/nix/store/x-nix-direnv/share/nix-direnv/direnvrc"\n',
  );
  return step;
};

it("exports the environment of .envrc", async () => {
  const { exported, paths } = await load(
    JSON.stringify({ GONE: null, LINES: "a\nEOF_b", PATH: "/a:/b" }),
  );
  expect(exported).toStrictEqual({ LINES: "a\nEOF_b" });
  expect(paths).toStrictEqual(["/a:/b"]);
});

it("exports nothing when .envrc changes nothing", async () => {
  const { exported, paths } = await load("");
  expect(exported).toStrictEqual({});
  expect(paths).toStrictEqual([]);
});
