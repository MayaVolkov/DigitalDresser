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

  // ---------- Style ----------
  // "hints"   the research version: weather facts with a soft hint, never a full outfit
  // "outfit"  my original rules: the exact outfit (see chooseOutfit below), under the
  //           same top line and plans line
  STYLE: "hints",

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

  // ---------- How the day changes (the top line) ----------
  // The most important change gets the top line, in this order: snow, rain, drop, wind.
  // A second one shows underneath if there's room.
  PRECIP_CHANCE: 40,        // rain/snow chance (%) at or above this counts
  DROP_F: 10,               // temperature falling this much counts as a big drop...
  DROP_BELOW_F: 45,         // ...or falling below this,
  DROP_BELOW_MIN_F: 5,      //    as long as it falls at least this much
  AFTER_SUNSET_HOURS: 2,    // the drop is measured this long after sunset
  WIND_MPH: 15,             // sustained wind at or above this counts as windy...
  GUST_MPH: 25,             // ...or gusts at or above this
  STEADY_RANGE_F: 10,       // nothing notable and the temperature moves less than this: "Steady"

  // ---------- Messages ----------
  TEXT: {
    // how the day changes
    rainLater:     "Rain after {time}",
    rainNow:       "Raining now, clearing by {time}",
    rainAllDay:    "Raining now through the evening",
    snowLater:     "Snow starting around {time}",
    snowNow:       "Snowing now, clearing by {time}",
    snowAllDay:    "Snowing now through the evening",
    dropSunset:    "Drops to {temp}° after sunset ({sunset})",
    dropBy:        "Drops to {temp}° by {time}",
    windLater:     "Windy from {time}, gusts to {gust} mph",
    windNow:       "Windy now, gusts to {gust} mph",
    windNoGust:    "Windy from {time}, up to {wind} mph",
    windNowNoGust: "Windy now, up to {wind} mph",
    steadyDay:     "Steady all day, {range}",            // {range} is "58–66°", or "58°" if it doesn't move
    steadyLater:   "Steady the rest of the day, {range}",
    steadyEvening: "Steady tonight, {range}",            // from 5pm on
    calm:          "Dry all day, {range}",               // nothing notable, but too big a range for "Steady"
    current:       "{temp}° now · {sky}",           // after END_HOUR

    // how it feels
    warming:       "Feels like {now}° {when}, warming to {peak}° by {time}",
    steady:        "Feels like {feels}° {rest}",
    range:         "Feels like {low}–{high}°",
    feelsNow:      "Feels like {feels}°",

    // your schedule ({weather} is one of the three after these)
    occasion:      "{label} at {time} · {weather}",
    occasionHint:  "{label} at {time} · {hint}, {weather}",
    occasionNow:   "{label} now · {weather}",
    occasionAllDay:"{label} today · {weather}",
    weatherThen:   "{temp}° then",
    weatherWarms:  "{temp}°, warming to {later}° after",
    weatherDrops:  "drops to {temp}°",
    weatherNow:    "{temp}°",

    whenMorning:   "this morning",
    whenLater:     "now",
    restMorning:   "all day",
    restAfternoon: "all afternoon",
    restEvening:   "tonight",
    separator:     " · ",                         // between a fact and its hint
  },

  // ---------- Your schedule ----------
  // Which calendars to read, by the name your iPhone Calendar app shows.
  // null = all of them. Or a list, e.g. ["you@gmail.com", "Gym", "Classes"]
  // (a Google account's main calendar is named after its email address)
  CALENDARS: null,
  GYM_CALENDAR: "Gym",      // everything on this calendar counts as a workout (read even if not listed above)
  MORNING_BEFORE_HOUR: 12,  // a workout starting before this hides the zip-up hint
  EVENING_FROM_HOUR: 17,    // plans starting at or after this are "tonight" (used for the temperature drop)

  // What counts as each kind of plan, highest priority first.
  // Only ONE line shows: the highest kind, and the earliest event of that kind.
  // keywords: a word to look for in the event title -> what the widget says instead.
  //   Matching ignores capitals, and only matches whole words ("run" won't match "brunch").
  //   The event's real title is never shown.
  // hint: an optional soft note, or null.
  OCCASIONS: [
    { kind: "formal", hint: "dressier day", keywords: {
        "funeral": "Funeral", "wedding": "Wedding", "ceremony": "Ceremony", "graduation": "Graduation" } },
    { kind: "professional", hint: "dressier day", keywords: {
        "presentation": "Presentation", "interview": "Interview", "career fair": "Career fair",
        "networking": "Networking", "meeting with": "Meeting" } },
    { kind: "going out", hint: null, keywords: {
        "dinner": "Going out", "party": "Going out", "date": "Going out", "game": "Going out",
        "concert": "Going out", "bar": "Going out" } },
    { kind: "workout", hint: null, nowLabel: "At the gym", keywords: {
        "gym": "Workout", "lift": "Workout", "workout": "Workout", "pilates": "Workout", "yoga": "Workout",
        "run": "Workout", "practice": "Workout", "climb": "Workout" } },
  ],

  // ---------- Demo mode (for screenshots) ----------
  // true = use a made-up day instead of your real weather, calendar, and location:
  //   rain from 2pm, 40° by 6:30pm, a presentation at 2pm, and a workout in the morning.
  // DEMO_SCENE picks which plan the occasion line shows (only one ever shows):
  //   "presentation"  8am, at the gym now, presentation at 2pm (the presentation wins)
  //   "workout"       6:30am, workout at 7am, no presentation
  DEMO_MODE: false,
  DEMO_SCENE: "presentation",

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
// cloud cover (%) and wind gusts (mph), each as { "<hour start in ms>": value }.
// Returns {} if it can't be fetched.
async function getGridHourly(gridUrl) {
  const out = {};
  try {
    const json = await getJSON(gridUrl);
    out.skyCover = hourlyValues(json.properties.skyCover);
    const gust = json.properties.windGust || {};
    const toMph = /km_h/.test(gust.uom || "") ? 0.621371 : 1;
    out.gustMph = {};
    for (const [ms, v] of Object.entries(hourlyValues(gust))) if (v != null) out.gustMph[ms] = Math.round(v * toMph);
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
  if (RULES.DEMO_MODE) return demoForecast();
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
  const gusts = grid.gustMph || {};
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
      utcOffsetMin: offsetMinutes(p.startTime),
      temp,
      feels: feelsLike(temp, wind, rh) - RULES.COLD_BIAS_F - overcastCooling,
      pop: (p.probabilityOfPrecipitation && p.probabilityOfPrecipitation.value) || 0,
      wind,
      gust: gusts[ms] != null ? gusts[ms] : null,
      sky: p.shortForecast || "",
      cloud,
      isDaytime: p.isDaytime,
    };
  });
}

// Today, from the current hour until END_HOUR.
// If it's already past END_HOUR, `rows` is empty and `now` is the current hour.
function summarizeToday(allRows, { lat, lon } = {}) {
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
    upcoming,          // every forecast hour from now on, past END_HOUR too (for late plans)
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
    sunsetMs: lat != null && lon != null ? sunsetMs(now.date, lat, lon) : null,
  };
}

// "2026-10-19T13:00:00-06:00" -> -360
function offsetMinutes(isoTime) {
  const m = isoTime.match(/([+-])(\d\d):(\d\d)$/);
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
}

// Sunset (ms) for a date ("2026-11-28") and place, from the standard sunrise equation.
// Accurate to about a minute. null near the poles when the sun doesn't set.
function sunsetMs(date, lat, lon) {
  const rad = Math.PI / 180;
  const n = Math.round((Date.parse(date + "T12:00:00Z") - Date.UTC(2000, 0, 1, 12)) / 86400000);
  const J = n - lon / 360;
  const M = (357.5291 + 0.98560028 * J) % 360;
  const C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
  const L = (M + C + 180 + 102.9372) % 360;
  const transit = J + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad);
  const dec = Math.asin(Math.sin(L * rad) * Math.sin(23.44 * rad));
  const cosW = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec));
  if (cosW < -1 || cosW > 1) return null;
  return Date.UTC(2000, 0, 1, 12) + (transit + Math.acos(cosW) / rad / 360) * 86400000;
}

// "2pm", "noon", "midnight"
function formatHour(h) {
  if (h === 12) return "noon";
  if (h === 0 || h === 24) return "midnight";
  return `${h % 12}${h < 12 ? "am" : "pm"}`;
}

// A moment in the forecast's own time zone: "4:37pm", or "2pm" on the hour.
function clockText(ms, utcOffsetMin) {
  const d = new Date(ms + utcOffsetMin * 60 * 1000);   // shift, then read as UTC
  const h = d.getUTCHours(), m = d.getUTCMinutes();
  if (m === 0) return formatHour(h);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")}${h < 12 ? "am" : "pm"}`;
}

// Fill {words} in a message: fill("Feels like {feels}°", { feels: 48 }) -> "Feels like 48°"
function fill(template, values) {
  return template.replace(/\{(\w+)\}/g, (_, k) => values[k] != null ? values[k] : "");
}

// ---------- How the day changes ----------
//
// Returns the notable changes from now until END_HOUR, most important first:
//   [{ kind: "rain", text: "Rain after 2pm" }, { kind: "drop", text: "Drops to 38° after sunset (4:37pm)" }]
// The first row is the current hour, so a change "this hour" reads as "now".
// eveningEventMs: if you have plans tonight, measure the drop at that time instead.

const PRIORITY = ["snow", "rain", "drop", "wind"];

function dayChanges(today, { eveningEventMs = null } = {}) {
  const T = RULES.TEXT;
  const rows = today.rows;
  if (!rows.length) return [];
  const changes = [];
  const isSnow = r => /snow|sleet|flurr|ice|wintry/i.test(r.sky);
  const wet = r => r.pop >= RULES.PRECIP_CHANCE;

  // Rain and snow
  for (const kind of ["snow", "rain"]) {
    const i = rows.findIndex(r => wet(r) && (kind === "snow") === isSnow(r));
    if (i < 0) continue;
    if (i === 0) {
      const clears = rows.find(r => !wet(r));
      const text = clears
        ? fill(kind === "snow" ? T.snowNow : T.rainNow, { time: formatHour(clears.hour) })
        : (kind === "snow" ? T.snowAllDay : T.rainAllDay);
      changes.push({ kind, hour: rows[0].hour, text });
    } else {
      changes.push({ kind, hour: rows[i].hour, text: fill(kind === "snow" ? T.snowLater : T.rainLater, { time: formatHour(rows[i].hour) }) });
    }
  }

  // Big temperature drop, measured around sunset (or at tonight's plans)
  const drop = findDrop(today, eveningEventMs);
  if (drop) changes.push(drop);

  // Wind
  const windy = r => r.wind >= RULES.WIND_MPH || (r.gust != null && r.gust >= RULES.GUST_MPH);
  const w = rows.findIndex(windy);
  if (w >= 0) {
    const later = rows.slice(w);
    const gust = Math.max(...later.map(r => r.gust || 0));
    const wind = Math.max(...later.map(r => r.wind));
    const values = { time: formatHour(rows[w].hour), gust, wind };
    const text = gust > wind
      ? fill(w === 0 ? T.windNow : T.windLater, values)
      : fill(w === 0 ? T.windNowNoGust : T.windNoGust, values);
    changes.push({ kind: "wind", hour: rows[w].hour, text });
  }

  return changes.sort((a, b) => PRIORITY.indexOf(a.kind) - PRIORITY.indexOf(b.kind));
}

// Compares the warmest temperature before sunset with the temperature
// AFTER_SUNSET_HOURS after it (or at the start of tonight's plans).
// After sunset, compares now with the coldest hour left today.
function findDrop(today, eveningEventMs) {
  const T = RULES.TEXT;
  const rows = today.rows;
  const offset = rows[0].utcOffsetMin;
  const sunset = today.sunsetMs;
  const hourOf = ms => rows.slice().reverse().find(r => r.ms <= ms);   // the row covering that moment

  let from, to, text;
  if (sunset && Date.now() < sunset) {
    const before = rows.filter(r => r.ms < sunset);
    from = Math.max(...before.map(r => r.temp));
    const target = eveningEventMs && eveningEventMs > sunset ? eveningEventMs : sunset + RULES.AFTER_SUNSET_HOURS * 3600 * 1000;
    const row = hourOf(target) || rows[rows.length - 1];
    if (row.ms < sunset) return null;   // END_HOUR comes before sunset
    to = row.temp;
    text = eveningEventMs && eveningEventMs > sunset
      ? fill(T.dropBy, { temp: Math.round(to), time: clockText(eveningEventMs, offset) })
      : fill(T.dropSunset, { temp: Math.round(to), sunset: clockText(sunset, offset) });
    return isBigDrop(from, to) ? { kind: "drop", hour: row.hour, text } : null;
  }
  from = rows[0].temp;
  const coldest = rows.reduce((a, b) => (b.temp < a.temp ? b : a));
  to = coldest.temp;
  text = fill(T.dropBy, { temp: Math.round(to), time: formatHour(coldest.hour) });
  return isBigDrop(from, to) ? { kind: "drop", hour: coldest.hour, text } : null;
}

function isBigDrop(from, to) {
  const fall = from - to;
  return fall >= RULES.DROP_F || (from >= RULES.DROP_BELOW_F && to < RULES.DROP_BELOW_F && fall >= RULES.DROP_BELOW_MIN_F);
}

// Top line when nothing notable happens.
function steadyText(today) {
  const T = RULES.TEXT;
  const h = today.now.hour;
  const range = rangeText(today.low, today.high);
  if (today.high - today.low >= RULES.STEADY_RANGE_F) return fill(T.calm, { range });
  return fill(h < 12 ? T.steadyDay : h < 17 ? T.steadyLater : T.steadyEvening, { range });
}

// "58–66°", or "58°" when both ends are the same
function rangeText(low, high) {
  return low === high ? `${low}°` : `${low}–${high}°`;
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
//   headline   the top line: the most important change today
//   occasion   a line about today's schedule, or null
//   second     the next most important change, or null
//   feels      how it feels + a soft hint

function buildView(today, plans = []) {
  const T = RULES.TEXT;
  const nowMs = Date.now();
  const offset = today.now.utcOffsetMin;
  const upcoming = plans.filter(p => p.endMs > nowMs);   // ignore plans that are over

  const morningWorkout = upcoming.some(p => p.kind === "workout" && !p.allDay && localHour(p.startMs, offset) < RULES.MORNING_BEFORE_HOUR);
  const evening = upcoming.find(p => !p.allDay && localHour(p.startMs, offset) >= RULES.EVENING_FROM_HOUR);
  let changes = dayChanges(today, { eveningEventMs: evening ? evening.startMs : null });

  let occasion = null;
  const pick = pickOccasion(upcoming);
  if (pick) {
    const o = occasionText(pick, today, nowMs);
    occasion = o.text;
    // "Going out at 8pm · drops to 42°" already says it, so don't repeat the drop.
    if (o.drops && pick === evening) changes = changes.filter(c => c.kind !== "drop");
  }

  let headline;
  if (today.afterHours) headline = fill(T.current, { temp: Math.round(today.now.temp), sky: today.now.sky });
  else if (changes.length) headline = changes[0].text;
  else headline = steadyText(today);

  const view = { headline, occasion, second: changes[1] ? changes[1].text : null, feels: feelsLine(today, { morningWorkout }), changes, morningWorkout };
  if (RULES.STYLE === "outfit") {
    const goingOutTonight = upcoming.some(p => p.kind === "going out" && !p.allDay && localHour(p.startMs, offset) >= RULES.EVENING_FROM_HOUR);
    view.outfit = chooseOutfit(outfitDay(today, { morningWorkout, goingOutTonight }));
  }
  return view;
}

// ---------- MY OUTFIT RULES (STYLE: "outfit") ----------
//
// My original rules from before the research, with three changes:
//   - they look at now until END_HOUR, and never switch to tomorrow
//   - rule C covers lows up to 53, so a 51-53° day is a sweat set
//   - rain, workouts, and going out also come from the top line and your calendar
//
// What `day` contains (temperatures in °F; "feels" includes wind chill / heat index):
//   day.high / day.low            warmest / coldest temp
//   day.feelsHigh / day.feelsLow  warmest / coldest feels-like
//   day.pop         highest chance of rain/snow, 0-100
//   day.wind        strongest wind, mph
//   day.snow        true if snow/sleet/ice is mentioned
//   day.cloudy      true if cloud cover is 60%+       day.overcast  true if 70%+
//   day.sunny       true if at least a third of daylight hours are 30% cloud or less
//   day.rows        hour by hour: [{ hour: 7, temp, feels, pop, wind, sky, cloud }, ...]
//   day.evening     the same, for 8pm to midnight
//   day.weekday     "Monday", "Tuesday", ...
//   day.gymMorning  true if there's a workout before noon on your calendar
//   day.goingOut    true if there are going-out plans tonight, or it's a GOING_OUT_DAYS day
//
// Returns { top, bottom, shoes, outer, extras: [{ e, t }], tips: [...], emojis }.

const GOING_OUT_DAYS = ["Thursday", "Friday", "Saturday"];

function outfitDay(today, { morningWorkout, goingOutTonight }) {
  const rows = today.rows.length ? today.rows : [today.now];
  const daylight = rows.filter(r => r.isDaytime).length ? rows.filter(r => r.isDaytime) : rows;
  const weekday = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][new Date(today.date + "T12:00:00").getDay()];
  return {
    high: today.high, low: today.low, feelsHigh: today.feelsHigh, feelsLow: today.feelsLow,
    pop: today.pop, wind: today.wind, snow: today.snow, storms: today.storms,
    cloudCover: today.cloudCover, cloudy: today.cloudCover >= 60, overcast: today.cloudCover >= 70,
    sunny: daylight.filter(r => r.cloud <= 30).length >= Math.max(2, daylight.length / 3),
    rows,
    evening: today.upcoming.filter(r => r.date === today.date && r.hour >= 20),
    weekday,
    gymMorning: morningWorkout,
    goingOut: goingOutTonight || GOING_OUT_DAYS.includes(weekday),
  };
}

function chooseOutfit(day) {

  const outfit = {
    top: "T-shirt",
    bottom: "Jeans",
    outer: null,
    extras: [],
    tips: [],
    emojis: "👕👖",
    shoes: "sneakers",
  };

//Base outfit A conditions
  if(day.feelsHigh < 32){
    outfit.top = "A long sleeve and sweatshirt"
    outfit.bottom = "jeans or sweatpants"
    outfit.outer = "coat"
    outfit.shoes = "sneakers, boots, or clogs - no flip flops!"
    outfit.extras.push({ e:"🧣" , t: "scarf"})
    if(day.pop >= 50){
      outfit.shoes = "sneakers or boots"
    }
    outfit.emojis = "🧶👖🧥🥾🧣"

  }
//Base outfit B conditions
  else if((day.feelsHigh >= 32 && day.feelsHigh <= 50) && (day.pop >= 50 || day.cloudy)){
    outfit.top ="sweatset"
    outfit.bottom = null
    outfit.shoes = "birks or clogs"
    outfit.emojis = "☁️🛋️☕"
    if (day.pop >= 50){
      outfit.shoes = "sneakers or boots"
      outfit.emojis += "☂️"
    }
  }
//Base outfit C conditions (sweat set weather; lows up to 53 so 51-53° days land here)
  else if ((day.feelsLow >= 30 && day.feelsLow <= 53) && day.feelsHigh <= 55){
    outfit.top = "crewneck or hoodie"
    outfit.bottom = "sweatpants"
    outfit.shoes = "sneakers"
    outfit.emojis = "🍂🧸☕👟🍁"
  }

// Base outfit D conditions
  else if((day.feelsLow <= 50) && (day.feelsHigh >= 56 && day.feelsHigh <= 71)){
    outfit.top = "tank top or t-shirt"
    outfit.bottom = "jeans or leggings"
    outfit.shoes = "sneakers"
    if (!day.gymMorning) outfit.tips.push("grab a zip up for the morning")
    outfit.emojis = "🌤️🧋👖👟🌼"
  }

// Base oufti E conditions:
  else if ((day.feelsLow >= 50) && (day.feelsHigh <= 71)){
    outfit.top = "short sleeve top and zip up"
    outfit.bottom = "jeans or leggings"
    outfit.shoes = "sneakers or flip flops"
    outfit.emojis = "🌷🧃🌿😌👟"
  }

// Base outfit F conditions:
  else if ((day.feelsHigh >= 72) && (day.feelsHigh <= 89)){
    outfit.top = "short sleeve"
    outfit.bottom = "jeans"
    outfit.shoes = "sneakers or flip flops"
    outfit.emojis = "🌞🧃🛼🌼✨"
  }
// Base outfit G conditions:
  else if (day.feelsHigh >= 90){
    outfit.top = "oversized t shirt"
    outfit.bottom = "athletic shorts"
    if(day.cloudy){
      outfit.bottom = "shorts or jeans"
    }
    outfit.shoes = "flip flops"
    outfit.emojis = "🥵🌊🍹🩴☀️"
  }

//Base outfit H conditions:
  else if((day.feelsLow <= 30 )&& (day.feelsHigh >= 32 && (day.feelsHigh <= 55))){
    outfit.top = "long sleeve and jacket or t-shirt and hoodie"
    outfit.bottom = "jeans, sweatpants, or leggings"
    outfit.shoes = "sneakers, boots, or clogs"
    outfit.emojis = "🥶🧥☕👖🌬️"
  };

// no flip flops on overcast days, and no sun emojis when it isn't sunny
  if (day.overcast) {
    outfit.shoes = outfit.shoes.replace(" or flip flops", "").replace("flip flops", "sneakers");
  }
  if (!day.sunny) outfit.emojis = outfit.emojis.replace(/☀️|🌞/g, "☁️");

// adjustments on top of base conditions
// if theres 50% chance of rain during "out" hours
  if (day.pop >= 50){
    outfit.extras.push({e: "☂️" , t:"umbrella"})
    if(day.feelsHigh < 60){
      outfit.shoes = "sneakers or boots"
    }
    else if (day.feelsHigh >= 60){
      outfit.shoes = "sneakers"
    };
  }

// if its snowing
  if (day.snow) {
    if (day.feelsHigh >= 25) {
      outfit.shoes = "sneakers or boots";
    } else {
      outfit.shoes = "boots";
      outfit.outer = "coat";
    }
  }

// (the rain heads-up tip is now the top line: "Rain after 2pm")

// if sunny outside
  if(day.sunny){
    outfit.tips.push("make sure to bring sunglasses!");
  };

// jacket count:
  // 1. count the reasons
  let jacketReasons = 0;
  if (day.wind >= 20) jacketReasons +=1;
  if(day.pop >= 50) jacketReasons +=1;
  if (day.feelsHigh < 50) jacketReasons +=1;
// 2. decide if needs jacket or coat
 if (jacketReasons >= 2) {
  outfit.outer = "coat";
} else if (day.wind >= 20) {
  outfit.outer = "jacket";
}

// time rules:
//morning workout
// 1. find the 9am hour
const nineAM = day.rows.find(r => r.hour === 9);
// 2. check that it exists
if (day.gymMorning && nineAM && nineAM.feels < 50) {
  outfit.tips.push("add sweatpants and hoodie for your workout in the morning");
} else if (day.gymMorning && nineAM && nineAM.feels >= 50 && nineAM.feels <= 70) {
  outfit.tips.push("add hoodie for your workout in the morning");
}
//going out (plans tonight on your calendar, or a Thursday-Saturday)
if(day.goingOut && day.evening.length > 0 && (day.evening.every(r => r.feels <= 50))){
  outfit.tips.push("bring a jacket when you go out!")
}

  return outfit;
}

// ---------- Your schedule ----------
//
// Reads today's events and turns the ones that match OCCASIONS into plans:
//   { kind: "professional", label: "Presentation", startMs, endMs, allDay, hint, nowLabel }
// Event titles are only used for keyword matching here. They're never shown or saved.
// If the calendar can't be read, there are no plans and the widget carries on.

async function readSchedule(today) {
  const offset = today.now.utcOffsetMin;
  const dayStart = Date.parse(`${today.date}T00:00:00Z`) - offset * 60 * 1000;   // midnight, forecast time zone
  if (RULES.DEMO_MODE) return demoEvents().map(categorize).filter(Boolean).sort((a, b) => a.startMs - b.startMs);
  try {
    const all = await Calendar.forEvents();
    const wanted = all.filter(c => !RULES.CALENDARS || RULES.CALENDARS.includes(c.title) || c.title === RULES.GYM_CALENDAR);
    if (config.runsInApp) logCalendars(all, wanted);
    if (!wanted.length) return [];
    const events = await CalendarEvent.between(new Date(dayStart), new Date(dayStart + 24 * 3600 * 1000), wanted);
    const plans = events.map(categorize).filter(Boolean).sort((a, b) => a.startMs - b.startMs);
    console.log(`Calendar: ${events.length} event(s) today, ${plans.length} matched a kind of plan`);
    return plans;
  } catch (e) {
    console.log(`Calendar unavailable (${e.message}); carrying on without it`);
    return [];
  }
}

// When you run the script in the Scriptable app, list which calendars it can see.
function logCalendars(all, wanted) {
  console.log(`Calendars on this phone: ${all.map(c => c.title).join(", ") || "(none)"}`);
  console.log(`Reading: ${wanted.map(c => c.title).join(", ") || "(none)"}`);
  if (!all.some(c => c.title === RULES.GYM_CALENDAR)) {
    console.log(`No calendar named "${RULES.GYM_CALENDAR}" found. Workouts will still match by keyword.`);
  }
}

function categorize(event) {
  const title = event.title || "";
  const onGym = event.calendar && event.calendar.title === RULES.GYM_CALENDAR;
  for (const occ of RULES.OCCASIONS) {
    let label = null;
    if (onGym) {
      if (occ.kind !== "workout") continue;            // Gym calendar = always a workout
      label = Object.values(occ.keywords)[0] || "Workout";
    } else {
      const word = Object.keys(occ.keywords).find(k => hasWord(title, k));
      if (!word) continue;
      label = occ.keywords[word];
    }
    if (event.isAllDay && occ.kind !== "formal") return null;  // all-day events only count if formal
    return {
      kind: occ.kind, label, hint: occ.hint, nowLabel: occ.nowLabel || label,
      startMs: event.startDate.getTime(), endMs: event.endDate.getTime(), allDay: !!event.isAllDay,
    };
  }
  return null;
}

// Whole-word, ignoring capitals: hasWord("Morning Run club", "run") is true, hasWord("Brunch", "run") is false.
function hasWord(text, word) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(text);
}

// The highest-priority kind of plan, and the earliest one of that kind.
function pickOccasion(plans) {
  const rank = p => RULES.OCCASIONS.findIndex(o => o.kind === p.kind);
  return plans.slice().sort((a, b) => rank(a) - rank(b) || a.startMs - b.startMs)[0] || null;
}

function localHour(ms, utcOffsetMin) {
  return new Date(ms + utcOffsetMin * 60 * 1000).getUTCHours();
}

// The forecast hour covering a moment (the current hour if it's in the past).
function weatherAt(today, ms) {
  const hours = today.upcoming.length ? today.upcoming : [today.now];
  return hours.slice().reverse().find(r => r.ms <= ms) || hours[0];
}

// "Presentation at 2pm · dressier day, 61° then", "At the gym now · 45°", ...
// Returns { text, drops } where drops says whether it mentions a temperature drop.
function occasionText(plan, today, nowMs) {
  const T = RULES.TEXT;
  const offset = today.now.utcOffsetMin;
  if (plan.allDay) {
    return { text: fill(T.occasionAllDay, { label: plan.label, weather: rangeText(today.low, today.high) }), drops: false };
  }
  if (plan.startMs <= nowMs) {
    const weather = fill(T.weatherNow, { temp: Math.round(today.now.temp) });
    return { text: fill(T.occasionNow, { label: plan.nowLabel, weather }), drops: false };
  }

  const then = weatherAt(today, plan.startMs);
  const temp = Math.round(then.temp);
  const before = today.upcoming.filter(r => r.ms <= plan.startMs);
  const warmestBefore = Math.max(...before.map(r => r.temp));
  let weather, drops = false;
  if (plan.kind === "workout" && weatherAt(today, plan.endMs).temp - then.temp >= RULES.WARMING_F) {
    weather = fill(T.weatherWarms, { temp, later: Math.round(weatherAt(today, plan.endMs).temp) });
  } else if (isBigDrop(warmestBefore, then.temp)) {
    weather = fill(T.weatherDrops, { temp });
    drops = true;
  } else {
    weather = fill(T.weatherThen, { temp });
  }
  const values = { label: plan.label, time: clockText(plan.startMs, offset), hint: plan.hint, weather };
  return { text: fill(plan.hint ? T.occasionHint : T.occasion, values), drops };
}

// ---------- Demo mode ----------
//
// A made-up day (today's date, in Denver) for screenshots. Nothing is fetched,
// your real calendar isn't read, and the widget says "Demo" instead of your town.

const DEMO = {
  lat: 39.7392, lon: -104.9903,
  nowHour: { presentation: 8, workout: 6.5 },
  //       6am                                    noon                                  6pm
  temps: [36, 38, 41, 44, 47, 50, 53, 55, 54, 52, 50, 45, 40, 38, 37, 36, 35, 34],   // 6am to 11pm
  rainFrom: 14, rainTo: 17, rainChance: 70,
  events: {
    presentation: [
      { title: "Morning lift", calendar: "Gym", start: 7, end: 9 },
      { title: "Presentation", calendar: "Classes", start: 14, end: 15 },
    ],
    workout: [
      { title: "Morning lift", calendar: "Gym", start: 7, end: 9 },
    ],
  },
};

function demoClock() {
  const d = new Date();
  const offsetMin = -d.getTimezoneOffset();
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const sign = offsetMin < 0 ? "-" : "+";
  const offset = `${sign}${String(Math.floor(Math.abs(offsetMin) / 60)).padStart(2, "0")}:${String(Math.abs(offsetMin) % 60).padStart(2, "0")}`;
  const midnight = Date.parse(`${date}T00:00:00${offset}`);
  return { date, offset, at: hour => midnight + hour * 3600 * 1000 };
}

function demoForecast() {
  const { date, offset, at } = demoClock();
  // Freeze the clock at the scene's time so the screenshot is the same whenever you take it.
  const frozen = at(DEMO.nowHour[RULES.DEMO_SCENE] || 8);
  Date.now = () => frozen;
  const periods = DEMO.temps.map((temperature, i) => {
    const h = 6 + i;
    const raining = h >= DEMO.rainFrom && h < DEMO.rainTo;
    return {
      startTime: `${date}T${String(h).padStart(2, "0")}:00:00${offset}`,
      isDaytime: h >= 6 && h < 17,
      temperature, temperatureUnit: "F",
      probabilityOfPrecipitation: { value: raining ? DEMO.rainChance : 5 },
      relativeHumidity: { value: 55 },
      windSpeed: "8 mph",
      shortForecast: raining ? "Rain Showers" : h < DEMO.rainFrom ? "Partly Sunny" : "Mostly Cloudy",
    };
  });
  return { place: "Demo", lat: DEMO.lat, lon: DEMO.lon, periods, grid: {}, locationSource: "pinned", savedAt: frozen, stale: false };
}

function demoEvents() {
  const { at } = demoClock();
  return (DEMO.events[RULES.DEMO_SCENE] || DEMO.events.presentation).map(e => ({
    title: e.title, calendar: { title: e.calendar }, isAllDay: false,
    startDate: new Date(at(e.start)), endDate: new Date(at(e.end)),
  }));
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

  // STYLE "outfit": each outfit piece, plus extras and tips, instead of the hint line.
  const o = view.outfit;
  const pieces = o ? [o.top, o.bottom, o.shoes, o.outer].filter(Boolean) : null;
  const notes = o ? [...o.extras.map(x => x.t), ...o.tips].join(" · ") : "";

  // Lock screen widgets: plain text, no background.
  if (family === "accessoryInline") {
    w.addText(`${skyEmoji(today)} ${view.headline}`);
    return w;
  }
  if (family === "accessoryRectangular") {
    addText(w, view.headline, Font.semiboldSystemFont(12), WHITE, 2).minimumScaleFactor = 0.5;
    const rest = pieces ? [pieces.slice(0, 2).join(" · "), pieces.slice(2).join(" · ")].filter(Boolean) : lines.slice(1);
    for (const line of rest) addText(w, line, Font.systemFont(11), WHITE, 1).minimumScaleFactor = 0.5;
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
  const header = `${skyEmoji(today)} ${rangeText(today.low, today.high)}${rain}`;

  if (family === "small" && pieces) {
    addText(w, header, Font.mediumSystemFont(11), SOFT, 1);
    w.addSpacer(3);
    addText(w, view.headline, Font.boldSystemFont(12), WHITE, 2);
    w.addSpacer(4);
    for (const p of pieces) addText(w, p, Font.semiboldSystemFont(11), WHITE, 2);
    w.addSpacer();
    return w;
  }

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

  if (pieces && !large) {
    // Medium, outfit style: no room for the second change, so the outfit gets two lines.
    addText(w, view.headline, Font.boldSystemFont(14), WHITE, 1);
    if (view.occasion) { w.addSpacer(2); addText(w, view.occasion, Font.semiboldSystemFont(12), WHITE, 1); }
    w.addSpacer(4);
    addText(w, pieces.slice(0, 2).join(" · "), Font.semiboldSystemFont(13), WHITE, 2);
    if (pieces.length > 2) addText(w, pieces.slice(2).join(" · "), Font.semiboldSystemFont(13), WHITE, 2);
    if (notes) { w.addSpacer(2); addText(w, notes, Font.systemFont(10), SOFT, 2).minimumScaleFactor = 0.6; }
    w.addSpacer();
    return w;
  }

  addText(w, view.headline, Font.boldSystemFont(large ? 18 : 15), WHITE, 2);
  if (view.occasion) { w.addSpacer(large ? 6 : 3); addText(w, view.occasion, Font.semiboldSystemFont(large ? 15 : 13), WHITE, 2); }
  if (view.second) { w.addSpacer(large ? 6 : 2); addText(w, view.second, Font.mediumSystemFont(large ? 15 : 12), WHITE, 1); }
  w.addSpacer(large ? 10 : 3);
  if (pieces) {
    // Large, outfit style: one line per piece, then extras and tips.
    for (const p of pieces) addText(w, p, Font.semiboldSystemFont(15), WHITE, 2);
    if (notes) { w.addSpacer(6); addText(w, notes, Font.systemFont(13), SOFT, 3); }
  } else {
    addText(w, view.feels, Font.systemFont(large ? 14 : 12), SOFT, 2);
  }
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
  const today = summarizeToday(toRows(forecast.periods, forecast.grid), forecast);
  const plans = await readSchedule(today);
  const view = buildView(today, plans);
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
