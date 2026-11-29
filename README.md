# DigitalDresser

**An iPhone home-screen widget that shows how today's weather will change and feel, and what's on your schedule, with a soft hint about what might work. It gives you the information behind the choice. The final say is yours.**

I originally built it for myself. User research showed me I'd built it for an audience of one, so I redesigned it.

<img width="2160" height="520" alt="Fig1_DigitalDresser_before_after (1)" src="https://github.com/user-attachments/assets/003a5a68-4c82-4dfc-8376-60cbe597eee3" />

*Before the research (left) vs. after (right), shown in demo mode.*

---

## TL;DR

- I built DigitalDresser to solve my own problem: dressing for Colorado's unpredictable weather.
- I ran a **1-week diary study and 5 user interviews** to see if it worked for anyone else.
- It didn't, at least not the way I'd designed it. **5 of 5 users wanted creative control** over their outfits, and most outfit decisions were driven by the **occasion and schedule**, not the weather.
- I synthesized the findings into **4 themes and 3 personas**, then shipped **3 research-driven changes**: information instead of commands, calendar-aware context for your plans, and alerts for how the weather changes through the day.

---

## The problem (and my assumption)

I dress practically. I wear basics, prioritize comfort, and treat getting dressed as a weather decision. So I built a widget that read the forecast and told me exactly what to wear: a top, bottoms, shoes, and tips like "grab a zip up for the morning."

It worked perfectly for me. My assumption was that everyone gets dressed the same way.

## Research

I tested that assumption with **5 college students** (all names below are pseudonyms).

| Method | What I did |
|---|---|
| **Diary study** (1 week) | Each day, participants texted a photo of their outfit and answered 4 questions: what they wore, where they were going, why they chose it, and whether the weather affected the choice. 29 of 35 entries completed. |
| **Interviews** (5) | Semi-structured interviews covering how they get dressed, what they'd never wear to class, times they dressed wrong for the weather, how they check the weather, and reactions to the widget. |
| **Synthesis** | Grouped individual moments into patterns across participants, tracked how often each theme recurred, and kept reflexivity notes on my own biases as both the researcher and the app's creator. |

I approached this as ethnographic research for an anthropology course, which meant starting with how users explain their own choices before layering on my interpretation.

## Key insights

**1. People dress to express themselves, and weather is a constraint they work around.**
Several participants built outfits around one piece they wanted to wear. One explained, *"I got new shoes so I wanted an outfit that matched them."* Some knowingly dressed wrong for the weather because they liked the outfit.

**2. The occasion matters as much as the forecast.**
Presentations, the gym, class, and formal events all came with their own unspoken dress rules. A widget that only reads the temperature can't see any of that.

**3. Many outfits are decided before the weather is even checked.**
Participants planned outfits the night before, in the shower, or based on their schedule (lift days = workout clothes).

**4. 5 of 5 users wanted the final say.**
Every participant pushed back on being told what to wear. One said she'd want to do the opposite of whatever an app suggested. Another said he'd go with *"my own imagination."*

**Bonus finding:** most weather "mistakes" didn't come from bad forecasts. They came from **changes later in the day** (afternoon rain, wind, evening drops) or from **what people didn't look at** (checking only the temperature).

## Personas

| | **The Expressive Dresser** | **The Routine Dresser** | **The Independent Stylist** |
|---|---|---|---|
| **How they dress** | Builds outfits around one piece they want to wear | Decides early; schedule or routine decides the outfit | Styles their own outfits; wants full control |
| **Weather habit** | Sometimes picks style over comfort, regrets it later | Glances at the temperature only; caught by rain or wind | Uses the forecast as one input |
| **Needs** | Warnings about later changes so their outfit still works | Info that fits their schedule, before they decide | Clear information, no instructions |

## What I changed

| Insight | Change | Example |
|---|---|---|
| Users want creative control | **Information, not commands.** Removed full outfit lists and instructions. The widget now shows the facts behind a choice and never says "wear" or "bring." | *"Feels like 36° this morning, warming to 55° by 1pm · a warm layer might help"* |
| Occasion and schedule drive outfits | **Your plans.** Reads your calendars, recognizes workouts, professional events, formal events, and going out, and shows the weather at that time. Event titles are never shown. | *"Presentation at 2pm · dressier day, 54° then"* |
| Mistakes come from changes later in the day | **How the day changes.** The top line highlights the biggest upcoming shift: snow, rain, a big temperature drop, or wind. | *"Rain after 2pm"* · *"Drops to 40° after sunset (4:37pm)"* |

**I kept my original version, too.** The research showed most people want the final say, so the research-driven "hints" style is the default. But I genuinely like being told exactly what to wear, so my own phone runs the original "outfit" style. Designing for other people didn't mean throwing out what worked for me; it meant not assuming it worked for everyone. (See [Two styles](#two-styles).)

## What's next

- **Anchor piece mode (optional):** pick one item you want to wear, and the widget suggests how to make it work for the weather. Three participants independently described this, but one strongly preferred no suggestions at all, so it has to be opt-in.
- **Broader testing:** my 5 participants were friends in the same area. Next I'd test with people outside my network and track whether the redesign actually changes how often users are caught off guard.

## What I learned

I built DigitalDresser to make getting dressed easier for me. Research taught me how to build it for everyone else.

The biggest lesson wasn't about weather or clothes. It was that my own experience is one data point, not the default. The best features in this redesign came directly from users, including ideas I never would have thought of on my own.

---

## Using DigitalDresser

It runs in [Scriptable](https://scriptable.app) (free, JavaScript) and uses the National Weather Service's free [api.weather.gov](https://www.weather.gov/documentation/services-web-api) hourly forecast, so it works anywhere in the US and needs no API key.

### What it shows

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

### Files

| File | What it is |
|---|---|
| `DigitalDresser.js` | The widget. Every threshold and message is in the `RULES` section at the top |
| `dresserRules.txt` | The rules in plain English |
| `testRun.mjs` | Runs the widget on a Mac with Node, using live weather, a made-up day, or demo mode |
| `tests.mjs` | Scenario tests (run with `node tests.mjs`) |

### Install on your iPhone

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

### Two styles

`RULES.STYLE` picks how the bottom of the widget reads:

- `"hints"` (default): the research version above. A weather fact and an optional soft hint, never a full outfit.
- `"outfit"`: my original rules, which give the exact outfit (top, bottom, shoes, layer, plus tips like "grab a zip up for the morning"), under the same top line and plans line. The rules are in `chooseOutfit()`.

### Make it yours

Everything is in `RULES` at the top of `DigitalDresser.js`: when rain counts, how big a drop is, the hint for each feels-like range, the keywords for each kind of plan, and the wording of every message. In a message, words in `{curly braces}` get filled in by the widget.

### Demo mode (for screenshots)

Set `DEMO_MODE: true` in `RULES` to show a made-up day instead of real data: rain from 2pm, 40° after sunset, a presentation at 2pm and a morning workout. It says "Demo" instead of your town and doesn't read your calendar. Only one plan line ever shows, so `DEMO_SCENE` picks between `"presentation"` and `"workout"`. Set it back to `false` when you're done.

### Test on a Mac

Requires [Node.js](https://nodejs.org).

```sh
node testRun.mjs                 # live weather (set LIVE_LOCATION in the file)
node testRun.mjs fake            # a made-up day (edit FAKE_DAY and FAKE_EVENTS in the file)
node testRun.mjs demo            # demo mode; add "workout" for the workout scene
node testRun.mjs fake large      # pick the widget size: small, medium, large
node tests.mjs                   # run all scenario tests
```

The version from before the research changes is saved as the git tag `pre-research`.

---

*Built by Maya Volkov. Research conducted Nov 2026 as part of an anthropology course on applying ethnographic methods to product design.*
