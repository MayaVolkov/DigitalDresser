// Scenario tests for DigitalDresser.
//
//   node tests.mjs
//
// Each test runs the real widget on a made-up day (through testRun.mjs)
// and checks what the widget says.

import { execFileSync } from "child_process";

const BASE_DAY = { date: "2026-10-22", now: 8, low: 40, high: 60, temps: null, sky: "Sunny", rain: null, snow: false, wind: 0, windFrom: 0, gust: null, humidity: 40 };

function run(dayChanges, { gym = null, size = "medium" } = {}) {
  const out = execFileSync("node", ["testRun.mjs", "fake", size, "--json"], {
    cwd: new URL(".", import.meta.url).pathname,
    env: {
      ...process.env,
      FAKE_DAY_JSON: JSON.stringify({ ...BASE_DAY, ...dayChanges }),
      FAKE_GYM_JSON: JSON.stringify(gym),
    },
    encoding: "utf8",
  });
  const json = out.split("@@JSON")[1];
  if (!json) throw new Error("widget didn't build:\n" + out.trim());
  return JSON.parse(json);
}

const text = r => r.lines.join(" | ");

// Lines that tell you what to do. Checked at the start of every widget line,
// and right after every " · " separator.
const COMMANDS = /^(wear|bring|grab|don'?t|skip|add|make sure|take|put on|pack|throw on|remember)\b/i;
const commandIn = r => r.lines
  .flatMap(l => l.split(" · "))
  .map(s => s.replace(/^[^A-Za-z0-9]+/, "").trim())   // drop leading emoji/spaces
  .find(s => COMMANDS.test(s));

// A spread of days: every temperature range, rain, snow, wind, gym, after hours.
const SWEEP = [
  ...[[-5, 20], [20, 35], [30, 44], [45, 53], [51, 53], [50, 62], [40, 65], [60, 70], [65, 80], [75, 88], [85, 98]]
    .map(([low, high]) => [{ low, high }, {}]),
  [{ rain: { from: 14, to: 17, chance: 70 } }, {}],
  [{ low: 20, high: 30, rain: { from: 10, to: 15, chance: 80 }, snow: true }, {}],
  [{ wind: 22 }, {}],
  [{ low: 40, high: 65 }, { gym: 8 }],
  [{ low: 40, high: 65 }, { gym: "error" }],
  [{ now: 22 }, {}],
];

const tests = [
  // ---------- Feature 1: information, not commands ----------
  ["no widget text starts with a command, across every scenario", () => {
    for (const size of ["small", "medium", "large"]) {
      for (const [day, opts] of SWEEP) {
        const r = run(day, { ...opts, size });
        const bad = commandIn(r);
        if (bad) throw new Error(`"${bad}" (${size}, ${JSON.stringify(day)})`);
      }
    }
    return true;
  }],
  ["every clothing hint comes after the weather fact that triggered it", () => {
    for (const [day, opts] of SWEEP) {
      const r = run(day, opts);
      if (!/^Feels like -?\d+°/.test(r.view.feels)) throw new Error(`feels line: "${r.view.feels}"`);
      const [fact, hint] = r.view.feels.split(" · ");
      if (hint && !/\d+°/.test(fact)) throw new Error(`hint without a fact: "${r.view.feels}"`);
    }
    return true;
  }],
  ["no full outfits: no head-to-toe item lists anywhere", () => {
    const items = /jeans|leggings|sneakers|flip flops|boots|clogs|birks|tank top|crewneck/i;
    return SWEEP.every(([day, opts]) => !items.test(text(run(day, opts))));
  }],
  ["times are included when the feels-like changes", () => {
    const r = run({ low: 45, high: 62 });
    return /warming to \d+° by (\d+(am|pm)|noon)/.test(r.view.feels);
  }],

  // ---------- Feels-like fix ----------
  ["feels like 49° gives a sweat set hint", () => {
    return run({ low: 48, high: 50 }).view.feels.includes("sweat set");
  }],
  ["feels like 45-53° gives a sweat set hint", () => {
    return run({ low: 45, high: 53 }).view.feels.includes("sweat set");
  }],
  ["feels like 51-53° gives a sweat set, not t-shirt + zip-up", () => {
    const f = run({ low: 51, high: 53 }).view.feels;
    return f.includes("sweat set") && !/t-shirt|zip/.test(f);
  }],

  // ---------- Morning zip-up and the Gym calendar ----------
  ["cool morning, warm day: zip-up hint", () => {
    return run({ low: 40, high: 65 }).view.feels.includes("zip-up");
  }],
  ["Gym at 8am: workout line, no zip-up hint", () => {
    const r = run({ low: 40, high: 65 }, { gym: 8 });
    return /workout/i.test(text(r)) && !text(r).includes("zip-up");
  }],
  ["Gym at 1pm isn't a morning workout", () => {
    const r = run({ low: 40, high: 65 }, { gym: 13 });
    return !/workout/i.test(text(r)) && text(r).includes("zip-up");
  }],
  ["no calendar access: widget still works, zip-up hint shows", () => {
    const r = run({ low: 40, high: 65 }, { gym: "error" });
    return r.view.headline && r.view.feels.includes("zip-up");
  }],

  // ---------- Times of day ----------
  ["after 10pm: current conditions instead of the day", () => {
    const r = run({ now: 22 });
    return /^\d+° now/.test(r.view.headline) && r.today.afterHours;
  }],
  ["never switches to tomorrow", () => {
    const r = run({ now: 20 });
    return !/tomorrow/i.test(text(r)) && r.today.date === BASE_DAY.date;
  }],
];

let passed = 0;
for (const [name, test] of tests) {
  let ok = false, error = "";
  try { ok = test(); } catch (e) { error = e.message.split("\n").slice(0, 3).join(" "); }
  if (ok) passed++;
  console.log(`${ok ? "✅" : "❌"} ${name}${error ? `  (${error})` : ""}`);
}
console.log(`\n${passed}/${tests.length} passed`);
process.exitCode = passed === tests.length ? 0 : 1;
