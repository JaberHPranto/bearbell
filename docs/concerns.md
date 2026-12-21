# Known concerns and open decisions

Things that work today but have a known gap, plus defaults chosen without a firm decision.
Review before the milestone named next to each; delete an entry once it's resolved.

## Limitations

### Rest alarm while the phone is locked (revisit: M7, or sooner if it bites)

The rest timer is wall-clock based (`restEndsAt` in the draft), so the countdown is always
right. The **alert** isn't guaranteed: when the screen is locked or Chrome is in the background,
Android throttles page timers, so the chime and vibration can come late or not at all.
`RestAlarm` still rings up to 60 s late; after that it clears the timer silently.

- Mitigation now: the screen wake lock keeps the screen on during a workout.
- Proper fix: a notification scheduled for `restEndsAt` (Notification API from the service
  worker, or push from an Edge Function). Needs notification permission.

### Wake lock can be refused (revisit: on-device test)

Battery saver or the browser can deny `navigator.wakeLock`. The workout still works and the
screen may just dim. There is no on-screen hint when it's refused.

### Sound needs a tap first

Android only plays sound after a user gesture, so audio is unlocked by the tap that starts a
rest. Vibration doesn't need this.

### "Previous" only sees the phone's 12-week window (revisit: M3)

Previous sets and the starting set count come from sessions on the phone. An exercise last done
more than 12 weeks ago shows "First time". M3 adds fetching older history on demand.

### shadcn components were written by hand

The shadcn registry is blocked from the build sandbox, so the button, sheet, field, chips and
card were written by hand in shadcn's layout (`cva` + `cn`) on Base UI. Components added later
with `pnpm dlx shadcn add` should be checked for matching tokens.

### Main bundle is about 600 KB

No performance budget was set. Route-level code splitting is available if load time on the S24
becomes noticeable.

## Defaults chosen without a firm decision

| Default                                                                                                                                        | Where                                  | Alternative                              |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ---------------------------------------- |
| New slot range is 2–3 exercises                                                                                                                | `src/data/routines.ts` `addSlot`       | Ask for a range when the slot is added   |
| Exercises added to a pool count as "usual" until the slot's minimum is covered                                                                 | `addToPool`                            | Never usual by default                   |
| Rest timer is manual; it never starts on its own when a set is ticked                                                                          | `RestBar`                              | Auto-start on tick, as a setting         |
| Warm-up sets are left out of volume                                                                                                            | `summarise` in `src/domain/workout.ts` | Count everything                         |
| A blank set ticks with last time's numbers (or the set above)                                                                                  | `toggleSetDone`                        | Require typed numbers                    |
| Unticked sets are dropped on finish, even if they have numbers                                                                                 | `finishedRows`                         | Ask, or save them as done                |
| Discarded workouts aren't stored (the `discarded` session status is unused)                                                                    | `workout-store.tsx` `discard`          | Keep them for stats                      |
| Keeping a swap makes the new exercise the slot's usual pick and demotes the one it replaced (nothing changes if the new one was already usual) | `usualAfterSwap`, `finishWorkout`      | Leave the pool alone; swaps are one-offs |
| Weekly goal counts distinct training days (two workouts in a day count once)                                                                   | `src/domain/week.ts`                   | Count workouts                           |
| Seed slot counts and pools are guesses; edit them in Plan                                                                                      | `db/seed/programs.ts`                  | n/a                                      |
| An add-on chip adds the slot's first usual pick not already in the workout                                                                     | `addonPick`                            | Let the chip open a picker               |
| Estimated 1RM is Epley (weight × (1 + reps/30)) and only for 1–12 reps; heavier-than-ever sets count even at 1 rep                             | `src/domain/records.ts`                | Brzycki, or a different rep cap          |
| The first time an exercise is logged is a baseline, never a PR; so is the first time at a new weight for "most reps"                           | `detectRecords`                        | Celebrate firsts                         |
| Energy, sleep and soreness are three-step taps (low / ok / high), not 1–5                                                                      | `DailyCheckIn`                         | Five steps                               |
| A planned treat is neutral: not clean, not junk                                                                                                | `countsAsClean`                        | Count as junk                            |
| Machine setups are per exercise, not per gym                                                                                                   | `exercise_setups`                      | Add `gym_id` if a second gym appears     |
| Pool items can't be reordered in the editor (order only matters for topping up to the minimum)                                                 | routine editor                         | Add up/down like slots                   |

### Deleting a program after the 90-day purge

`program_weeks` keeps the goal snapshot, so past weeks still know their goal. M5 (habits) must
read the goal from there, not from the program.

### Smart swap

Swap ranks the slot's pool by how long ago each exercise was last done (longest first; never-logged
exercises last; the slot's usual picks win ties) and says why. It cannot know a machine is taken
or that something hurts, so it only orders the list: you pick. It is rules only, with no model
call and no AI switch. "Last done" only sees the phone's last 12 weeks.

### One daily, food or weight row per date across two phones

Each is one live row per date (partial unique index). If two phones create the same date's row
offline, the second upload is rejected by the index. With one phone this can't happen; if a
second one is ever used, the app should merge on that error.

### Settings rows created before M4

A settings row made on the phone before the M4 migration lacks the food fields until it is next
changed. Code reads them with defaults. Not an issue for a fresh database.

### Progress photos

Photos are scaled to 1600 px JPEG on the phone, kept locally, and uploaded to the private bucket
when online (on sync idle, on reconnect, and right after adding). A photo taken on this phone is
shown from the local copy; one from another phone through a 5-minute signed link. If a delete
happens offline the file stays in Storage until the next delete attempt (best effort, no retry).
Weight accepts 20-500 kg and measurements 5-300 cm; one live row per date (and kind).

### XP and streaks

- **Section 6a arithmetic:** the doc says level 20 takes "about 7 weeks" at 725 XP a week, but
  250 × (n + 1) per level adds up to 52,250 XP to reach level 20, which is about 72 weeks. The
  formula is built as written; the 7 weeks looks like a typo for 72 (or the formula is meant to
  be gentler). Not changed until confirmed.
- XP started with M5.1, so workouts and clean days logged before it earn nothing retroactively.
  Fine for a fresh start; a backfill would be needed only if real history existed.
- Deleting a workout takes back its XP and records (and the goal bonus if the week drops below
  the goal), and changing a food answer from clean to anything else takes back the 10 XP. "XP
  never goes down" holds for time passing, not for undoing the thing that earned it.
- The goal bonus pays on the workout that reaches the week's goal, using the goal recorded for
  that week. Editing the goal later does not repay or take back a week already paid.
- A goal week is judged on the workouts on this phone (last 12 weeks), which is always enough
  because the bonus is written the moment the goal is reached.

### Reminders (Web Push)

- Set-up is manual and one-off (steps in architecture.md, "Reminders"); until the VAPID key is in
  Cloudflare the Profile card says reminders aren't set up, and until the secrets and function
  are deployed nothing is sent. The cron job quietly does nothing while its Vault secrets are
  missing (a notice in the database log says so).
- The job runs every 15 minutes, so a reminder lands within 15 minutes after its time. A reminder
  is sent once per kind per day (the `push_log` table), even if the job runs twice.
- Training reminders go out Mon–Fri only, skip a day already trained and a week already won.
  When a streak is at risk (the goal can't be reached on weekdays alone) one streak alert replaces
  the plain reminder. The food question goes out any day, if yesterday is unanswered.
- Reminder times are Dhaka time, like everything else. A subscription the push service reports
  gone (404/410) is deleted by the function.
- The weekly "alert" is evaluated from what has synced: a workout finished offline and not yet
  uploaded can still get a reminder that day.
- The rest-timer alarm while the phone is locked is still not solved by this (see above).

### AI (M6)

- The default model (`google/gemini-3.5-flash-lite`, in `shared/ai/models.ts`) is listed on OpenRouter but not yet
  tried with the real prompts. The `AI_MODEL` secret overrides it for every feature.
- Set-up is manual: put a credit limit on the OpenRouter key (a few dollars a month, the last line
  of defence), then `supabase secrets set OPENROUTER_API_KEY=… ALLOWED_USER_ID=<your user id>` and
  `pnpm functions:deploy`. Until then every AI feature falls back to doing it by hand.
- The monthly budget and the "this month" window follow Dhaka's calendar. Cost comes from
  OpenRouter's own `usage.cost`; if a provider omits it the call is logged at $0, so the key's
  credit limit matters.
- Missed-day helper: "missed" is the planner's own meaning (planned for an earlier day this week,
  not done, not skipped), so nothing shows on Monday or after a skip. The suggestion is the missed
  workout left alone longest; if today's workout has waited longer, nothing is suggested. The sentence
  is asked from the model once a day per suggestion and kept on the phone; if it doesn't name the
  workout it is dropped for the plain sentence. A workout never done on the phone counts as waiting
  longest, because history older than 12 weeks is gone.
- The 30-second repeat memory and the rate limits are per function instance and per logged call,
  so they are a guard against loops and double taps, not a precise quota.
- Quick log: a set line logs into the first untouched set of that kind (or adds one) and ticks it; a food line changes that day's check-in only by making the rating worse and adding tags and notes, so a single meal can't erase an earlier junk answer but can't mark a day clean either. "Yesterday" is recognised by the model, not by a date parser.
- Quick log can only name exercises already in the library; an unknown name is shown as "no exercise called…" and skipped.
- Voice uses Chrome's own speech recognition, which needs a network connection and asks for the microphone once; the text is sent to the AI exactly like typed text (the audio never is).
- The Voice Logger badge now has a way to progress, but still only counts the sets in the phone's 12-week window.
- Weekly recap: shown on Today only from Saturday to Monday; older recaps are stored (synced) but have no screen yet. Two phones could both write one for the same week; the unique index rejects the second, the same class as daily and food logs.
- The ai function was only smoke-tested in Node with stubs (no Deno here, no real OpenRouter call).

### Awards

- Medals: gold is a distinct metal colour, not honey (honey stays for XP, records and today).
  The 5-rung workouts ladder is bronze, bronze, silver, gold, gem; 4-rung ladders are bronze,
  silver, gold, gem; 3-rung ladders stop at gold. Only 3 gems exist (250 workouts, 52-week
  streak, 1,000 t).
- Records medals count distinct sets that beat a record, not each kind (a heavier weight that
  also raises the e1RM is one record).
- Comeback Kuma: two workouts at least 15 days apart (14 full days off). Perfect Week: five
  training days in a week whose recorded goal was five or more. Clean Week uses 5 clean or
  mostly-clean days and Clean Month 4 such weeks in a row, whatever the clean-day goal setting.
  Bodyweight Bench uses the barbell "Bench Press" and the latest weigh-in; it stays locked until
  there is one. Plate Club is a heaviest-weight record of 100 kg or more on any exercise.
- Pool Explorer and Voice Logger are judged on what is on the phone (12 weeks of workouts). An
  award earned stays earned. Voice logging itself arrives in M6.
- Awards are checked right after the write that can earn them; one earned from a food answer,
  weigh-in or machine setup is saved quietly (no toast yet; celebrations are M5.3).
- `session_stats` is filled in by the award check, so workouts finished before M5.2 get their
  row the first time it runs.

### Kuma and celebrations

- The goal (week card, goal bonus, perfect week) counts days trained, not workouts: two
  workouts on one day are one day.
- At risk means the goal can't be reached on Mon–Fri alone any more (a weekend workout still
  counts). Kuma looks worried and says "Almost there!"; it never blocks anything.
- Confetti is skipped for people who ask for reduced motion.

### Today and demo history (1 Dec feedback pass)

- Consistency calendar: month days are about 44 px. The Year view's mini months are tap targets for whole months, not days. Workouts older than the phone's 12-week window aren't on the phone, so older months show check-ins and food only.
- Page transitions use the browser's View Transitions (Chrome on Android has them); elsewhere pages switch without animation.
- Demo history (Profile › Diagnostics) can only be loaded before the first real workout, and goes through the real finish path, so it earns records, XP and awards. Food answers and weigh-ins are written directly and don't pay food XP. "Remove demo history" takes everything back; it syncs to the server like any other data.
- Theme: the choice is saved in Settings (synced) and in localStorage for the pre-paint script, so another device picks it up after its first sync.

### Plan rework (M6.5)

- Deploy order matters: `pnpm db:push` first (the migrations move routines to the library), then the app. An updated phone talking to an old database, or an old phone to the new one, fails to sync until both are updated. Open the app online once after updating so the moved week and skips come down.
- If two routines shared a weekday before, the first in list order kept the day; the other stays in the library, off the plan.
- Defaults chosen: the weekly goal stays manual (a hint shows when it differs from the planned days); a routine can sit on several days of one program, at most one routine per day; programs no longer have unscheduled "extras" (anything off-plan starts from the Start sheet and still counts).
- A skipped day that you do anyway counts as done.
- Skips are per weekday, not per program: skipping Wednesday then switching program mid-week skips the new program's Wednesday too.
- The ready countdown uses Kuma's "motivated" pose (headband, fists up); there is no dedicated fighting-stance art yet. A new pose drops in by name (src/features/workout/ready-countdown.tsx). The countdown isn't saved: reopening the app mid-countdown goes straight to the workout.
- The focus body map is hand-drawn SVG (src/features/workout/body-map.tsx): side delts and forearms are on the front figure, traps on the back. Each muscle is focusable and has a label; the figure's shapes are under the 44 px target for small muscles (forearms, side delts), tap the list below to remove.
- Choose a focus ranks by pool membership, then usual picks, then time since last done; with no history every muscle shows as "not yet" and highlighted. Counts are 1–4 per muscle.
- Routines created by the migration and templates share ids across programs, so editing "Legs" in one program changes it in every program that uses it (Duplicate makes a separate one).

### Stats periods (pilot-week feedback)

- Periods are Week, 2 weeks (last week plus this one, Monday to Sunday), Month (calendar) and 3 months (three calendar months ending with the chosen one). Each always shows the current window (no stepping back; History covers older workouts). Stats opens on this week each time; the choice isn't remembered.
- The current window is compared with the same number of days at the start of the one before ("vs this point last month"), so a part-done month isn't measured against a whole one.
- Sets per muscle counts each exercise's main muscle only (secondary muscles are not credited). The 10–20 sets-a-week target is fixed in code (`WEEKLY_SET_TARGET` in src/domain/periods.ts), not a setting yet. Longer windows average over the weeks since your first workout, up to today.
- Sets per muscle shades the whole group on the body figure (all of Back's muscles share Back's level), since sets are counted per group. The figure is decoration for screen readers; the tiles carry the numbers.
- Strength, Last trained and food stats don't follow the period picker.

### Push

- A reminder's `push_log` row is written before sending, so a failed send isn't retried that day (the next run is past its 15-minute window anyway). Failures are now returned in the function's response (`failed`), readable from `net._http_response`.

### Plates

- You load by hand: pick a side, tap plates in the rack, tap a plate on the bar to take it off. A plate on the bar is as narrow as the plate (11–20 px), under the 44 px touch target; fine so far, revisit if mis-taps happen. Plates and the bar use fixed colours (`--plate-*`, `--bar-*`) in both themes; the screen adds each side against half the goal. Nothing is suggested and nothing is saved except the bar weight, which is one remembered value, not per exercise. Plate sizes come from settings (`plates_kg`) with no editor yet.
- Body weight moved off Today's folders; it's still the Body weight card in Profile.

## Not yet verified on a real device

- [ ] Quick log by voice on the S24 (microphone prompt, a spoken set, the confirm list)
- [ ] AI: one real call from the phone once the key is set (and the cost showing in Profile › AI)
- [ ] Push reminders on the S24: permission prompt, a real notification, tap opens the app
- [ ] Chime, vibration and wake lock on the Samsung S24 in Chrome
- [ ] Offline workout at the gym, then sync when back online
- [ ] Camera/gallery picker and photo upload on the S24 over mobile data
- [ ] Installed PWA: update prompt and reopening mid-workout after Chrome is killed
