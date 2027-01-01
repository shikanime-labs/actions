const { readdir, realpath, stat } = require("node:fs/promises");
const { join } = require("node:path");

// Every file at or below a path. Links are followed, except into a folder that
// the walk is already in.
const files = async (path, parents = []) => {
  const info = await stat(path).catch(() => undefined);
  if (info?.isFile()) return [path];
  if (!info?.isDirectory()) return [];
  const real = await realpath(path);
  if (parents.includes(real)) return [];
  const names = (await readdir(path)).sort();
  const found = await Promise.all(
    names.map((name) => files(join(path, name), [...parents, real])),
  );
  return found.flat();
};

module.exports = { files };
