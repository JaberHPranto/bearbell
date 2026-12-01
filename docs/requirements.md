# Bearbell: Project Requirements

**What it is:** a personal gym/strength workout logger, a sibling to Sippy Paws. Playful mascot, light game layer, very fast logging. To be rebuilt from scratch.

**Who it's for:** Pranto only (single user).

_Last updated: 29 Nov 2026 (brand, stickers and badges added)_

---

## 1. Identity

- **Name:** Bearbell (bear + barbell)
- **Mascot:** **Kuma** ("bear" in Japanese). A chubby-strong, 3D clay/plush-style brown bear. Style follows Pranto's mascot sheet.
  - No text baked into mascot art (the sheet's "Beaebell" is a typo).
- **Type:** Fredoka (headings), Nunito (body)
- **Icons:** Hugeicons only, never emoji

### Kuma's canonical look (confirmed)

- Orange sleeveless hoodie (vest), hood down, small cream paw-print logo on **his left chest**
- Dark charcoal shorts, bare paws
- **Headband** (plain orange sweatband, no logo) only in Motivated, Working out and Celebrating. No headband in Idle or other poses.
- Accessories **replace** the headband, never stack with it: nightcap (Sleeping), sunglasses (New PR).

---

## 2. Platform

- Next.js PWA + Supabase (same stack as Sippy Paws), new repo
- Target device: Samsung Galaxy S24, Chrome on Android (no iOS constraints)
- Uses Android PWA features: push notifications, vibration, screen wake lock, on-device speech-to-text (Web Speech API)

---

## 3. Design system (both themes)

| Token           | Light                                        | Dark      |
| --------------- | -------------------------------------------- | --------- |
| Background      | `#FEF6EE` (oat, sampled from the mascot art) | `#141113` |
| Surface (cards) | `#FFFFFF`                                    | `#1F1A1D` |
| Sub-surface     | `#F8EDE2`                                    | `#2A2427` |
| Line            | `#F0E1D3`                                    | `#332B30` |
| Ink             | `#2E211B`                                    | `#F6EEE8` |
| Muted           | `#7A6659`                                    | `#A99A94` |
| Ember (actions) | `#F2701F`                                    | `#FF7A2F` |
| Honey (rewards) | `#F6B524`                                    | `#FFC23D` |
| Mint (success)  | `#2E9E70`                                    | `#3ECF8E` |

**Rules**

- Text on ember is always ink, never white.
- Honey only for XP, PRs and today's marker.
- Radii: cards 24, tiles 18, buttons 14–16.
- Light theme uses warm soft shadows; dark theme uses borders.
- Users can switch theme: light, dark, or system.

**Design canvas:** https://claude.ai/artifact/QZJZKNuB7Y6eGwNxf5A5Lz (dark Today, light Today, tokens board)

---

## 4. Navigation

Bottom tab bar with 5 items, plus a settings icon in the top bar.

| Tab                       | Purpose                                                                                                                                                                                                                                                                 |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Home (Today)**          | Kuma in current mood · this week's days (Mon–Fri workouts, weekend "Home") · big "Start [today's workout]" card · one suggestion · recent PRs · daily log entry                                                                                                         |
| **Progress**              | Stats (sessions, sets, total lifted) · per-exercise strength charts · weekly volume · muscle map / muscle-group split · activity heatmap · session history · PR feed                                                                                                    |
| **Start** (centre button) | A bottom sheet over the current page: today's planned routine, missed ones, the rest of the week, all routines; or start from **Pick exercises** or **Choose a focus**. Becomes **Resume** while a workout is running.                                                  |
| **Plan**                  | Switch at top: **Week \| Routines \| Exercises**. Week: active program with switcher, Mon–Sun, tap a day to place a routine or make it rest · Routines: the library, where each is used, add-ons · Exercises: library with search, filter, favourites, custom exercises |
| **Profile**               | Level and XP · medals, badges, achievements · bodyweight trend · measurements · progress photos                                                                                                                                                                         |

---

## 5. Features

### Workout logging

- Start from a routine, an empty workout, or a focus (see AI)
- Every start shows a 5-second "get ready" countdown with Kuma (skippable with "Start now"); the workout's time starts when it ends
- Last session's sets prefilled, with a "Previous" column
- Warm-up sets
- Add and reorder exercises
- Minimise to a floating bar mid-session
- **Quick log by voice or text** at the bottom of the workout screen (mic button + text box; see AI)
- **Timing:** only total workout duration, shown in the header. No per-exercise or per-set timing.
- **Rest timer is manual:** tap for the default rest, long-press to pick a duration; chime + vibration when done
- **Tools inside the workout screen:** plate calculator, 1RM calculator, warm-up calculator

### Machine setup notes

- Each exercise can have a "setup" card of label + value pairs, e.g. `Bench angle 15° · Seat 6 · Pulley 3`
- Pinned at the top of the exercise when it comes up in a workout
- Editable by tap or voice ("seat 7 today")
- If changed mid-session, ask whether to keep the new value
- One gym for now (data model should allow per-gym settings later)

### Daily log (workout quality)

- Quick check-in on the post-workout summary, under 10 seconds, skippable:
  - Overall quality 1–5 (shown as Kuma faces)
  - Energy and sleep, one tap each
  - Optional note, typed or spoken
- Also available from Home on rest days
- Feeds the AI weekly recap

### Food (no calorie counting)

- **Daily check-in, asked the next morning** ("How did you eat yesterday?"), about 5 seconds, skippable:
  - **Clean** (no junk) · **Mostly clean** (one small slip) · **Had junk** · **Planned treat** (family meal or event; doesn't count against the goal)
  - Optional tags for what slipped in (soft drink, sweets, fried, fast food, late-night snack; user-editable list) and what went well (home food, veggies, fruit, enough water)
  - **Protein:** Yes / Not sure / No
  - Optional note, typed or spoken; AI quick log maps text like "had biryani and a coke" to an answer plus tags, confirmed with one tap
- **Weekends** (heavy family meals: biryani, polao, soft drinks) open with **Planned treat** preselected; can be changed
- **Weekly goal:** 5 clean or mostly-clean days. Kept separate from the workout streak; a junk day never resets anything
- **Kuma:** happy for clean, thumbs up for mostly clean, calm and neutral for junk (never the sad pose)
- **Today:** food tile with yesterday's answer and this week's dots
- **Progress:** food calendar (mint = clean, light mint = mostly, grey = junk, dashed = planned treat), clean days per week against the goal, monthly tag trends, protein days
- **Weekly recap** can link food and training (e.g. best sessions after clean days)
- **Settings:** clean-day goal, weekend default, check-in time, junk tags

### Personal records

- Detected automatically: heaviest weight, estimated 1RM, most reps or longest hold
- Celebratory post-workout summary

### Plan

**Exercise library:** a hand-made seed of commonly used exercises; Pranto can add, edit and delete exercises. An exercise with history is archived instead of deleted, so its history and PRs stay.

**Pranto's training pattern**

- Usually trains Monday to Friday; weekends are at home with family. Sometimes trains an extra day (Saturday) when staying.
- Usual 5-day split:
  1. Mon: Chest · Biceps · Side delts (chest ×3–4, side delts ×1, biceps ×1–2)
  2. Tue: Back · Triceps · Rear delts
  3. Wed: Legs
  4. Thu: Arms
  5. Fri: Chest · Back
- Shrugs, abs and forearms are done whenever he feels like it.
- Some weeks drop to 4 days, or switch to 3-day full body or 4-day upper/lower.

**Routines and programs (built in M6.5)**

- A **routine** is one workout's recipe (e.g. "Chest · Biceps · Side delts", "Upper", "Legs"). Routines live in one **library**, independent of any program, so a routine is built once and reused.
- A **program** is a week: for each of the **seven days**, one routine or rest. It owns no routines, it only places them. The same routine can sit on several days (Upper on Mon and Thu) and in several programs.
- Editing a routine changes it everywhere it is used. **Duplicate** makes a variant ("Chest B") when that's not wanted.
- Deleting a routine first shows where it is used ("5-day split · Mon, Upper/Lower · Thu") and makes those days rest; past workouts keep their history. Deleting a program removes only its week, never routines.
- Several saved programs, one active; switching is one tap. Each program has a weekly goal (the streak target). When the planned days and the goal differ, the Plan screen says so ("2 days planned, goal 4").
- **Templates** when creating a program: Empty, 5-day split, Upper/Lower 4-day, Push/Pull/Legs, Full body 3-day. A template places routines from the library when one with the same name exists, and creates the missing ones with sensible muscle slots.
- Streaks count against the goal that was active that week.
- Days are **flexible**:
  - Today always shows the day's planned workout first
  - A missed day stays available for the rest of the week: do it instead of today's, do it later, or skip it
  - A workout of a routine fills that routine's planned day: today's if it is planned today, otherwise its earliest open day this week (missed first). A routine on two days needs two workouts
  - Missed days expire at the end of the week (no carry-over)
  - Any workout counts toward the weekly goal, including ones not in the plan (an extra, a Saturday session, "Pick exercises")
  - "How long since" each muscle group was last trained is shown on Progress

**Routines built from muscle slots**

- A routine is a list of slots, e.g. Chest ×3–4, Side delts ×1, Biceps ×1–2
- Each slot has a **pool** of interchangeable exercises (e.g. upper chest: incline DB press, incline machine, Smith incline, incline barbell)
- The usual picks are prefilled; swapping inside a slot during a workout is one tap from the pool, and the choice is remembered for next time
- Each exercise keeps its own history, PRs and machine setup
- "Choose a focus" uses the pools to fill a workout (see Workout logging)

**Add-ons**

- Shrugs, abs and forearms as one-tap add-ons at the end of any workout; no planning needed; still tracked in Progress. Add-ons are a routine marked as the add-on list ("Quick extras you can add to any workout")

**Library**

- Exercise library plus custom exercises and favourites

### History (in Progress)

- Activity heatmap
- Past sessions; repeat a session or save it as a routine

### Progress

- Per-exercise strength charts
- Weekly volume
- Muscle map / muscle-group split
- PR feed

### Body (in Profile)

- Bodyweight trend
- Measurements
- Private progress photos with a then-vs-now comparison

### Habits

- Streaks measured in weeks that hit the goal (rest days never break a streak)
- XP and levels
- Training-day reminders that skip days already trained
- Streak alert when the week's goal is at risk

### Rule-based (no AI)

- Next-set weight suggestions (progressive overload, e.g. +2.5 kg after hitting target reps)
- Muscle recovery status
- These work offline, cost nothing and are predictable.

---

## 6. AI features (OpenRouter, built in)

**Decision:** AI is built in with Pranto's own OpenRouter key on the server, not BYOK, because he is the only user. All calls go through one provider module (key + model in, result out) so a BYOK option can be added later without a rewrite.

### Features

**Phase 1**

1. **Quick log by voice or text:** sets, machine setup changes ("seat 7 today"), swaps ("Smith incline instead"), add-ons ("add shrugs") and food check-ins ("had biryani and a coke"). Voice is converted to text on the phone by Chrome, then parsed like typed text.
2. **Smart swap:** alternatives from the slot's pool first, ranked by recent use and time since last done. _Built as plain rules with no model call (it is a lookup, free and instant); it has no AI switch._
3. **Missed-day helper:** one line on Today suggesting which workout to do when a day was missed (e.g. "Legs was 8 days ago, I'd do Legs today"). The choice stays with Pranto.
4. **Weekly recap:** Saturday morning; workouts, PRs, daily log and food, plus one tip. Generated once and cached.

**Phase 2**
5. **Choose a focus:** _built in M6.5 as plain rules, no model call._ Tap muscles on a body map (neglected ones highlighted), then pick the exercises for each from a list with suggestions pre-ticked (your pools first, then the library, the longest-waiting first). Counts toward the goal, fills no planned day.
6. **Ask Kuma:** questions about his own history ("what did I bench in October?").

**Rule-based, no AI:** next-set weight suggestions, plateau detection, muscle recovery, streaks and goals. AI only writes the friendly sentence explaining a rule's result.

### Guardrails (high priority)

**1. Access: only Pranto can use the key**

- OpenRouter key lives only in a server environment variable (never prefixed `NEXT_PUBLIC_`, never sent to the browser, never committed; `.env*` in `.gitignore`)
- The AI route requires a valid Supabase session **and** checks the user id against a single allowed id (`ALLOWED_USER_ID`)
- Public sign-ups disabled in Supabase
- The client never chooses the model or the prompt: it sends a feature name and its input; the server picks the model from an allowlist and builds the prompt

**2. Cost: hard limits at three levels**

- OpenRouter key credit limit (e.g. $5 a month), so a bug can't run up a bill even if everything else fails
- App-side monthly budget stored in the database: warn in-app at 80%, switch AI off at 100% until next month or a manual override
- Rate limits on the route: e.g. 10 calls a minute, 150 a day
- Per-request caps: max input length (e.g. 1,000 characters), max output tokens per feature
- Weekly recap cached; identical requests within a short window are deduplicated
- Separate dev and production keys; the dev key has a much smaller limit

**3. Data sent to the AI: as little as possible**

- Compact summaries only (e.g. last 4 weeks of sessions, pools, this week's plan); never the whole database
- Never sent: progress photos, measurements, account details, notes unless the feature needs them
- Use OpenRouter's privacy settings to prefer providers that don't log prompts or train on them

**4. Output: validated before anything is shown**

- Every response must match a strict JSON schema (validated server-side, e.g. with zod); invalid output is retried once, then treated as a failure
- Sanity checks: weight 0–500 kg, reps 1–100, sets 1–20; exercises must exist in the library or a pool; unknown names become a question ("Did you mean Incline DB Press?"), never a new exercise
- **Nothing is saved without a tap to confirm.** The AI can suggest; it cannot write, edit PRs, change history or delete anything

**5. Prompt injection: text is data, not instructions**

- System prompts are fixed on the server; anything typed or spoken is wrapped and treated as data
- The AI has no tools and no database access; it can only return the structured suggestion its feature expects

**6. Reliability: the app works without AI**

- Timeouts (about 8 s for parsing, 30 s for recap), one retry, then fall back: quick log becomes manual entry and Kuma shows the Confused pose
- Kill switch: an `AI_ENABLED` environment variable plus per-feature on/off switches in Settings

**7. Advice stays conservative**

- Training tips only: no medical, injury or diet advice beyond the clean / not-clean check-in
- If a note mentions pain or injury, Kuma suggests resting that area and seeing a professional, and doesn't program around it

**8. Visibility**

- Usage log table: feature, model, tokens, cost, time taken, success or failure
- Settings shows this month's cost against the budget, and the last few failures

## 7. Settings (top-bar icon)

- **Training:** active program (sets the weekly goal), week starts Monday, training days Mon–Fri, rest-timer default, bar and plate weights owned
- **Appearance:** theme (light / dark / system)
- **Reminders and time:** reminder time, training-day reminders, streak alerts
- **Sound:** sound effects on/off
- **AI:** on/off per feature, model names (read-only, from config), this month's cost against the budget
- **Account:** sync
- **Data:** erase data and start over
- Animated onboarding on first launch

---

## 8. Kuma

### Moods

| Mood                        | When it shows                                         |
| --------------------------- | ----------------------------------------------------- |
| Idle                        | Default                                               |
| Happy                       | On track, just logged                                 |
| Motivated                   | Training day, not started                             |
| Working out                 | Session in progress                                   |
| Tired (water bottle)        | After finishing, resting                              |
| Celebrating                 | Workout done, weekly goal hit                         |
| New PR (sunglasses + medal) | PR moments                                            |
| Sleeping (nightcap)         | Rest days ("hibernating")                             |
| Sad                         | Missed goal (trigger to be confirmed, see open items) |
| Thinking                    | Empty states                                          |

### Phase 1 poses (15)

| #   | Pose                                     | Used for                               | Sticker         |
| --- | ---------------------------------------- | -------------------------------------- | --------------- |
| 1   | Idle (master)                            | Default; reference for all other poses |                 |
| 2   | Happy                                    | After logging, on track                |                 |
| 3   | Motivated (headband)                     | Training day, not started              | "Let's go!"     |
| 4   | Working out (headband, barbell overhead) | During a session, floating bar         |                 |
| 5   | Tired (sitting, water bottle)            | After finishing, rest timer            | "Take a rest!"  |
| 6   | Celebrating (headband, jumping)          | Workout done, weekly goal hit          |                 |
| 7   | New PR (sunglasses, gold medal)          | PR moments, summary                    |                 |
| 8   | Sleeping (nightcap)                      | Rest days                              |                 |
| 9   | Sad                                      | Missed goal                            |                 |
| 10  | Thinking                                 | Empty states                           |                 |
| 11  | Waving hello                             | Onboarding, sign-in, welcome back      |                 |
| 12  | Flexing                                  | Level up, streak milestones            | "You got this!" |
| 13  | Thumbs up (wink)                         | Toasts, confirmations                  | "Nice!"         |
| 14  | Worried (alarm clock)                    | Streak at risk, reminders              | "Almost there!" |
| 15  | Head portrait                            | App icon, avatar, notification icon    |                 |

**Phase 2 poses:** stretching (warm-up sets), pointing (onboarding tips), peeking from the screen edge (subtle nudges), exercise variations (squat, curl, deadlift).

**Stickers** are rendered in the app in Fredoka on a sticker shape, not baked into the art. Effects like "Zzz", question marks and confetti are in-app animations too.

---

## 9. Asset plan

**Tool:** Nano Banana 2 (Google AI Studio), 1:1, highest resolution. ChatGPT image generation is the fallback.

1. Master Kuma (Idle) and character bible. **Done**
2. Consistency test (waving pose). **Done**
3. **Done (20 poses):** the 15 phase-1 poses plus Listening, Confused, Pointing, Clipboard and Stretching. Originally: generate the remaining 13 poses one at a time, with the master and waving images as references, in this order: simple standing poses → prop poses → very different body shapes.
4. Every pose on a flat light-grey background (the model can't make transparent images).
5. Clean-up for each pose:
   - remove the background
   - scale to the same size and baseline (feet line up)
   - export PNG and WebP
   - preview on both themes
   - make the app icon in all sizes from the head portrait
6. Floor shadow is added in the app (same under every pose), not in the art.

**Motion (v1):** static images with in-app animation (breathing, bounce, squash, cross-fades). Rive is a possible later upgrade.

---

## 10. Brand assets

**App icon:** Kuma's head-and-shoulders portrait on a solid background, bleeding off the bottom edge. **Ember (#F2701F) recommended**; Oat and Night exported as alternatives. Exported sizes per set: 512 and 192 (any), 512 and 192 maskable (Kuma inside the 80% safe circle), 180 apple-touch, favicons 48/32/16 and favicon.ico (face-only crop for small sizes).

**Logo:** wordmark in Fredoka Bold, "Bear" in ink and "bell" in ember; icon + wordmark lockup on oat and on dark. A simple paw mark for tiny spots and the notification badge. No text inside the icon.

**Splash:** Android builds the PWA launch screen from the manifest (name, `background_color`, 512 icon). Then an in-app splash: waving Kuma, wordmark, "Lift. Log. Level up.", three loading dots; light and dark versions.

**Stickers (16):** die-cut white border with a soft shadow, made from the pose cut-outs. The words are a separate label drawn by the app in Fredoka.

| Sticker     | Label         | Used for                      |
| ----------- | ------------- | ----------------------------- |
| Motivated   | Let's go!     | Training day, before starting |
| Thumbs up   | Nice!         | Set logged, confirmations     |
| Worried     | Almost there! | Streak at risk                |
| Tired       | Take a rest!  | Rest timer                    |
| Flexing     | You got this! | Streak milestones             |
| New PR      | New PR!       | PR moments                    |
| Celebrating | Week done!    | Weekly goal hit               |
| Happy       | Yay!          | Clean day, small wins         |
| Waving      | Welcome back! | Opening the app after a break |
| Stretching  | Warm up!      | Warm-up sets                  |
| Clipboard   | Plan's ready  | New week, routine saved       |
| Pointing    | Psst, a tip   | Hints and tips                |
| Listening   | I'm listening | Voice logging                 |
| Thinking    | Let me think… | AI working, empty states      |
| Confused    | Hmm?          | Didn't understand, offline    |
| Sleeping    | Hibernating   | Rest days                     |

**Awards = medals + Kuma badges.** Profile › Awards has two tabs.

**Medals (25, in 7 ladders):** counting milestones in metal tiers: bronze (getting started), silver (habit), gold (serious), gem (legend, rare). Coin or hexagon shape with an embossed icon; earned ones glow, locked ones are dull with a progress bar. The screen shows earned/total, the 3 closest medals, then earned and locked grids.

| Ladder           | Tiers                              |
| ---------------- | ---------------------------------- |
| Workouts         | 1 · 10 · 50 · 100 · 250 (gem)      |
| Goal-week streak | 3 · 12 · 26 · 52 (gem)             |
| Total lifted     | 1 t · 10 t · 100 t · 1,000 t (gem) |
| Personal records | 1 · 25 · 100                       |
| Sets logged      | 100 · 1,000 · 5,000                |
| Time training    | 10 h · 50 h · 100 h                |
| Clean days       | 7 · 30 · 100                       |

**Kuma badges (12):** special moments, in the enamel-pin bear style (honey rim, coloured field, Kuma inside). Shape shows the category; locked ones are grey with progress.

| Category (shape)         | Badges                                                                                                        |
| ------------------------ | ------------------------------------------------------------------------------------------------------------- |
| Special moments (circle) | First Rep · Perfect Week (5 of 5) · 10-Tonne Day · Comeback Kuma (train again after 2+ weeks off)             |
| Strength (shield)        | Bodyweight Bench · Plate Club (100 kg on any lift)                                                            |
| Food (circle, mint)      | Clean Week (5 clean days) · Clean Month (4 clean weeks in a row) · Protein Pro (25 protein days in a month)   |
| Habits (rounded square)  | Setup Master (10 machine setups) · Voice Logger (50 sets by voice) · Pool Explorer (every exercise in a pool) |

No badge rewards training on weekends, so time at home never feels like a missed badge.

**Inspiration rules:** keep the die-cut border, enamel rims and clay relief; never words baked into art, off-model Kuma (no vest, six-pack) or props in off-palette colours.

## 11. Open items

- **Sad trigger (resolved in M5.3):** built as the proposal below, narrowed further: sad shows only when last week was recorded and its goal missed, nothing has been trained yet this week, and no workout is planned or at risk. Worried covers a goal at risk. Original proposal: tie it to "weekly goal at risk" or "last week's goal missed" instead of "4+ days missed", which clashes with the rule that rest days never break a streak.
- **OpenRouter models:** choose the specific parsing and builder/recap models.
- **Multiple gyms:** one gym for now; per-gym machine settings later if needed.
- **XP rules:** decided; see bearbell-architecture.md, section 6a.
- **Before building:** offline-first logging (local DB + sync queue), data model, exercise library source, v1 build order, dark-theme check of key screens, first-run and empty states, recovering an unfinished workout, editing past sessions, row-level security, private photo storage, data export.

---

## 12. Working agreement

Discuss and plan first. Don't start building until Pranto says go.
