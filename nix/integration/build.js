import { basename } from "node:path";
import { files } from "../../lib/files.js";
import { FLAGS } from "../../lib/nix.js";
import { output } from "../../lib/process.js";

const IMAGE = /\.(iso|img|img\..*|qcow2|raw|vhd|vhdx|vmdk|ova|ova\..*)$/;

const main = async ({ core, exec }) => {
  const { INPUT_NAME: name, INPUT_SYSTEM: system } = process.env;
  const stdout = await output(exec, "nix", [
    "build",
    ...FLAGS,
    "--no-link",
    "--print-out-paths",
    `.#packages.${system ? `${system}.` : ""}${name}`,
  ]);
  const paths = stdout.split("\n").filter(Boolean);
  const found = await Promise.all(paths.map((path) => files(path)));
  const images = found.flat().filter((file) => IMAGE.test(basename(file)));
  core.setOutput("images", images.join("\n"));
  core.setOutput("name", system ? `${system}-${name}` : name);
};

export { main };
