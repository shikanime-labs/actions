const SYSTEMS = { amd64: "x86_64-linux", arm64: "aarch64-linux" };

const main = ({ core }) => {
  const platforms = process.env.INPUT_EXTRA_PLATFORMS.split(",")
    .map((platform) => platform.trim())
    .filter(Boolean);
  for (const platform of platforms) {
    if (!SYSTEMS[platform]) core.warning(`unsupported platform: ${platform}`);
  }
  const systems = platforms.map((name) => SYSTEMS[name]).filter(Boolean);
  if (systems.length > 0) {
    core.setOutput("nix-config", `extra-platforms = ${systems.join(" ")}`);
  }
};

module.exports = { main };
