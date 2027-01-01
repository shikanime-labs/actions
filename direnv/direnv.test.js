const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const { fake } = require("../lib/testing.js");
const { main } = require("./direnv.js");

const load = async (exported) => {
  let config;
  const it = fake((line, { env }) => {
    if (line.includes("nix-direnv")) return "/nix/store/x-nix-direnv\n";
    config = readFileSync(join(env.DIRENV_CONFIG, "direnvrc"), "utf8");
    return line.endsWith("export json") ? exported : "";
  });
  await main(it);
  assert.equal(
    config,
    'source "/nix/store/x-nix-direnv/share/nix-direnv/direnvrc"\n',
  );
  return it;
};

test("exports the environment of .envrc", async () => {
  const { exported, paths } = await load(
    JSON.stringify({ GONE: null, LINES: "a\nEOF_b", PATH: "/a:/b" }),
  );
  assert.deepEqual(exported, { LINES: "a\nEOF_b" });
  assert.deepEqual(paths, ["/a:/b"]);
});

test("exports nothing when .envrc changes nothing", async () => {
  const { exported, paths } = await load("");
  assert.deepEqual(exported, {});
  assert.deepEqual(paths, []);
});
