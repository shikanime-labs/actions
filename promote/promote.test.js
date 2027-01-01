const assert = require("node:assert/strict");
const { beforeEach, test } = require("node:test");
const { main } = require("./promote.js");

const NOW = Date.parse("2027-01-01T10:00:00Z"); // a Friday
const MINUTE = 60_000;

const DEFAULTS = {
  INPUT_BRANCH: "release-unstable",
  INPUT_CHECKS: "",
  INPUT_INTERVAL: "0m",
  INPUT_NOW: "false",
  INPUT_REF: "new",
  INPUT_SOAK: "0m",
  INPUT_TIMEZONE: "UTC",
  INPUT_WINDOW: "",
};

// main is live <- middle <- new, 300, 90 and 10 minutes old.
const HISTORY = [
  ["live", 300, []],
  ["middle", 90, [{ sha: "live" }]],
  ["new", 10, [{ sha: "middle" }]],
];

const run = async (
  inputs = {},
  {
    green = [],
    job = "round",
    moved = 500,
    newest = "new",
    now = NOW,
    refuse,
    status = "ahead",
    tip = "live",
  } = {},
) => {
  Object.assign(process.env, DEFAULTS, inputs);
  const commits = new Map(
    HISTORY.map(([sha, age, parents]) => [
      sha,
      {
        commit: {
          committer: { date: new Date(NOW - age * MINUTE).toISOString() },
        },
        parents,
        sha,
      },
    ]),
  );
  commits.set("heads/main", { ...commits.get("new"), sha: newest });
  const result = { commit: undefined, created: false, notice: undefined };
  const move =
    (created) =>
    async ({ force, sha }) => {
      assert.notEqual(force, true);
      if (refuse) throw Object.assign(new Error("refused"), { status: refuse });
      Object.assign(result, { created, target: sha });
    };
  await main({
    context: {
      job,
      ref: "refs/heads/main",
      repo: { owner: "o", repo: "r" },
      sha: "new",
    },
    core: {
      info() {},
      notice: (text) => Object.assign(result, { notice: text }),
      setOutput: (name, value) => Object.assign(result, { [name]: value }),
    },
    now,
    reader: {
      request: async () => ({
        data: [{ timestamp: new Date(now - moved * MINUTE).toISOString() }],
      }),
      rest: {
        checks: {
          listForRef: async ({ ref }) => ({
            data: {
              check_runs: [
                {
                  app: { slug: "github-actions" },
                  conclusion: green.includes(ref) ? "success" : "failure",
                },
                { app: { slug: "other" }, conclusion: "success" },
              ],
            },
          }),
        },
        git: {
          getRef: async () => {
            if (tip) return { data: { object: { sha: tip } } };
            throw Object.assign(new Error("Not Found"), { status: 404 });
          },
        },
        repos: {
          compareCommitsWithBasehead: async () => ({ data: { status } }),
          getCommit: async ({ ref }) => ({ data: commits.get(ref) }),
        },
      },
    },
    writer: {
      rest: { git: { createRef: move(true), updateRef: move(false) } },
    },
  });
  assert.equal(result.commit, result.target);
  return result;
};

const moves = (name, expected, ...args) =>
  test(name, async () => assert.equal((await run(...args)).commit, expected));
const fails = (name, message, ...args) =>
  test(name, () => assert.rejects(run(...args), { message }));

beforeEach(() => {
  for (const name of Object.keys(DEFAULTS)) delete process.env[name];
});

moves("moves to the commit of the run", "new");
moves(
  "keeps a branch that has the commit",
  undefined,
  {},
  { status: "behind" },
);
fails(
  "fails on a branch with its own commit",
  /has commits/,
  {},
  {
    status: "diverged",
  },
);
test("creates the branch", async () => {
  const { commit, created } = await run({}, { tip: null });
  assert.deepEqual([commit, created], ["new", true]);
});

moves(
  "takes the newest commit that passed",
  "middle",
  { INPUT_CHECKS: "promote" },
  { green: ["middle"] },
);
moves("moves nothing when none passed", undefined, {
  INPUT_CHECKS: "promote",
  INPUT_NOW: "true",
});
fails("refuses to trust its own check", /names this job/, {
  INPUT_CHECKS: "promote\nround",
});

moves("takes the newest commit that is old enough", "middle", {
  INPUT_SOAK: "1h",
});
moves("moves nothing when none is old enough", undefined, { INPUT_SOAK: "3h" });
moves(
  "waits for the interval",
  undefined,
  { INPUT_INTERVAL: "2h" },
  { moved: 119 },
);
moves(
  "moves after the interval",
  "new",
  { INPUT_INTERVAL: "2h" },
  { moved: 120 },
);
moves(
  "skips the timing when asked to move now",
  "new",
  {
    INPUT_INTERVAL: "2h",
    INPUT_NOW: "true",
    INPUT_SOAK: "1d",
    INPUT_WINDOW: "Sun 08:00-09:00",
  },
  { moved: 5 },
);

const WEEK = { INPUT_WINDOW: "Mon-Thu 08:00-18:00\nFri 08:00-12:00\n" };
const at = (time) => ({ now: Date.parse(time) });
moves("moves within a window", "new", WEEK);
moves(
  "waits at the end of a window",
  undefined,
  WEEK,
  at("2027-01-01T12:00:00Z"),
);
moves("waits on another day", undefined, WEEK, at("2027-01-02T10:00:00Z"));
moves(
  "reads the window in its time zone",
  undefined,
  { ...WEEK, INPUT_TIMEZONE: "Europe/Paris" },
  at("2027-01-01T11:00:00Z"),
);
moves(
  "accepts a window until midnight",
  "new",
  { INPUT_WINDOW: "Fri 22:00-24:00" },
  at("2027-01-01T23:59:00Z"),
);

for (const [name, value] of [
  ["INPUT_INTERVAL", "120"],
  ["INPUT_SOAK", ""],
  ["INPUT_TIMEZONE", "Europe/Pari"],
  ["INPUT_WINDOW", "Fri"],
  ["INPUT_WINDOW", "Fri 22:00-06:00"],
  ["INPUT_WINDOW", "Friday 08:00-09:00"],
  ["INPUT_WINDOW", "Fri-Mon 08:00-09:00"],
]) {
  fails(`refuses ${name} ${value}`, /^(not a|unknown)/, { [name]: value });
}

test("leaves the move to the run of a newer commit", async () => {
  const { commit, notice } = await run({}, { newest: "newer", refuse: 403 });
  assert.equal(commit, undefined);
  assert.match(notice, /newer commit.*refused$/);
});
fails(
  "fails when a rule refuses the move",
  "refused",
  {},
  { newest: "newer", refuse: 422 },
);
fails(
  "fails when the newest commit is refused",
  "refused",
  {},
  { refuse: 403 },
);
fails(
  "fails when an older commit is refused",
  "refused",
  { INPUT_SOAK: "1h" },
  { newest: "newer", refuse: 403 },
);
