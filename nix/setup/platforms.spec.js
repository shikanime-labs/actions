import { expect, it } from "vitest";
import { fake } from "../../lib/testing.js";
import { main } from "./platforms.js";

const platforms = (value) => {
  process.env.INPUT_EXTRA_PLATFORMS = value;
  const step = fake();
  main(step);
  return step;
};

it("names the systems of the platforms", () => {
  const { messages, outputs } = platforms(" arm64, amd64,,");
  expect(outputs).toStrictEqual({
    "nix-config": "extra-platforms = aarch64-linux x86_64-linux",
  });
  expect(messages).toStrictEqual([]);
});

it("warns about a platform that it doesn't know", () => {
  const { messages, outputs } = platforms("riscv64");
  expect(outputs).toStrictEqual({});
  expect(messages).toStrictEqual(["unsupported platform: riscv64"]);
});
