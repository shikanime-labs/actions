const { lines, passed } = require("../status/status.js");

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const UNITS = { d: 86_400_000, h: 3_600_000, m: 60_000 };
const WINDOW =
  /^([A-Z][a-z]{2})(?:-([A-Z][a-z]{2}))?\s+((?:[01]\d|2[0-3]):[0-5]\d)-((?:[01]\d|2[0-3]):[0-5]\d|24:00)$/;
const MAX_COMMITS = 50;

const duration = (text) => {
  const match = /^(\d+)([mhd])$/.exec(text);
  if (!match) throw new Error(`not a duration such as 2h: ${text}`);
  return Number(match[1]) * UNITS[match[2]];
};

const localTime = (date, timeZone) => {
  let format;
  try {
    format = new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      hourCycle: "h23",
      minute: "2-digit",
      timeZone,
      weekday: "short",
    });
  } catch {
    throw new Error(`unknown time zone: ${timeZone}`);
  }
  const parts = Object.fromEntries(
    format.formatToParts(date).map(({ type, value }) => [type, value]),
  );
  return { day: parts.weekday, time: `${parts.hour}:${parts.minute}` };
};

const isOpen = (windows, { day, time }) => {
  const open = windows.map((window) => {
    const [, first, last = first, from, to] = WINDOW.exec(window) ?? [];
    const [start, end] = [DAYS.indexOf(first), DAYS.indexOf(last)];
    if (start < 0 || end < start || from >= to) {
      throw new Error(`not a window such as Mon-Fri 08:00-18:00: ${window}`);
    }
    const today = DAYS.indexOf(day);
    return start <= today && today <= end && from <= time && time < to;
  });
  return open.length === 0 || open.includes(true);
};

const notFound = (error) => {
  if (error.status === 404) return undefined;
  throw error;
};

// `reader` has the token of the job, `writer` the one that may move the branch.
const main = async ({ context, core, now = Date.now(), reader, writer }) => {
  const { env } = process;
  const { repo } = context;
  const branch = env.INPUT_BRANCH;
  const checks = lines(env.INPUT_CHECKS);
  const interval = duration(env.INPUT_INTERVAL);
  const skipTiming = env.INPUT_NOW === "true";
  const soak = duration(env.INPUT_SOAK);
  const local = localTime(new Date(now), env.INPUT_TIMEZONE);
  const open = isOpen(lines(env.INPUT_WINDOW), local);

  // A run of its own job counts as passed even when it moves nothing.
  if (checks.includes(context.job)) {
    throw new Error(
      `checks names this job, ${context.job}: give the job another name`,
    );
  }

  if (!skipTiming && !open) {
    core.info(
      `${branch} doesn't move on ${local.day} at ${local.time} ${env.INPUT_TIMEZONE}.`,
    );
    return;
  }
  if (!skipTiming && interval > 0) {
    const { data } = await reader.request(
      "GET /repos/{owner}/{repo}/activity",
      { ...repo, per_page: 1, ref: `refs/heads/${branch}` },
    );
    const moved = data[0]?.timestamp;
    if (moved && now - Date.parse(moved) < interval) {
      core.info(
        `${branch} last moved at ${moved}, less than ${env.INPUT_INTERVAL} ago.`,
      );
      return;
    }
  }

  const getCommit = async (ref) =>
    (await reader.rest.repos.getCommit({ ...repo, ref })).data;
  const head = await getCommit(env.INPUT_REF);
  const tip = (
    await reader.rest.git
      .getRef({ ...repo, ref: `heads/${branch}` })
      .catch(notFound)
  )?.data.object.sha;
  if (tip) {
    const { data } = await reader.rest.repos.compareCommitsWithBasehead({
      ...repo,
      basehead: `${tip}...${head.sha}`,
      per_page: 1,
    });
    if (data.status === "diverged") {
      throw new Error(`${branch} has commits that ${head.sha} doesn't have`);
    }
    if (data.status !== "ahead") {
      core.info(`${branch} already has ${head.sha}.`);
      return;
    }
  }

  let commit = head;
  for (let count = 1; ; count += 1) {
    const age = now - Date.parse(commit.commit.committer.date);
    const ready = skipTiming || age >= soak;
    if (ready && (await passed(reader, repo, commit.sha, checks))) break;
    const parent = commit.parents[0]?.sha;
    if (!parent || parent === tip || count === MAX_COMMITS) {
      core.info(`${branch} has every commit that is ready.`);
      return;
    }
    commit = await getCommit(parent);
  }

  try {
    if (tip) {
      // Without force, so the branch only ever goes forward.
      await writer.rest.git.updateRef({
        ...repo,
        force: false,
        ref: `heads/${branch}`,
        sha: commit.sha,
      });
    } else {
      await writer.rest.git.createRef({
        ...repo,
        ref: `refs/heads/${branch}`,
        sha: commit.sha,
      });
    }
  } catch (error) {
    // GitHub refuses a commit whose workflows have changed since on the branch
    // of this run, unless the token may write workflows. The run of the newer
    // commit moves it instead.
    const newest = await getCommit(context.ref.replace(/^refs\//, "")).catch(
      () => undefined,
    );
    if (
      error.status !== 403 ||
      commit.sha !== context.sha ||
      !newest ||
      newest.sha === commit.sha
    ) {
      throw error;
    }
    core.notice(
      `${context.ref} has a newer commit, whose run moves ${branch}. GitHub refused this one: ${error.message}`,
    );
    return;
  }
  core.info(`${branch} moved to ${commit.sha}.`);
  core.setOutput("commit", commit.sha);
};

module.exports = { duration, isOpen, localTime, main };
