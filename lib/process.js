// The inputs of github-script itself, which no command should see.
const HIDDEN = ["INPUT_GITHUB-TOKEN", "INPUT_SCRIPT"];

const environment = (env = {}) => {
  const all = { ...process.env, ...env };
  for (const name of HIDDEN) delete all[name];
  return all;
};

// An empty input, because a command that reads it would otherwise wait forever.
const options = ({ env, ...rest } = {}) => ({
  env: environment(env),
  input: Buffer.alloc(0),
  ...rest,
});

// Runs a command with its output in the log, and throws when it fails.
const run = (exec, command, args, rest) =>
  exec.exec(command, args, options(rest));

// Whether a command succeeds. Its output stays out of the log.
const succeeds = async (exec, command, args, rest) =>
  (await exec.exec(
    command,
    args,
    options({ ...rest, ignoreReturnCode: true, silent: true }),
  )) === 0;

// What a command prints. The log gets its messages, but not the result.
const output = async (exec, command, args, rest) => {
  const { exitCode, stdout } = await exec.getExecOutput(
    command,
    args,
    options({
      ...rest,
      ignoreReturnCode: true,
      listeners: { stderr: (data) => process.stdout.write(data) },
      silent: true,
    }),
  );
  if (exitCode !== 0) {
    throw new Error(`${command} ${args[0]} failed with exit code ${exitCode}`);
  }
  return stdout;
};

module.exports = { output, run, succeeds };
