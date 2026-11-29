// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-blue; icon-glyph: tshirt;

// DigitalDresser: a home-screen widget that reads the NWS (api.weather.gov)
// hourly forecast and shows how today's weather will feel, with a soft hint
// about what might work. You decide what to wear.
//
// Widget parameter (optional): "lat,lon" to pin a location instead of using GPS,
// e.g. "40.7128,-74.0060".

// =====================================================================
// RULES: every threshold and every message lives here.
// Temperatures are °F. Hours are 24-hour (14 = 2pm).
// In messages, {words} in curly braces get filled in by the widget.
// =====================================================================

const RULES = {

  // ---------- Which hours count ----------
  END_HOUR: 22,       // look from now until this hour (22 = 10pm); after it, show current conditions

  // ---------- How it feels ----------
  COLD_BIAS_F: 0,     // you run cold? treat the weather as this many degrees colder
  WARMING_F: 5,       // feels-like rising this much later today counts as "warming"

  // Soft clothing hints, picked from the AVERAGE feels-like from now until END_HOUR.
  // Read top to bottom: the first row whose "below" is higher than the feels-like wins.
  HINTS: [
    { below: 32,       hint: "coat weather" },
    { below: 45,       hint: "a warm layer might help" },
    { below: 54,       hint: "good sweat set weather" },     // 45-53°
    { below: 65,       hint: "a light layer might help" },
    { below: 72,       hint: "t-shirt weather" },
    { below: 90,       hint: "short sleeve weather" },
    { below: Infinity, hint: "shorts weather" },
  ],

  // Cool morning, warm day: this hint replaces the one above.
  ZIP_UP: {
    morningAtOrBelow: 50,   // coldest feels-like before noon is this or colder...
    dayAtOrAbove: 56,       // ...and the warmest feels-like today is this or warmer
    hint: "a zip-up might help this morning",
  },

  // ---------- Messages ----------
  TEXT: {
    warming:       "Feels like {now}° {when}, warming to {peak}° by {time}",
    steady:        "Feels like {feels}° {rest}",
    range:         "Feels like {low}–{high}°",
    current:       "{temp}° now · {sky}",           // after END_HOUR
    feelsNow:      "Feels like {feels}°",
    rainWindow:    "Rain from {start} to {end}",
    workout:       "Workout this morning · feels like {feels}° at {time}",
    whenMorning:   "this morning",
    whenLater:     "now",
    restMorning:   "all day",
    restAfternoon: "all afternoon",
    restEvening:   "tonight",
    separator:     " · ",                         // between a fact and its hint
  },

  // ---------- Morning workout (Gym calendar) ----------
  GYM_CALENDAR: "Gym",      // calendar name on your phone
  MORNING_BEFORE_HOUR: 12,  // a workout starting before this counts as a morning workout

  // ---------- Cloud cover (future work, off for now) ----------
  // true = cloudy daytime hours feel up to OVERCAST_COOLING_F colder,
  // and the background fades to gray.
  CLOUD_ADJUSTMENTS: false,
  OVERCAST_COOLING_F: 5,
};

// ---------- Plumbing settings (no need to change) ----------

// NWS asks every app to identify itself.
const USER_AGENT = "DigitalDresser/1.0 (personal widget; github.com/MayaVolkov/DigitalDresser)";
const CACHE_MAX_AGE_HOURS = 6;      // how long a saved forecast is usable offline
const POINT_REFRESH_MILES = 1.5;    // look up the NWS grid square again after moving this far

// ---------- Weather ----------

const fm = FileManager.local();
const cacheDir = fm.joinPath(fm.cacheDirectory(), "DigitalDresser");
if (!fm.fileExists(cacheDir)) fm.createDirectory(cacheDir, true);

function readCache(name) {
  const path = fm.joinPath(cacheDir, name);
  if (!fm.fileExists(path)) return null;
  try { return JSON.parse(fm.readString(path)); } catch (e) { return null; }
}

function writeCache(name, value) {
  fm.writeString(fm.joinPath(cacheDir, name), JSON.stringify(value));
}

async function getJSON(url) {
  const req = new Request(url);
  req.headers = { "User-Agent": USER_AGENT, "Accept": "application/geo+json" };
  req.timeoutInterval = 20;
  const json = await req.loadJSON();
  const status = req.response && req.response.statusCode;
  if (status && status >= 400) {
    throw new Error(`NOAA ${status}: ${json.detail || json.title || "request failed"}`);
  }
  return json;
}

function milesBetween(a, b) {
  const rad = d => d * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 3959 * 2 * Math.asin(Math.sqrt(h));
}

// Returns { lat, lon, source, savedAt }. source is "pinned" (widget parameter),
// "gps" (a fresh fix), or "cached" (GPS failed, so this is the last known spot).
async function getCoordinates() {
  const param = (args.widgetParameter || "").trim();
  if (param) {
    const [lat, lon] = param.split(",").map(Number);
    if (isFinite(lat) && isFinite(lon)) return { lat, lon, source: "pinned", savedAt: Date.now() };
  }
  try {
    // 100m accuracy makes iOS get a fresh fix instead of handing back an old one.
    Location.setAccuracyToHundredMeters();
    // Location can hang inside widgets, so don't wait forever.
    const loc = await Promise.race([
      Location.current(),
      new Promise((_, reject) => Timer.schedule(10000, false, () => reject(new Error("timeout")))),
    ]);
    const coords = { lat: loc.latitude, lon: loc.longitude, savedAt: Date.now() };
    writeCache("coords.json", coords);
    console.log(`Location: fresh GPS ${coords.lat.toFixed(3)},${coords.lon.toFixed(3)}`);
    return { ...coords, source: "gps" };
  } catch (e) {
    const cached = readCache("coords.json");
    if (cached) {
      console.log(`Location: GPS failed (${e.message}), using cached spot from ${new Date(cached.savedAt || 0)}`);
      return { ...cached, source: "cached" };
    }
    throw new Error("Couldn't get your location. Allow Scriptable location access, or set the widget parameter to \"lat,lon\".");
  }
}

async function getHourlyForecast({ lat, lon }) {
  // /points tells us which NWS grid square we're in and the nearest town's name.
  // Both are saved together and looked up again once you've moved far enough.
  let point = readCache("point.json");
  if (!point || point.lat == null || !point.gridUrl || milesBetween(point, { lat, lon }) > POINT_REFRESH_MILES) {
    const json = await getJSON(`https://api.weather.gov/points/${lat.toFixed(4)},${lon.toFixed(4)}`);
    const rel = json.properties.relativeLocation.properties;
    point = { lat, lon, hourlyUrl: json.properties.forecastHourly, gridUrl: json.properties.forecastGridData, place: `${rel.city}, ${rel.state}` };
    writeCache("point.json", point);
    console.log(`Grid point updated: ${point.place}`);
  }
  const json = await getJSON(point.hourlyUrl);
  return { place: point.place, lat, lon, periods: json.properties.periods, grid: await getGridHourly(point.gridUrl) };
}

// Hour-by-hour values from the NWS grid data that the hourly forecast leaves out:
// cloud cover (%) as { "<hour start in ms>": value }. Returns {} if it can't be fetched.
async function getGridHourly(gridUrl) {
  const out = {};
  try {
    const json = await getJSON(gridUrl);
    out.skyCover = hourlyValues(json.properties.skyCover);
  } catch (e) {
    console.log(`Grid data unavailable (${e.message}), using forecast wording`);
  }
  return out;
}

function hourlyValues(series) {
  const byHour = {};
  if (!series || !series.values) return byHour;
  const until = Date.now() + 48 * 3600 * 1000;
  for (const v of series.values) {
    // validTime looks like "2026-10-25T12:00:00+00:00/PT2H"
    const [start, dur] = v.validTime.split("/");
    const m = dur.match(/P(?:(\d+)D)?(?:T(?:(\d+)H)?)?/);
    const hours = (Number(m[1] || 0) * 24 + Number(m[2] || 0)) || 1;
    const t0 = Date.parse(start);
    if (t0 > until) break;
    for (let i = 0; i < hours; i++) byHour[t0 + i * 3600 * 1000] = v.value;
  }
  return byHour;
}

async function loadForecast() {
  try {
    const coords = await getCoordinates();
    const forecast = { ...(await getHourlyForecast(coords)), locationSource: coords.source, locationSavedAt: coords.savedAt };
    writeCache("forecast.json", { savedAt: Date.now(), ...forecast });
    return { ...forecast, savedAt: Date.now(), stale: false };
  } catch (err) {
    const cached = readCache("forecast.json");
    if (cached && Date.now() - cached.savedAt < CACHE_MAX_AGE_HOURS * 3600 * 1000) {
      console.log(`Offline (${err.message}), using the forecast saved at ${new Date(cached.savedAt)}`);
      return { ...cached, stale: true };
    }
    throw err;
  }
}

// ---------- Turning hours into today ----------

function parseWindMph(windSpeed) {
  // "10 mph" or "5 to 15 mph" -> the higher number
  const nums = (windSpeed || "").match(/\d+/g);
  return nums ? Math.max(...nums.map(Number)) : 0;
}

function feelsLike(tempF, windMph, humidity) {
  if (tempF <= 50 && windMph > 3) {
    const w = Math.pow(windMph, 0.16);
    return 35.74 + 0.6215 * tempF - 35.75 * w + 0.4275 * tempF * w;
  }
  if (tempF >= 80 && humidity != null) {
    const T = tempF, R = humidity;
    return -42.379 + 2.04901523 * T + 10.14333127 * R - 0.22475541 * T * R
      - 0.00683783 * T * T - 0.05481717 * R * R + 0.00122874 * T * T * R
      + 0.00085282 * T * R * R - 0.00000199 * T * T * R * R;
  }
  return tempF;
}

function toF(temp, unit) {
  return unit === "C" ? temp * 9 / 5 + 32 : temp;
}

// Rough cloud % from the forecast wording, used when the grid data isn't available.
function cloudFromText(text) {
  const t = text.toLowerCase();
  if (/overcast|^cloudy/.test(t)) return 95;
  if (/rain|shower|snow|thunder|drizzle|sleet|fog/.test(t)) return 85;
  if (/mostly cloudy/.test(t)) return 75;
  if (/partly/.test(t)) return 45;
  if (/mostly (sunny|clear)/.test(t)) return 20;
  return 5; // Sunny / Clear
}

// One row per forecast hour.
function toRows(periods, grid = {}) {
  const sky = grid.skyCover || {};
  return periods.map(p => {
    const ms = Date.parse(p.startTime);
    const temp = toF(p.temperature, p.temperatureUnit);
    const wind = parseWindMph(p.windSpeed);
    const rh = p.relativeHumidity ? p.relativeHumidity.value : null;
    const cloud = sky[ms] != null ? sky[ms] : cloudFromText(p.shortForecast || "");
    const overcastCooling = RULES.CLOUD_ADJUSTMENTS && p.isDaytime ? RULES.OVERCAST_COOLING_F * cloud / 100 : 0;
    return {
      ms,
      // startTime is local to the forecast location, e.g. "2026-10-19T13:00:00-06:00",
      // so the date and hour can be read straight out of the string.
      date: p.startTime.slice(0, 10),
      hour: parseInt(p.startTime.slice(11, 13), 10),
      temp,
      feels: feelsLike(temp, wind, rh) - RULES.COLD_BIAS_F - overcastCooling,
      pop: (p.probabilityOfPrecipitation && p.probabilityOfPrecipitation.value) || 0,
      wind,
      sky: p.shortForecast || "",
      cloud,
      isDaytime: p.isDaytime,
    };
  });
}

// Today, from the current hour until END_HOUR.
// If it's already past END_HOUR, `rows` is empty and `now` is the current hour.
function summarizeToday(allRows) {
  const nowMs = Date.now();
  const upcoming = allRows.filter(r => r.ms + 3600 * 1000 > nowMs);
  const now = upcoming[0] || allRows[allRows.length - 1];
  const rows = upcoming.filter(r => r.date === now.date && r.hour < RULES.END_HOUR);
  const use = rows.length ? rows : [now];

  const max = k => Math.max(...use.map(r => r[k]));
  const min = k => Math.min(...use.map(r => r[k]));
  const daylight = use.filter(r => r.isDaytime).length ? use.filter(r => r.isDaytime) : use;
  const has = re => use.some(r => re.test(r.sky.toLowerCase()));

  return {
    date: now.date,
    now,
    rows,
    afterHours: rows.length === 0,
    high: Math.round(max("temp")),
    low: Math.round(min("temp")),
    feelsHigh: Math.round(max("feels")),
    feelsLow: Math.round(min("feels")),
    feelsAvg: Math.round(use.reduce((s, r) => s + r.feels, 0) / use.length),
    pop: max("pop"),
    wind: max("wind"),
    snow: has(/snow|sleet|flurr|ice|wintry/),
    storms: has(/thunder|t-storm/),
    cloudCover: Math.round(daylight.reduce((s, r) => s + r.cloud, 0) / daylight.length),
    rainWindow: findRainWindow(rows),
  };
}

// "2pm", "noon", "midnight"
function formatHour(h) {
  if (h === 12) return "noon";
  if (h === 0 || h === 24) return "midnight";
  return `${h % 12}${h < 12 ? "am" : "pm"}`;
}

// Fill {words} in a message: fill("Feels like {feels}°", { feels: 48 }) -> "Feels like 48°"
function fill(template, values) {
  return template.replace(/\{(\w+)\}/g, (_, k) => values[k] != null ? values[k] : "");
}

// First stretch of 3+ hours in a row where rain is over 50% likely, or null.
function findRainWindow(rows) {
  let run = [];
  for (const r of rows) {
    if (r.pop > 50 && (run.length === 0 || r.hour === run[run.length - 1].hour + 1)) run.push(r);
    else if (run.length >= 3) break;
    else run = r.pop > 50 ? [r] : [];
  }
  if (run.length < 3) return null;
  const start = run[0].hour, end = run[run.length - 1].hour + 1;
  return { start, end, startText: formatHour(start), endText: formatHour(end) };
}

// ---------- How it feels + a soft hint ----------
//
// Returns { fact, hint }, e.g.
//   { fact: "Feels like 50° this morning, warming to 58° by noon", hint: "a light layer might help" }
// The fact always comes first; the hint is optional.

function clothingHint(today, { morningWorkout = false } = {}) {
  const z = RULES.ZIP_UP;
  const morning = today.rows.filter(r => r.hour < 12);
  if (!morningWorkout && morning.length && Math.min(...morning.map(r => r.feels)) <= z.morningAtOrBelow && today.feelsHigh >= z.dayAtOrAbove) {
    return z.hint;
  }
  const band = RULES.HINTS.find(b => today.feelsAvg < b.below);
  return band ? band.hint : null;
}

function feelsFact(today) {
  const T = RULES.TEXT;
  const now = today.now;
  if (today.afterHours) return fill(T.feelsNow, { feels: Math.round(now.feels) });

  const nowFeels = Math.round(now.feels);
  const peak = today.rows.reduce((a, b) => (b.feels > a.feels ? b : a));
  if (Math.round(peak.feels) - nowFeels >= RULES.WARMING_F) {
    return fill(T.warming, {
      now: nowFeels,
      when: now.hour < 12 ? T.whenMorning : T.whenLater,
      peak: Math.round(peak.feels),
      time: formatHour(peak.hour),
    });
  }
  if (today.feelsHigh - today.feelsLow < RULES.WARMING_F) {
    const rest = now.hour < 12 ? T.restMorning : now.hour < 17 ? T.restAfternoon : T.restEvening;
    return fill(T.steady, { feels: today.feelsAvg, rest });
  }
  return fill(T.range, { low: today.feelsLow, high: today.feelsHigh });
}

function feelsLine(today, opts) {
  const hint = clothingHint(today, opts);
  return [feelsFact(today), hint].filter(Boolean).join(RULES.TEXT.separator);
}

// ---------- What the widget says ----------
//
// Everything the widget shows, as plain text:
//   headline   the top line
//   occasion   a line about today's schedule, or null
//   feels      how it feels + a soft hint

function buildView(today, { morningWorkout = false } = {}) {
  const T = RULES.TEXT;
  let headline;
  if (today.afterHours) headline = fill(T.current, { temp: Math.round(today.now.temp), sky: today.now.sky });
  else if (today.rainWindow) headline = fill(T.rainWindow, { start: today.rainWindow.startText, end: today.rainWindow.endText });
  else headline = `${today.low}–${today.high}° today`;

  let occasion = null;
  const nineAM = today.rows.find(r => r.hour === 9);
  if (morningWorkout && nineAM) occasion = fill(T.workout, { feels: Math.round(nineAM.feels), time: "9am" });

  return { headline, occasion, feels: feelsLine(today, { morningWorkout }) };
}

// ---------- Calendar ----------

// Is there a Gym event starting before MORNING_BEFORE_HOUR today?
// If the calendar can't be read, the answer is no and the widget carries on.
async function checkMorningWorkout(today) {
  try {
    const gym = await Calendar.forEventsByTitle(RULES.GYM_CALENDAR);
    const start = new Date(`${today.date}T00:00:00`);   // local midnight, not UTC
    const cutoff = new Date(`${today.date}T00:00:00`);
    cutoff.setHours(RULES.MORNING_BEFORE_HOUR, 0, 0, 0);
    const events = await CalendarEvent.between(start, cutoff, [gym]);
    const morning = events.filter(e => !e.isAllDay && e.startDate >= start && e.startDate < cutoff);
    console.log(`Gym calendar: ${morning.length} morning event(s) on ${today.date}`);
    return morning.length > 0;
  } catch (e) {
    console.log(`Gym calendar unavailable (${e.message})`);
    return false;
  }
}

// ---------- Drawing the widget ----------

const WHITE = Color.white();
const SOFT = new Color("#ffffff", 0.75);

function mixHex(a, b, t) {
  const ch = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return "#" + [0, 1, 2].map(i => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t).toString(16).padStart(2, "0")).join("");
}

// Temperature picks the color; with CLOUD_ADJUSTMENTS on, clouds fade it toward gray.
function backgroundFor(feels, cloudCover = 0) {
  const g = new LinearGradient();
  g.locations = [0, 1];
  const stops =
    feels < 32 ? ["#3a5ba0", "#1e2f5c"] :
    feels < 50 ? ["#4a7bb7", "#2b4a7a"] :
    feels < 65 ? ["#4f9a94", "#2e6460"] :
    feels < 80 ? ["#e0a03a", "#b8672a"] :
                 ["#e0603a", "#a8322a"];
  const gray = ["#6b7480", "#3d444d"];
  const t = RULES.CLOUD_ADJUSTMENTS ? Math.min(1, Math.max(0, (cloudCover - 20) / 80)) * 0.75 : 0;
  g.colors = stops.map((c, i) => new Color(mixHex(c, gray[i], t)));
  return g;
}

function skyEmoji(today) {
  if (today.storms) return "⛈️";
  if (today.snow) return "🌨️";
  if (today.pop >= 50) return "🌧️";
  if (today.cloudCover >= 85) return "☁️";
  if (today.cloudCover >= 60) return "🌥️";
  if (today.pop >= 30) return "🌦️";
  if (today.cloudCover >= 35) return "⛅";
  if (today.cloudCover >= 15) return "🌤️";
  return "☀️";
}

// Text wraps onto extra lines (and shrinks a little) instead of getting cut off.
function addText(parent, str, font, color = WHITE, lines = 2) {
  const t = parent.addText(str);
  t.font = font;
  t.textColor = color;
  t.lineLimit = lines;
  t.minimumScaleFactor = 0.7;
  return t;
}

function timeText(ms) {
  const d = new Date(ms);
  const h = d.getHours() % 12 === 0 ? 12 : d.getHours() % 12;
  return `${h}:${String(d.getMinutes()).padStart(2, "0")}${d.getHours() < 12 ? "am" : "pm"}`;
}

// e.g. "Denver · 4:12pm", "Westminster (last known) · 4:12pm", "Denver · offline since 1:05pm"
function statusText(forecast) {
  const city = (forecast.place || "").split(",")[0];
  const where = forecast.locationSource === "cached" ? `${city} (last known)` : city;
  const when = forecast.stale ? `offline since ${timeText(forecast.savedAt)}` : timeText(forecast.savedAt || Date.now());
  return `${where} · ${when}`;
}

function hourLabel(h) {
  if (h === 0) return "12a";
  if (h === 12) return "12p";
  return h < 12 ? `${h}a` : `${h - 12}p`;
}

function buildWidget(forecast, today, view, family) {
  const w = new ListWidget();
  w.refreshAfterDate = new Date(Date.now() + 60 * 60 * 1000);
  const lines = [view.headline, view.occasion, view.feels].filter(Boolean);

  // Lock screen widgets: plain text, no background.
  if (family === "accessoryInline") {
    w.addText(`${skyEmoji(today)} ${view.headline}`);
    return w;
  }
  if (family === "accessoryRectangular") {
    addText(w, view.headline, Font.semiboldSystemFont(12), WHITE, 2).minimumScaleFactor = 0.5;
    for (const line of lines.slice(1)) addText(w, line, Font.systemFont(11), WHITE, 1).minimumScaleFactor = 0.5;
    return w;
  }
  if (family === "accessoryCircular") {
    w.addSpacer();
    addText(w, skyEmoji(today), Font.systemFont(18)).centerAlignText();
    addText(w, `${Math.round(today.now.temp)}°`, Font.semiboldSystemFont(12)).centerAlignText();
    w.addSpacer();
    return w;
  }

  w.backgroundGradient = backgroundFor(today.feelsAvg, today.cloudCover);
  w.setPadding(12, 14, 12, 14);

  const rain = today.pop >= 20 ? `  💧${today.pop}%` : "";
  const header = `${skyEmoji(today)} ${today.low}°–${today.high}°${rain}`;

  if (family === "small") {
    addText(w, header, Font.mediumSystemFont(11), SOFT, 1);
    w.addSpacer(4);
    addText(w, view.headline, Font.boldSystemFont(13), WHITE, 3);
    if (view.occasion) { w.addSpacer(3); addText(w, view.occasion, Font.semiboldSystemFont(11), WHITE, 2); }
    w.addSpacer();
    addText(w, view.feels, Font.systemFont(10), SOFT, 3);
    if (forecast.stale || forecast.locationSource === "cached") {
      addText(w, statusText(forecast), Font.systemFont(8), SOFT, 1);
    }
    return w;
  }

  // Medium and large: header row with the town and update time on the right.
  const large = family === "large";
  const top = w.addStack();
  top.layoutHorizontally();
  addText(top, `${header}`, Font.mediumSystemFont(11), SOFT, 1);
  top.addSpacer();
  addText(top, statusText(forecast), Font.systemFont(10), SOFT, 1);
  w.addSpacer(large ? 10 : 5);

  addText(w, view.headline, Font.boldSystemFont(large ? 18 : 15), WHITE, 2);
  if (view.occasion) { w.addSpacer(large ? 6 : 3); addText(w, view.occasion, Font.semiboldSystemFont(large ? 15 : 13), WHITE, 2); }
  w.addSpacer(large ? 10 : 3);
  addText(w, view.feels, Font.systemFont(large ? 14 : 12), SOFT, 2);
  w.addSpacer();

  if (large && today.rows.length) {
    const strip = w.addStack();
    strip.layoutHorizontally();
    const picks = today.rows.filter((r, i) => i % 3 === 0).slice(0, 6);
    for (const r of picks) {
      const c = strip.addStack();
      c.layoutVertically();
      c.centerAlignContent();
      addText(c, hourLabel(r.hour), Font.mediumSystemFont(12), SOFT, 1);
      addText(c, `${Math.round(r.temp)}°`, Font.boldSystemFont(16), WHITE, 1);
      addText(c, r.pop >= 20 ? `💧${r.pop}%` : " ", Font.systemFont(10), SOFT, 1);
      strip.addSpacer();
    }
  }
  return w;
}

// Shown when there's no forecast at all (no signal and nothing saved yet).
// The widget itself never shows an error; the reason goes to the Scriptable console,
// and is shown in the preview when you run the script inside the app.
function waitingWidget(message) {
  const w = new ListWidget();
  w.backgroundColor = new Color("#3a3a3c");
  w.setPadding(14, 14, 14, 14);
  addText(w, "DigitalDresser", Font.boldSystemFont(13));
  w.addSpacer(6);
  addText(w, config.runsInWidget ? "Forecast updating…" : message, Font.systemFont(11), SOFT, 5);
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  return w;
}

// ---------- Run ----------

let widget;
try {
  const forecast = await loadForecast();
  const today = summarizeToday(toRows(forecast.periods, forecast.grid));
  const morningWorkout = await checkMorningWorkout(today);
  const view = buildView(today, { morningWorkout });
  widget = buildWidget(forecast, today, view, config.widgetFamily || "medium");
} catch (err) {
  console.error(err.message);
  widget = waitingWidget(err.message);
}

if (config.runsInWidget || config.runsInAccessoryWidget) {
  Script.setWidget(widget);
} else {
  await widget.presentMedium();
}
Script.complete();
