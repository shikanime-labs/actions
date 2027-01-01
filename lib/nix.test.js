const assert = require("node:assert/strict");
const test = require("node:test");
const { runners, setMatrix, show } = require("./nix.js");
const { fake } = require("./testing.js");

test("finds the runner of each system", () => {
  assert.deepEqual(runners('{"big":["a","b"],"small":["c"]}'), {
    a: "big",
    b: "big",
    c: "small",
  });
});

test("says whether a matrix has anything in it", () => {
  const { core, outputs } = fake();
  setMatrix(core, []);
  assert.deepEqual(outputs, { continue: false, matrix: [] });
  setMatrix(core, ["one"]);
  assert.deepEqual(outputs, { continue: true, matrix: ["one"] });
});

test("refuses an empty answer of nix", async () => {
  await assert.rejects(show(fake(() => "").exec), /printed nothing/);
  await assert.rejects(show(fake(() => "null").exec), /printed nothing/);
});
