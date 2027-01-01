import { expect, it } from "vitest";
import { fake } from "../../lib/testing.js";
import { main } from "./skaffold.js";

it("builds, then renders, with the platforms of the input", async () => {
  process.env.INPUT_PLATFORMS = '["linux/amd64","linux/arm64"]';
  process.env.INPUT_PROFILE = "app";
  process.env.INPUT_PUSH = "false";
  const step = fake((_, { env }) => {
    expect(env.SKAFFOLD_PLATFORM).toBe("linux/amd64,linux/arm64");
    expect(env.SKAFFOLD_PROFILE).toBe("app");
    expect(env.SKAFFOLD_PUSH).toBe("false");
  });
  await main(step);
  expect(step.calls).toStrictEqual([
    "skaffold config set --global collect-metrics false",
    "skaffold build",
    "skaffold render",
  ]);
});
