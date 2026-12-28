# Fitness Tracker Roadmap

Updated Dec 28, 2026.

## What this is for

An app I use every time I train. It has three jobs:

1. **Track:** log a set in a few seconds, one-handed, between sets.
2. **Look back:** see what I did on any day, and everything I've done on any exercise.
3. **See progress:** charts that show whether I'm getting stronger over time.

If a feature doesn't make one of those three better, it goes in Later.

## How to read this

- `[x]` is built and working. Don't rebuild or rename it.
- `[ ]` is still to do.
- If this doc and the code disagree, ask before changing either one.

**Where things stand:** the backend (Python, FastAPI, Postgres) and the frontend (React) are built, and the app is live on Railway behind a login. Tracking works, and so does looking back at any workout or exercise. The redesign, live since Dec 27, 2026, also built about half of Phases 8 and 9. Each exercise still has one chart.

**Next step:** log real workouts on the live version for a week (Phase 7), then use what I learn to order Phase 8.

| Phase | What it gives me |
| --- | --- |
| 7. Finish shipping | Real workouts are safe to log, and my old ones are in the app |
| 8. Faster logging | Last time's numbers in front of me at the gym |
| 9. History | Every set I've done, easy to find |
| 10. Better charts | Clear progress for every kind of exercise |

Phases 8–10 need no new tables or columns, so they can't put logged workouts at risk.

---

## Phase 7: Finish shipping

- [x] Login: one password, no sign-up, a token that lasts 30 days
- [x] Installable on a phone (PWA). It opens without a signal, but loading and saving need one.
- [x] Deploy on Railway with a managed Postgres
- [x] Back up the live database every day (the `daily-backup` job on Railway)
- [x] Restore one backup once, to prove it works (Dec 26, 2026: all 180 workouts came back)
- [x] **Import my old notes-app history**, so the charts and history start with my past workouts. A one-time Python script that follows [How the notes map to rows](#how-the-notes-map-to-rows):
  - [x] Match each name in the notes to one exercise, so "bench" and "bench press" don't become two. I check the list before anything is saved.
  - [x] List every line it can't read instead of guessing or skipping it
  - [x] Try it on my local database first, and compare a few days with the notes
  - [x] Back up the live database, then run it there once. Running it twice must not add the workouts twice.
- [ ] Log real workouts on the live version for a week, and write down everything that's slow or annoying. Use that list to reorder Phase 8.
- [x] README: data model diagram
- [ ] README: live link, `/docs` screenshot, progress chart screenshot

## Phase 8: Faster logging

- [x] **Show last time.** Logging an exercise shows its sets from the previous workout.
- [x] **Start from last time.** The first set starts at last time's weight and reps, ready to adjust.
- [x] **Continue today's workout.** If today already has one, the main button opens it instead of starting another.
- [x] **Recently used first.** Adding an exercise to a workout lists the ones I did lately at the top.
- [ ] **Search while adding an exercise.** The Exercises tab has search, but the list inside a workout doesn't.
- [x] **Edit an exercise.** Rename it and change its muscles.
- [ ] **Archive an exercise.** Archive and unarchive it from the app. The API already does this.
- [ ] **Fix a workout.** Edit its date and notes. The API already does this too.

## Phase 9: History

- [x] **Exercise page.** Tapping an exercise shows its chart, then every set I've done, grouped by day, with notes.
- [x] **Workouts by month.** The workout list is grouped by month.
- [ ] **Filter workouts** by main muscle group.
- [ ] **What haven't I trained lately?** Each main muscle group with the days since I last trained it. This was one of the reasons for building the app.

Backend: nothing to add. Both can be worked out from `GET /workouts`, which already sends dates and `muscle_groups`.

## Phase 10: Better charts

- [x] **Bodyweight reps.** The chart shows the most reps in one set, so going from 5 to 12 pull-ups is a rising line.
- [ ] **Added weight on bodyweight moves.** That chart ignores weight, so 8 reps with 25 lb added score lower than 12 with none. See the first question below.
- [x] **Time range.** 3 months, 6 months, 1 year or all.
- [ ] **Personal records.** Mark them on the chart, and say so when a set I just logged is one.
- [ ] **More than one view for weighted lifts.** Estimated 1RM stays the default. Add heaviest weight and total volume (weight × reps, added up per workout).
- [ ] **Weekly sets per muscle group.** Shows whether my training is balanced and consistent.

Design questions, to answer before building:

- **Bodyweight reps:** a set of 8 with 25 lb added and a set of 12 with none aren't comparable. Keep charting reps at any weight, or chart reps at one chosen weight, or only unweighted sets?
- **Records:** does a rough estimate (more than 10 reps) count as a 1RM record?
- **Weekly sets:** do secondary muscles count? The workout label ignores them.

---

## Later

Not needed for the three jobs above, or waiting on a reason to build them.

- **Logging without a signal.** Save sets on the phone and send them when it reconnects. Move this up if the week of real use shows the gym's signal is a problem.
- **Export everything to CSV**
- **Workout templates**, like a saved push day
- **Rest timer**
- **Cardio distance:** a new optional column, and `measured_by = distance`
- **Weigh-ins:** an optional `bodyweight` on `Workout`, which would allow a true e1RM for bodyweight moves

**Before the first change to a table:** set up migrations with Alembic. `create_all` only creates missing tables; it never updates existing ones, and dropping a table is no longer an option once it holds real workouts.

---

## Already built

- [x] **Phase 5, backend:** exercises, workouts and sets; several sets saved at once, all or nothing; workout labels; progress per exercise; the integrity rules below; tests
- [x] **Phase 6, frontend:** exercise list, workout logger and progress chart, with tests

A database created before Phase 5 needs `server/sql/phase5.sql` run once. My local one is done, and the live one was created after Phase 5, so it doesn't need it.

The full Phase 5–7 checklists are in this file's git history.

---

## Reference: data model and rules

The app has four tables. Real workout notes are organized by gym day: a `Workout` holds many `SetEntry` rows, and each set points at one `Exercise`. `ExerciseSecondaryMuscle` records each exercise's secondary muscles.

```
Workout (2024-09-18 → label computed: "Chest & Triceps")
 ├── SetEntry → Bench Press       165 × 6
 ├── SetEntry → Bench Press       165 × 6
 ├── SetEntry → DB Incline Press   60 × 7
 ├── SetEntry → DB Incline Press   60 × 6
 └── ...
```

### How the notes map to rows

One note line becomes one row per working set; warm-ups aren't logged (mention one in a set's note if it matters). `bench press: 135lbs - warm up 165lbs 2x6` becomes:

| Set | Weight (lb) | Reps |
| --- | --- | --- |
| 1 | 165 | 6 |
| 2 | 165 | 6 |

`2x5-6` means one set of 6 and one set of 5, so each set stores its actual reps. No range parsing needed.

### `Exercise` — the movement, created once and reused

| Field | Type | Example |
| --- | --- | --- |
| `id` | int, primary key | 1 |
| `name` | str, unique ignoring case, never blank | Bench Press |
| `muscle_group` | primary muscle, one of the 44 in `MuscleGroup` | Chest |
| `load_type` | `external` / `bodyweight` | external (Bench), bodyweight (Pull-up) |
| `measured_by` | `reps` / `time`, default `reps` | reps (Bench), time (Plank) |
| `archived_at` | date or None | set when an exercise with history is "deleted" |

### `ExerciseSecondaryMuscle` — secondary muscles, one row per exercise–muscle pair

| Field | Type | Example |
| --- | --- | --- |
| `exercise_id` | int, FK → `exercise.id`, part of the primary key | 7 (Pull-up) |
| `muscle_group` | one of the same 44, part of the primary key | Rear Delts |

Pull-ups hitting rear delts, biceps and forearms = three rows with `exercise_id = 7`. The API never shows rows: clients send and receive `secondary_muscle_groups` as a list, and the route writes one row per item.

Primary and secondary muscles share one list. Secondaries are for recording only; the day label reads primary muscles alone, so they never change a label.

### Fixed lists

`MuscleGroup`, `LoadType` and `MeasuredBy` are Python enums in `server/models.py`, and Pydantic rejects anything off the list with a 422. Two things to know:

- Postgres stores them as its own enum types, so adding a muscle later takes one line in Python **and** an `ALTER TYPE musclegroup ADD VALUE ...` in the database. `client/src/types.ts` has a copy of the list to update too.
- Postgres stores the enum's *name* (`upper_chest`), while the API sends its *value* (`Upper Chest`). This matters when writing raw SQL.

### `Workout` — one gym day

| Field | Type | Example |
| --- | --- | --- |
| `id` | int, primary key | 12 |
| `performed_on` | date, default today | 2024-09-18 |
| `notes` | str or None | optional |

### `SetEntry` — one set

| Field | Type | Example |
| --- | --- | --- |
| `id` | int, primary key | 301 |
| `workout_id` | int, FK → `workout.id`, cascade on delete | 12 |
| `exercise_id` | int, FK → `exercise.id`, restrict on delete | 1 |
| `weight` | float, lb, signed; dumbbells per hand | 165 (bench), -18 (18 lb assist), 0 (bodyweight), 25 (25 lb added) |
| `reps` | int or None | 6 |
| `duration_seconds` | float or None | 60 (plank) |
| `note` | str or None | mag grip, momentum?, warmed up at 135, other gym |

Exactly one of `reps` / `duration_seconds` is filled, matching the exercise's `measured_by`. A bodyweight set sent without a weight is saved as 0.

The date lives on `Workout`, not on each set; a set gets its date through `workout_id`. There is no `set_number`: sets are saved in the order they're sent, ids only climb, so ordering by `id` gives set order. The frontend numbers rows for display.

### Main muscle groups — for labels only

The 44 detailed muscles are too fine for a day label, so each one rolls up into one of 9 main groups, the same sections `MuscleGroup` is organized by in `models.py`. This is a lookup in Python. It isn't stored, and it doesn't change what an exercise can be tagged with.

| Main group | Detailed muscles |
| --- | --- |
| Chest | Chest, Upper Chest, Lower Chest, Serratus |
| Back | Back, Lats, Teres Major, Rhomboids, Traps, Upper Traps, Mid Traps, Lower Traps, Lower Back |
| Shoulders | Shoulders, Front Delts, Side Delts, Rear Delts, Rotator Cuff |
| Biceps | Biceps, Brachialis, Brachioradialis |
| Triceps | Triceps, Triceps Long Head, Triceps Lateral Head, Triceps Medial Head |
| Forearms | Forearms, Forearm Flexors, Forearm Extensors |
| Legs | Legs, Quads, Hamstrings, Glutes, Glute Medius, Adductors, Abductors, Hip Flexors, Calves, Soleus, Tibialis |
| Core | Core, Abs, Obliques, Deep Core |
| Neck | Neck |

Forearms and Neck are their own groups. The 25% rule below keeps a few sets at the end of a workout out of the label, so they're only named when they were a real part of the day. There's no combined Arms group, because it would turn "Chest & Triceps" into "Chest & Arms".

### Workout label — computed, not stored

A workout is created with just a date; exercises and sets are added as you go. Its label comes from the primary muscles of the sets logged so far. First count the sets per detailed muscle:

```sql
SELECT e.muscle_group, COUNT(*) AS sets
FROM set_entry s
JOIN exercise e ON e.id = s.exercise_id
WHERE s.workout_id = 12
GROUP BY e.muscle_group;
```

Then add those counts up into the main groups, and sort by most sets, then by name.

Label rule: a main group is named only if it has **at least 25% of the day's sets**. Back 12 / Biceps 9 / Shoulders 2 → "Back & Biceps" (Shoulders is 9%). An even three-way day (8/8/8) names all three. Roll up before applying the 25%, so a day split across Lats, Rhomboids and Traps still reads "Back". A workout with no sets yet shows just its date, and so does a day split so evenly that no group reaches 25%. The API sends `label: null` for both. Because the label is computed, it can never go stale as sets are added.

### Integrity rules

| Rule | Where it's enforced | Built |
| --- | --- | --- |
| No two exercises with the same name (ignoring case) | unique index, returned as a 409; the frontend warns about near-duplicates like "bench" vs "bench press" | yes |
| Re-creating an archived exercise's name | refused with a 409 that says to unarchive it instead, history comes back | yes |
| `load_type` never changes after creation | left out of `ExerciseUpdate`, so sending it does nothing | yes |
| `measured_by` can't change once the exercise has sets | exercise update route (409) | yes |
| Exactly one of `reps` / `duration_seconds`, matching `measured_by` | sets route (422), plus a Postgres `CHECK` backstop | yes |
| `external` exercises need a weight above 0 | sets route (422) | yes |
| `reps` and `duration_seconds` above 0 | Pydantic `Field(gt=0)` | yes |
| Weights and durations are real numbers, not `NaN` or infinity | Pydantic `FiniteFloat` (422) | yes |
| Deleting a workout deletes its sets | FK `ON DELETE CASCADE` | yes |
| An exercise with sets can't be hard-deleted | FK `ON DELETE RESTRICT`; `DELETE /exercises/{id}` sets `archived_at` instead (no sets → real delete) | yes |
| Archived exercises hide from the picker but keep their history | list route hides them unless `include_archived=true` | yes |
| No new sets on an archived exercise | sets route (422) | yes |
| A secondary muscle can't repeat the exercise's own primary | 422 on create, 400 on update | yes |
| No duplicate secondary muscles on one exercise | 422 on create, 400 on update, plus the table's primary key | yes |

### Conventions

- Weights are always stored in lb; the frontend converts if needed.
- Dumbbell weight is per hand (README).
- Two workouts on the same date are allowed; workouts list newest first, by date, then `id`.
- Gym or machine differences go in the set's `note`.

### Progress, by exercise type

| Exercise | Progress metric |
| --- | --- |
| Reps, `external` | e1RM (Epley); a 1-rep set uses its weight as-is |
| Reps, `bodyweight` | the app charts most reps in one set, whatever the weight; the API's `/progress` route returns best added load per workout (assists count up toward 0) |
| Time | longest hold per workout |

The app works these out itself, in `client/src/workoutMath.ts`. It doesn't call `GET /exercises/{id}/progress`, so a change to the 1RM formula has to be made there and in `server/progress.py`.

### Railway setup

One Railway service runs the whole app: the `Dockerfile` builds the frontend, and the API serves it. To set it up again:

1. Create a Railway project with a PostgreSQL database and a service that uses this repo.
2. Set three variables on the service: `DATABASE_URL` to `${{Postgres.DATABASE_URL}}`, and `APP_PASSWORD_HASH` and `JWT_SECRET` from `python make_password.py`, without the quotes around them. Use different values from the local ones.
3. Set the healthcheck path to `/health`, so a version that can't start never replaces one that works. Then generate a domain.
4. Open it on the phone. On an iPhone, tap Share, then Add to Home Screen. On Android, use Install app in Chrome's menu.

A login lasts 30 days. To change that, set `LOGIN_DAYS`. To log out every device, change `JWT_SECRET`.

### Request models (what the client sends)

- **`ExerciseCreate`** — `name`, `muscle_group`, `load_type`, `measured_by` (default `reps`), `secondary_muscle_groups` (default `[]`)
- **`ExerciseUpdate`** — any of `name`, `muscle_group`, `measured_by`, `archived_at`, `secondary_muscle_groups`. No `load_type`, so it can't change. Sending `archived_at: null` unarchives.
- **`WorkoutCreate`** / **`WorkoutUpdate`** — `performed_on`, `notes` (both optional)
- **`SetEntryCreate`** — `exercise_id`, `weight`, `reps`, `duration_seconds`, `note`. Sent as a list, even for one set. `workout_id` comes from the path, not the body.
- **`SetEntryUpdate`** — `weight`, `reps`, `duration_seconds`, `note`

Each has a matching `...Response` with `id` added. `WorkoutResponse` also carries computed fields the table doesn't have: `muscle_groups` (each main group with its set count, like `{"name": "Chest", "sets": 3}`, most sets first) and `label` (the 25% rule).

### Decisions already made

1. **Warm-ups** — not tracked. Mention one in a set's `note` if it matters. Every logged set is a working set.
2. **Bodyweight, weighted and assisted moves** — `load_type` says whether your body is the base load; each set's `weight` is the load relative to that base, signed: `-18` = 18 lb assist, `0` = pure bodyweight, `25` = 25 lb added. There is no separate "assisted" type. One pull-up exercise keeps one progress line (`-18 → 0 → +25`), and bodyweight is never stored, so day-to-day fluctuation doesn't matter. The UI shows a + Added / − Assist toggle instead of a minus sign.
3. **Variations** — grip and setup details ("mag grip") go in the set's `note`; the exercise stays one exercise.
4. **Exercise names** — "bench" and "bench press" become one canonical exercise picked from a list.
5. **Empty entries** — an exercise with no data is simply not logged.
6. **An exercise with no sets** — its history is an empty list `[]`. A 404 means the exercise itself doesn't exist.
7. **High reps** — Epley gets unreliable above 10 reps, so those points are kept but flagged (`high_reps: true`). The chart draws them as hollow dots.
8. **Where the 1RM math happens** — in Python (`server/progress.py`), after fetching the sets.
9. **Changing `measured_by`** — blocked once the exercise has sets, because old sets would stop matching.
10. **Frontend state** — server data lives in TanStack Query's cache. Changing a set re-fetches the workout on screen (its sets and label come together) and marks the workout list and progress as out of date. The keys are listed at the top of `client/src/queries.ts`.
11. **How long a login lasts** — 30 days. `LOGIN_DAYS` changes it.
