# DigitalDresser

An iPhone home-screen widget that shows how today's weather will change and feel, and what's on my schedule, with a soft hint about what might work. It gives the information behind the choice. The final say is mine.

It runs in [Scriptable](https://scriptable.app) (free, JavaScript) and uses the National Weather Service's free [api.weather.gov](https://www.weather.gov/documentation/services-web-api) hourly forecast, so it works anywhere in the US and needs no API key.

## What it shows

```
🌧️ 36–55°  💧70%                    Denver · 8:00am
Rain after 2pm                                 ← the most important change today
Presentation at 2pm · dressier day, 54° then   ← today's plans, with the weather then
Drops to 40° after sunset (4:37pm)             ← the next change, if there's room
Feels like 36° this morning, warming to 55° by 1pm · a warm layer might help
```

- **Top line: how the day changes.** It looks from now until 10pm for snow, rain, a big temperature drop, and wind, in that order of importance, and shows the time each one starts. The drop is measured around sunset. On a calm day it says something like "Steady all day, 58–66°".
- **Your plans.** It reads today's events from your calendars and recognizes workouts, professional events (presentations, interviews), formal events (weddings, funerals) and going out (dinner, parties). It shows one line, with the time and the temperature then. Event titles are never shown.
- **How it feels.** The feels-like temperature and when it changes, plus one optional hint ("good sweat set weather"). It never gives a full outfit and never says "wear" or "bring".

After 10pm it shows current conditions. If it can't get a forecast, it shows the last saved one. Errors never appear on the widget itself.

## Files

| File | What it is |
|---|---|
| `DigitalDresser.js` | The widget. Every threshold and message is in the `RULES` section at the top |
| `dresserRules.txt` | The rules in plain English |
| `testRun.mjs` | Runs the widget on a Mac with Node, using live weather, a made-up day, or demo mode |
| `tests.mjs` | Scenario tests (run with `node tests.mjs`) |

## Install on your iPhone

1. Install **Scriptable** from the App Store and open it once, with iCloud Drive on.
2. Copy `DigitalDresser.js` into **iCloud Drive → Scriptable** on your Mac. Or create a new script in Scriptable and paste in the code.
3. Run it once in Scriptable and allow location access ("While Using the App or Widgets") and calendar access.
4. Add a Scriptable widget to your home screen (small, medium, large or lock screen), then edit it and pick **DigitalDresser** as the script.

To use a fixed location instead of GPS, set the widget's **Parameter** to `lat,lon`, e.g. `39.7392,-104.9903`.

### Google Calendar

Scriptable reads whatever calendars the iPhone's Calendar app shows, so Google calendars work once they're on the phone:

1. **Settings → Apps → Calendar → Calendar Accounts → Add Account → Google**, and turn **Calendars** on.
2. Extra Google calendars (like "Gym") may not sync to the iPhone on their own. On a computer, go to [calendar.google.com/calendar/syncselect](https://calendar.google.com/calendar/syncselect), tick each calendar you want, and save.
3. Open the iPhone Calendar app and tap **Calendars** at the bottom to check they're listed.
4. Run the script in Scriptable. The log at the bottom lists every calendar it can see and says if it didn't find "Gym".

`RULES.CALENDARS` limits which calendars it reads (all of them by default). Everything on the `GYM_CALENDAR` calendar counts as a workout.

## Two styles

`RULES.STYLE` picks how the bottom of the widget reads:

- `"hints"` (default): the research version above. A weather fact and an optional soft hint, never a full outfit.
- `"outfit"`: my original rules, which give the exact outfit (top, bottom, shoes, layer, plus tips like "grab a zip up for the morning"), under the same top line and plans line. The rules are in `chooseOutfit()`.

The research found that most people want the final say, so the default is hints. I like being told exactly what to wear, so my phone runs `"outfit"`.

## Make it yours

Everything is in `RULES` at the top of `DigitalDresser.js`: when rain counts, how big a drop is, the hint for each feels-like range, the keywords for each kind of plan, and the wording of every message. In a message, words in `{curly braces}` get filled in by the widget.

## Demo mode (for screenshots)

Set `DEMO_MODE: true` in `RULES` to show a made-up day instead of real data: rain from 2pm, 40° after sunset, a presentation at 2pm and a morning workout. It says "Demo" instead of your town and doesn't read your calendar. Only one plan line ever shows, so `DEMO_SCENE` picks between `"presentation"` and `"workout"`. Set it back to `false` when you're done.

## Test on a Mac

Requires [Node.js](https://nodejs.org).

```sh
node testRun.mjs                 # live weather (set LIVE_LOCATION in the file)
node testRun.mjs fake            # a made-up day (edit FAKE_DAY and FAKE_EVENTS in the file)
node testRun.mjs demo            # demo mode; add "workout" for the workout scene
node testRun.mjs fake large      # pick the widget size: small, medium, large
node tests.mjs                   # run all scenario tests
```

The version from before the research changes is saved as the git tag `pre-research`.
