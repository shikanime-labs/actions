import { expect, it } from "vitest";
import { main } from "./status.js";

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

it("passes when every check has a success", async () =>
  expect(
    await run("a\nb\n", {
      a: [check("failure"), check("success")],
      b: [check("success")],
    }),
  ).toBe(true));
it("doesn't pass when one check is missing", async () =>
  expect(await run("a\nb", { a: [check("success")] })).toBe(false));
it("ignores the checks of other apps", async () =>
  expect(await run("a", { a: [check("success", "other")] })).toBe(false));
it("fails without a name", () =>
  expect(run("\n", {})).rejects.toThrow(/no check name/));
