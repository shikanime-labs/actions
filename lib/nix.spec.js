import { expect, it } from "vitest";
import { runners, setMatrix, show } from "./nix.js";
import { fake } from "./testing.js";

it("finds the runner of each system", () => {
  expect(runners('{"big":["a","b"],"small":["c"]}')).toStrictEqual({
    a: "big",
    b: "big",
    c: "small",
  });
});

it("says whether a matrix has anything in it", () => {
  const { core, outputs } = fake();
  setMatrix(core, []);
  expect(outputs).toStrictEqual({ continue: false, matrix: [] });
  setMatrix(core, ["one"]);
  expect(outputs).toStrictEqual({ continue: true, matrix: ["one"] });
});

it("refuses an empty answer of nix", async () => {
  await expect(show(fake(() => "").exec)).rejects.toThrow(/printed nothing/);
  await expect(show(fake(() => "null").exec)).rejects.toThrow(
    /printed nothing/,
  );
});
