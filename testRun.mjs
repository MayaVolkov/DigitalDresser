// Test DigitalDresser.js on your Mac, without your phone.
//
//   node testRun.mjs          real NOAA weather for LIVE_LOCATION
//   node testRun.mjs fake     the made-up day in FAKE_DAY below
//   node testRun.mjs demo     the widget's own demo mode (add "workout" for the workout scene)
// Add "outfit" to any of these to use STYLE: "outfit", e.g.  node testRun.mjs outfit
//
// Add "small", "medium", or "large" at the end to pick a widget size,
// e.g.  node testRun.mjs fake large   or   node testRun.mjs demo workout small

import fs from "fs";
import os from "os";
import path from "path";

// ---------- Edit these ----------

const LIVE_LOCATION = { lat: 39.7392, lon: -104.9903 }; // Denver

// A made-up day for testing your rules. Temperatures rise from `low`
// at 6am to `high` at 3pm, then cool off in the evening.
const FAKE_DAY = {
  date: "2026-10-22",        // pick a date to test weekday rules (this one is a Thursday)
  now: 8,                    // pretend it's this hour right now (8 = 8am)
  low: 28,
  high: 45,
  temps: null,               // or exact temps for some hours, e.g. { 8: 55, 15: 55, 18: 41 } (filled in between)
  sky: "Cloudy",             // e.g. "Sunny", "Mostly Cloudy", "Light Snow", "Chance Showers And Thunderstorms"
  rain: { from: 14, to: 17, chance: 70 }, // rain from 2pm to 5pm; use null for a dry day
  snow: false,               // true = the rain hours are snow instead
  wind: 0,                   // mph. Above 3 makes cold days feel colder (wind chill)
  windFrom: 0,               // the wind starts at this hour
  gust: null,                // gusts in mph, or null
  humidity: 40,
};

// Pretend calendar for that day. Hours can have halves (14.5 = 2:30pm).
// Use "error" instead of a list to pretend the calendar can't be read.
const FAKE_EVENTS = [
  { title: "Lift", calendar: "Gym", start: 7, end: 8 },
  { title: "Class presentation", calendar: "Classes", start: 14, end: 15 },
];

// tests.mjs passes its own scenario in through these.
if (process.env.FAKE_DAY_JSON) Object.assign(FAKE_DAY, JSON.parse(process.env.FAKE_DAY_JSON));
const fakeEvents = process.env.FAKE_EVENTS_JSON ? JSON.parse(process.env.FAKE_EVENTS_JSON) : FAKE_EVENTS;

// ---------- Test plumbing (no need to edit) ----------

const SIZES = ["small", "medium", "large", "accessoryInline", "accessoryRectangular", "accessoryCircular"];
const words = process.argv.slice(2);
const mode = words.includes("fake") ? "fake" : words.includes("demo") ? "demo" : "live";
const size = words.find(w => SIZES.includes(w)) || "medium";
const scene = words.includes("workout") ? "workout" : "presentation";
const style = words.includes("outfit") || process.env.FAKE_STYLE === "outfit" ? "outfit" : null;
// The made-up day happens in Denver's time zone (-06:00 in summer, -07:00 in winter).
const offsetOn = date => new Intl.DateTimeFormat("en-US", { timeZone: "America/Denver", timeZoneName: "longOffset" })
  .formatToParts(new Date(`${date}T12:00:00Z`)).find(p => p.type === "timeZoneName").value.replace("GMT", "") || "+00:00";
const at = (date, h) => `${date}T${String(h).padStart(2, "0")}:00:00${offsetOn(date)}`;

// Temperature at hour h: exact `temps` if given (filled in between), otherwise the low/high curve.
function tempAt(d, h) {
  if (d.temps) {
    const known = Object.keys(d.temps).map(Number).sort((a, b) => a - b);
    const before = known.filter(k => k <= h).pop(), after = known.find(k => k >= h);
    if (before == null) return d.temps[after];
    if (after == null || after === before) return d.temps[before];
    return d.temps[before] + (d.temps[after] - d.temps[before]) * (h - before) / (after - before);
  }
  return h <= 15
    ? d.low + (d.high - d.low) * (Math.max(h, 6) - 6) / 9
    : d.high - (d.high - d.low) * 0.7 * (h - 15) / 8;
}

function fakePeriods(d) {
  const periods = [];
  for (let h = d.now; h <= 23; h++) {
    const raining = d.rain && h >= d.rain.from && h < d.rain.to;
    const windy = h >= d.windFrom;
    periods.push({
      startTime: at(d.date, h),
      isDaytime: h >= 6 && h < 18,
      temperature: Math.round(tempAt(d, h)),
      temperatureUnit: "F",
      probabilityOfPrecipitation: { value: raining ? d.rain.chance : 0 },
      relativeHumidity: { value: d.humidity },
      windSpeed: `${windy ? d.wind : 0} mph`,
      shortForecast: raining ? (d.snow ? "Snow" : /rain|shower|thunder/i.test(d.sky) ? d.sky : "Rain") : d.sky,
    });
  }
  return periods;
}

function fakeGrid(d) {
  const values = d.gust == null ? [] : [{ validTime: `${at(d.date, d.windFrom)}/PT${24 - d.windFrom}H`, value: d.gust * 1.609 }];
  return { properties: { skyCover: { values: [] }, windGust: { uom: "wmoUnit:km_h-1", values } } };
}

const lines = [];
class FakeText { centerAlignText() {} }
class FakeStack {
  constructor(depth) { this.depth = depth; }
  addText(s) { lines.push("  ".repeat(this.depth) + s); return new FakeText(); }
  addStack() { return new FakeStack(this.depth + 1); }
  addSpacer() {} layoutHorizontally() {} layoutVertically() {}
  topAlignContent() {} centerAlignContent() {} setPadding() {}
}

// In fake mode, pretend the clock says FAKE_DAY.now (plus 10 minutes).
if (mode === "fake") {
  const fakeNow = Date.parse(at(FAKE_DAY.date, FAKE_DAY.now)) + 10 * 60 * 1000;
  Date.now = () => fakeNow;
}

const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), "digitaldresser-"));
Object.assign(globalThis, {
  ListWidget: class extends FakeStack { constructor() { super(0); } async presentMedium() {} },
  LinearGradient: class {},
  Color: class { static white() { return {}; } },
  Font: new Proxy({}, { get: () => () => ({}) }),
  Location: { setAccuracyToThreeKilometers() {}, setAccuracyToHundredMeters() {}, async current() { return { latitude: LIVE_LOCATION.lat, longitude: LIVE_LOCATION.lon }; } },
  Timer: { schedule: (ms, repeat, fn) => setTimeout(fn, ms).unref() },
  FileManager: { local: () => ({
    cacheDirectory: () => cacheDir, joinPath: path.join, fileExists: fs.existsSync,
    createDirectory: p => fs.mkdirSync(p, { recursive: true }),
    readString: p => fs.readFileSync(p, "utf8"), writeString: (p, s) => fs.writeFileSync(p, s),
  }) },
  Request: class {
    constructor(url) { this.url = url; }
    async loadJSON() {
      if (mode === "fake") {
        this.response = { statusCode: 200 };
        if (this.url.includes("/points/")) {
          return { properties: { forecastHourly: "fake-hourly", forecastGridData: "fake-grid", relativeLocation: { properties: { city: "Fake Town", state: "CO" } } } };
        }
        return this.url === "fake-grid" ? fakeGrid(FAKE_DAY) : { properties: { periods: fakePeriods(FAKE_DAY) } };
      }
      const res = await fetch(this.url, { headers: this.headers });
      this.response = { statusCode: res.status };
      return res.json();
    }
  },
  Calendar: {
    async forEvents() {
      if (fakeEvents === "error") throw new Error("no calendar access");
      const names = ["Personal", "Gym", ...fakeEvents.map(e => e.calendar || "Personal")];
      return [...new Set(names)].map(title => ({ title }));
    },
  },
  CalendarEvent: {
    async between(start, end, calendars) {
      const reading = new Set(calendars.map(c => c.title));
      const hourMs = h => Date.parse(at(FAKE_DAY.date, 0)) + h * 3600 * 1000;
      return fakeEvents
        .map(e => ({
          title: e.title,
          calendar: { title: e.calendar || "Personal" },
          isAllDay: !!e.allDay,
          startDate: new Date(hourMs(e.allDay ? 0 : e.start)),
          endDate: new Date(hourMs(e.allDay ? 24 : (e.end != null ? e.end : e.start + 1))),
        }))
        .filter(e => reading.has(e.calendar.title) && e.startDate < end && e.endDate > start);
    },
  },
  args: { widgetParameter: null },
  config: { runsInWidget: true, runsInApp: false, widgetFamily: size },
  Script: { setWidget() {}, complete() {} },
});

// Run the real script, and peek at `today` and `view` on the way through.
let src = fs.readFileSync(new URL("./DigitalDresser.js", import.meta.url), "utf8");
if (style) src = src.replace(/STYLE: "\w+"/, `STYLE: "${style}"`);
if (mode === "demo") src = src.replace(/DEMO_MODE: false/, "DEMO_MODE: true").replace(/DEMO_SCENE: "\w+"/, `DEMO_SCENE: "${scene}"`);
const hook = "const view = buildView(";
if (!src.includes(hook)) throw new Error("testRun.mjs can't find buildView() in DigitalDresser.js");
src = src.replace(/(const view = buildView\([^;]*\);)/, "$1 globalThis.__today = today; globalThis.__view = view; globalThis.__plans = plans;");
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
await new AsyncFunction(src)();

const today = globalThis.__today, view = globalThis.__view;
if (process.argv.includes("--json")) {
  console.log("@@JSON" + JSON.stringify({ today, view, plans: globalThis.__plans, lines }));
  process.exit(0);
}
if (today) {
  const { rows, now, ...summary } = today;
  console.log("\n=== today ===");
  console.log(summary);
  console.log("hours:", rows.map(r => `${r.hour}:${Math.round(r.temp)}°(feels ${Math.round(r.feels)})${r.pop ? "/" + r.pop + "%" : ""}`).join("  "));
}
console.log(`\n=== ${size} widget ===`);
console.log(lines.join("\n"));
