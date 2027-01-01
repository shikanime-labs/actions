const assert = require("node:assert/strict");
const test = require("node:test");
const { output, run, succeeds } = require("./process.js");
const { fake } = require("./testing.js");

test("hides github-script's own inputs from commands", async (t) => {
  process.env["INPUT_GITHUB-TOKEN"] = "secret";
  t.after(() => delete process.env["INPUT_GITHUB-TOKEN"]);
  let seen;
  const { exec } = fake((_, options) => {
    seen = options.env;
  });
  await run(exec, "nix", ["build"], { env: { ADDED: "yes" } });
  assert.equal(seen["INPUT_GITHUB-TOKEN"], undefined);
  assert.equal(seen.ADDED, "yes");
  assert.equal(seen.PATH, process.env.PATH);
});

test("run throws when the command fails", async () => {
  await assert.rejects(run(fake(() => 1).exec, "nix", ["build"]), /code 1/);
});

test("succeeds tells whether the command worked", async () => {
  assert.equal(await succeeds(fake(() => 1).exec, "nix", ["build"]), false);
  assert.equal(await succeeds(fake().exec, "nix", ["build"]), true);
});

test("output returns what the command prints, or throws", async () => {
  assert.equal(await output(fake(() => "text").exec, "nix", ["eval"]), "text");
  await assert.rejects(
    output(fake(() => 2).exec, "nix", ["eval", "secret"]),
    /^Error: nix eval failed with exit code 2$/,
  );
});
