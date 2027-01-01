// A stand-in for what github-script hands to a script. `answer` gets each
// command as one line, and returns what it prints, or a failed exit code.
const fake = (answer = () => "") => {
  const calls = [];
  const exported = {};
  const messages = [];
  const outputs = {};
  const paths = [];
  const reply = async (command, args, options) => {
    const line = [command, ...args].join(" ");
    calls.push(line);
    const result = await answer(line, options);
    return typeof result === "number"
      ? { exitCode: result, stderr: "broken", stdout: "" }
      : { exitCode: 0, stderr: "", stdout: result ?? "" };
  };
  const log = (text) => messages.push(text);
  return {
    calls,
    core: {
      addPath: (path) => paths.push(path),
      exportVariable: (name, value) =>
        Object.assign(exported, { [name]: value }),
      info: log,
      notice: log,
      setOutput: (name, value) => Object.assign(outputs, { [name]: value }),
      warning: log,
    },
    exec: {
      exec: async (command, args, options) => {
        const { exitCode } = await reply(command, args, options);
        if (exitCode !== 0 && !options.ignoreReturnCode) {
          throw new Error(`${command} failed with exit code ${exitCode}`);
        }
        return exitCode;
      },
      getExecOutput: reply,
    },
    exported,
    messages,
    outputs,
    paths,
  };
};

module.exports = { fake };
