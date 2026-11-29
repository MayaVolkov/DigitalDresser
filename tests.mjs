// Scenario tests for DigitalDresser.
//
//   node tests.mjs
//
// Each test runs the real widget on a made-up day (through testRun.mjs)
// and checks what the widget says.

import { execFileSync } from "child_process";
import { readFileSync } from "fs";

const BASE_DAY = { date: "2026-10-22", now: 8, low: 40, high: 60, temps: null, sky: "Sunny", rain: null, snow: false, wind: 0, windFrom: 0, gust: null, humidity: 40 };

// events: a list like [{ title: "Lift", calendar: "Gym", start: 7 }], or "error" for no calendar access.
// gym: shorthand for one event on the Gym calendar at that hour.
function run(dayChanges, { gym = null, events = [], size = "medium", style = null } = {}) {
  if (gym === "error") events = "error";
  else if (gym != null) events = [...events, { title: "Session", calendar: "Gym", start: gym, end: gym + 1 }];
  const out = execFileSync("node", ["testRun.mjs", "fake", size, "--json"], {
    cwd: new URL(".", import.meta.url).pathname,
    env: {
      ...process.env,
      FAKE_DAY_JSON: JSON.stringify({ ...BASE_DAY, ...dayChanges }),
      FAKE_EVENTS_JSON: JSON.stringify(events),
      FAKE_STYLE: style || "",
    },
    encoding: "utf8",
  });
  const json = out.split("@@JSON")[1];
  if (!json) throw new Error("widget didn't build:\n" + out.trim());
  return JSON.parse(json);
}

function runDemo(scene = "presentation", size = "medium") {
  const out = execFileSync("node", ["testRun.mjs", "demo", scene, size, "--json"], {
    cwd: new URL(".", import.meta.url).pathname, encoding: "utf8",
  });
  return JSON.parse(out.split("@@JSON")[1]);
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
    return /workout|gym/i.test(r.view.occasion) && !text(r).includes("zip-up");
  }],
  ["Gym at 1pm isn't a morning workout", () => {
    const r = run({ low: 40, high: 65 }, { gym: 13 });
    return r.view.morningWorkout === false && text(r).includes("zip-up");
  }],
  ["no calendar access: widget still works, zip-up hint shows", () => {
    const r = run({ low: 40, high: 65 }, { gym: "error" });
    return r.view.headline && r.view.feels.includes("zip-up");
  }],

  // ---------- Feature 3: how the day changes ----------
  // (2026-10-22 in Denver: sunset is 6:11pm)
  ["dry, steady day: 'Steady all day, 58–66°'", () => {
    const r = run({ temps: { 8: 58, 15: 66, 21: 62 } });
    return r.view.headline === "Steady all day, 58–66°";
  }],
  ["a dry day that warms 16° isn't called 'steady'", () => {
    const r = run({ temps: { 8: 44, 15: 60, 21: 58 } });
    return r.view.headline === "Dry all day, 44–60°";
  }],
  ["steady afternoon says 'the rest of the day'", () => {
    const r = run({ now: 14, temps: { 14: 64, 21: 60 } });
    return r.view.headline.startsWith("Steady the rest of the day");
  }],
  ["rain at 2pm: 'Rain after 2pm' on top, no footwear note", () => {
    const r = run({ rain: { from: 14, to: 17, chance: 70 } });
    return r.view.headline === "Rain after 2pm" && !/ugg|soaked|fabric/i.test(text(r));
  }],
  ["rain under 40% doesn't count", () => {
    const r = run({ rain: { from: 14, to: 17, chance: 30 } });
    return !/rain/i.test(r.view.headline);
  }],
  ["rain at 2pm and wind at 11am: rain on top, wind second", () => {
    const r = run({ rain: { from: 14, to: 17, chance: 70 }, wind: 12, windFrom: 11, gust: 30 });
    return r.view.headline === "Rain after 2pm" && r.view.second === "Windy from 11am, gusts to 30 mph";
  }],
  ["55° falling to 41° by 6pm: drop shown around sunset", () => {
    const r = run({ temps: { 8: 55, 14: 55, 18: 41, 21: 38 } });
    return /^Drops to \d\d° after sunset \(6:1\dpm\)$/.test(r.view.headline);
  }],
  ["a cold morning that warms up isn't a 'drop'", () => {
    const r = run({ temps: { 8: 30, 15: 50, 21: 47 } });
    return !r.view.changes.some(c => c.kind === "drop");
  }],
  ["after sunset: drop measured from now", () => {
    const r = run({ now: 19, temps: { 19: 50, 21: 38 } });
    return r.view.headline === "Drops to 38° by 9pm";
  }],
  ["raining now: 'Raining now, clearing by 3pm'", () => {
    return run({ rain: { from: 8, to: 15, chance: 80 } }).view.headline === "Raining now, clearing by 3pm";
  }],
  ["raining all day: 'Raining now through the evening'", () => {
    return run({ rain: { from: 8, to: 24, chance: 80 } }).view.headline === "Raining now through the evening";
  }],
  ["snow later: 'Snow starting around 6pm'", () => {
    return run({ low: 25, high: 32, rain: { from: 18, to: 22, chance: 70 }, snow: true }).view.headline === "Snow starting around 6pm";
  }],
  ["priority: snow beats drop beats wind", () => {
    const r = run({ temps: { 8: 40, 14: 40, 18: 25, 21: 22 }, rain: { from: 19, to: 22, chance: 70 }, snow: true, wind: 18, windFrom: 9 });
    return r.view.changes.map(c => c.kind).join(",") === "snow,drop,wind"
      && r.view.headline.startsWith("Snow") && r.view.second.startsWith("Drops");
  }],
  ["windy without gust data says 'up to'", () => {
    return run({ wind: 20, windFrom: 8 }).view.headline === "Windy now, up to 20 mph";
  }],
  ["small widget shows the headline but no second line", () => {
    const r = run({ rain: { from: 14, to: 17, chance: 70 }, wind: 12, windFrom: 11, gust: 30 }, { size: "small" });
    return r.lines.includes("Rain after 2pm") && !r.lines.some(l => l.includes("Windy"));
  }],

  // ---------- Feature 2: dress for the occasion ----------
  ["'Gym' calendar event at 7am: workout line, zip-up hidden", () => {
    const r = run({ now: 6, low: 40, high: 65 }, { gym: 7 });
    return /^Workout at 7am · /.test(r.view.occasion) && !text(r).includes("zip-up");
  }],
  ["Gym calendar events are always workouts, whatever the title", () => {
    const r = run({ now: 6 }, { events: [{ title: "Wedding cardio", calendar: "Gym", start: 9 }] });
    return r.view.occasion.startsWith("Workout at 9am");
  }],
  ["keywords ignore capitals", () => {
    const r = run({}, { events: [{ title: "MORNING YOGA", start: 10 }] });
    return r.view.occasion.startsWith("Workout at 10am");
  }],
  ["keywords match whole words only ('brunch', 'update')", () => {
    const r = run({}, { events: [{ title: "Brunch", start: 11 }, { title: "Update notes", start: 13 }] });
    return r.view.occasion === null && r.plans.length === 0;
  }],
  ["'Presentation' at 2pm + 'Lift' at 7am: presentation shows", () => {
    const r = run({ now: 6 }, { events: [{ title: "Lift", start: 7 }, { title: "Presentation", start: 14 }] });
    return /^Presentation at 2pm · dressier day, \d+° then$/.test(r.view.occasion);
  }],
  ["...and the morning workout still hides the zip-up hint", () => {
    const r = run({ now: 6, low: 40, high: 65 }, { events: [{ title: "Lift", start: 7 }, { title: "Presentation", start: 14 }] });
    return !text(r).includes("zip-up");
  }],
  ["only one occasion line, formal beats professional beats going out", () => {
    const r = run({}, { events: [
      { title: "Party", start: 19 }, { title: "Interview", start: 10 }, { title: "Graduation ceremony", start: 16 },
    ] });
    const occasionLines = r.lines.filter(l => / at \d+(am|pm)| now · /.test(l));
    return /^(Graduation|Ceremony) at 4pm/.test(r.view.occasion) && occasionLines.length === 1;
  }],
  ["two of the same kind: the earliest one", () => {
    const r = run({}, { events: [{ title: "Concert", start: 20 }, { title: "Dinner", start: 18 }] });
    return r.view.occasion.startsWith("Going out at 6pm");
  }],
  ["raw event titles never appear on the widget", () => {
    for (const size of ["small", "medium", "large"]) {
      const r = run({ now: 6 }, { size, events: [
        { title: "Zorblax presentation", start: 14 }, { title: "Quibb lift", start: 7 }, { title: "Florp party", start: 20 },
      ] });
      if (/zorblax|quibb|florp/i.test(text(r))) return false;
    }
    return true;
  }],
  ["past events are ignored", () => {
    const r = run({ now: 15 }, { events: [{ title: "Interview", start: 9, end: 10 }] });
    return r.view.occasion === null;
  }],
  ["event in progress: 'At the gym now · 45°'", () => {
    const r = run({ temps: { 8: 45, 15: 60 } }, { gym: 8 });
    return r.view.occasion === "At the gym now · 45°";
  }],
  ["all-day events are ignored unless formal", () => {
    const a = run({}, { events: [{ title: "Career fair week", allDay: true }] });
    const b = run({}, { events: [{ title: "Sister's wedding", allDay: true }] });
    return a.view.occasion === null && /^Wedding today · /.test(b.view.occasion);
  }],
  ["half-hour start times show the minutes", () => {
    return run({}, { events: [{ title: "Interview", start: 14.5 }] }).view.occasion.startsWith("Interview at 2:30pm");
  }],
  ["workout that warms up: '42°, warming to 50° after'", () => {
    const r = run({ now: 6, temps: { 6: 38, 9: 50, 15: 60 } }, { events: [{ title: "Session", calendar: "Gym", start: 7, end: 9 }] });
    return r.view.occasion === "Workout at 7am · 42°, warming to 50° after";
  }],
  ["going out at 8pm: 'drops to 42°', and the drop isn't repeated", () => {
    const r = run({ temps: { 8: 55, 15: 58, 20: 42, 21: 40 } }, { events: [{ title: "Dinner", start: 20 }] });
    return r.view.occasion === "Going out at 8pm · drops to 42°" && !r.lines.some(l => l.startsWith("Drops"));
  }],
  ["evening plans set the time of the drop line", () => {
    const r = run({ temps: { 8: 55, 15: 58, 20: 42, 21: 40 } }, { events: [{ title: "Presentation", start: 14 }, { title: "Dinner", start: 20 }] });
    return r.view.occasion.startsWith("Presentation") && r.view.headline === "Drops to 42° by 8pm";
  }],
  ["no matching events: no occasion line", () => {
    const r = run({}, { events: [{ title: "Therapy", start: 15 }, { title: "Babysitting", start: 17 }] });
    return r.view.occasion === null && r.view.headline;
  }],
  ["no calendar access: no occasion line, widget still works", () => {
    const r = run({}, { gym: "error" });
    return r.view.occasion === null && r.view.headline && r.view.feels;
  }],

  // ---------- Demo mode ----------
  ["demo mode is off by default", () => {
    return /DEMO_MODE: false,/.test(readFileSync(new URL("./DigitalDresser.js", import.meta.url), "utf8"));
  }],
  ["demo: rain, drop, and presentation all visible; says 'Demo', not your town", () => {
    const r = runDemo();
    return r.view.headline === "Rain after 2pm" && /^Drops to 40° after sunset/.test(r.view.second)
      && r.view.occasion.startsWith("Presentation at 2pm") && r.view.morningWorkout && text(r).includes("Demo ·");
  }],
  ["demo workout scene: workout line visible", () => {
    const r = runDemo("workout");
    return /^Workout at 7am · \d+°, warming to \d+° after$/.test(r.view.occasion) && r.view.headline === "Rain after 2pm";
  }],

  // ---------- STYLE: "outfit" (my original rules) ----------
  ["style is 'hints' by default", () => {
    return /STYLE: "hints",/.test(readFileSync(new URL("./DigitalDresser.js", import.meta.url), "utf8"));
  }],
  ["outfit: 45-53° gives crewneck/hoodie + sweatpants", () => {
    const o = run({ low: 45, high: 53 }, { style: "outfit" }).view.outfit;
    return o.top === "crewneck or hoodie" && o.bottom === "sweatpants";
  }],
  ["outfit: 51-53° is a sweat set too (not short sleeve + zip up)", () => {
    const o = run({ low: 51, high: 53 }, { style: "outfit" }).view.outfit;
    return o.bottom === "sweatpants";
  }],
  ["outfit: freezing day gives a coat", () => {
    return run({ low: 10, high: 25 }, { style: "outfit" }).view.outfit.outer === "coat";
  }],
  ["outfit: keeps the top line and plans line, and shows each piece", () => {
    const r = run({ low: 40, high: 65, rain: { from: 14, to: 17, chance: 70 } }, { style: "outfit", events: [{ title: "Presentation", start: 14 }] });
    const o = r.view.outfit;
    return r.lines.includes("Rain after 2pm") && r.lines.some(l => l.startsWith("Presentation at 2pm"))
      && text(r).includes(o.top) && text(r).includes(o.shoes) && !text(r).includes(r.view.feels);
  }],
  ["outfit: zip-up tip, unless there's a morning workout", () => {
    const a = run({ low: 40, high: 65 }, { style: "outfit" }).view.outfit.tips.join();
    const b = run({ now: 6, low: 40, high: 65 }, { style: "outfit", gym: 7 }).view.outfit.tips.join();
    return a.includes("zip up") && !b.includes("zip up") && b.includes("workout");
  }],
  ["outfit: going-out plans tonight on a cold Monday give the jacket tip", () => {
    const r = run({ date: "2026-10-26", low: 35, high: 48 }, { style: "outfit", events: [{ title: "Dinner", start: 20 }] });
    return r.view.outfit.tips.join().includes("jacket when you go out");
  }],
  ["outfit: no rain heads-up tip (the top line has it)", () => {
    const r = run({ rain: { from: 14, to: 17, chance: 70 } }, { style: "outfit" });
    return !/heads up/i.test(text(r)) && r.view.headline === "Rain after 2pm";
  }],
  ["outfit: every widget size builds", () => {
    return ["small", "medium", "large"].every(size => run({ low: 40, high: 65 }, { style: "outfit", size, events: [{ title: "Lift", start: 7 }] }).lines.length > 2);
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
