import { expect, it } from "vitest";
import { output, run, succeeds } from "./process.js";
import { fake } from "./testing.js";

it("hides github-script's own inputs from commands", async ({
  onTestFinished,
}) => {
  process.env["INPUT_GITHUB-TOKEN"] = "secret";
  onTestFinished(() => delete process.env["INPUT_GITHUB-TOKEN"]);
  let seen;
  const { exec } = fake((_, options) => {
    seen = options.env;
  });
  await run(exec, "nix", ["build"], { env: { ADDED: "yes" } });
  expect(seen["INPUT_GITHUB-TOKEN"]).toBe(undefined);
  expect(seen.ADDED).toBe("yes");
  expect(seen.PATH).toBe(process.env.PATH);
});

it("run throws when the command fails", async () => {
  await expect(run(fake(() => 1).exec, "nix", ["build"])).rejects.toThrow(
    /code 1/,
  );
});

it("succeeds tells whether the command worked", async () => {
  expect(await succeeds(fake(() => 1).exec, "nix", ["build"])).toBe(false);
  expect(await succeeds(fake().exec, "nix", ["build"])).toBe(true);
});

it("output returns what the command prints, or throws", async () => {
  expect(await output(fake(() => "text").exec, "nix", ["eval"])).toBe("text");
  await expect(
    output(fake(() => 2).exec, "nix", ["eval", "secret"]),
  ).rejects.toThrow(/^nix eval failed with exit code 2$/);
});
