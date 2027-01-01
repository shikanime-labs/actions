const assert = require("node:assert/strict");
const { test } = require("node:test");
const { main } = require("./status.js");

const run = async (names, runs) => {
  Object.assign(process.env, { INPUT_NAMES: names, INPUT_REF: "sha" });
  const outputs = {};
  await main({
    context: { repo: { owner: "o", repo: "r" } },
    core: {
      info() {},
      setOutput: (name, value) => Object.assign(outputs, { [name]: value }),
    },
    github: {
      rest: {
        checks: {
          listForRef: async ({ check_name: name }) => ({
            data: { check_runs: runs[name] ?? [] },
          }),
        },
      },
    },
  });
  return outputs.passed;
};

const check = (conclusion, slug = "github-actions") => ({
  app: { slug },
  conclusion,
});

test("passes when every check has a success", async () =>
  assert.equal(
    await run("a\nb\n", {
      a: [check("failure"), check("success")],
      b: [check("success")],
    }),
    true,
  ));
test("doesn't pass when one check is missing", async () =>
  assert.equal(await run("a\nb", { a: [check("success")] }), false));
test("ignores the checks of other apps", async () =>
  assert.equal(await run("a", { a: [check("success", "other")] }), false));
test("fails without a name", () =>
  assert.rejects(run("\n", {}), /no check name/));
