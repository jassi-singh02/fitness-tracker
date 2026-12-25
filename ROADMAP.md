# Fitness Tracker Roadmap: Phases 5–7

Updated Dec 25, 2026. This replaces the older planning docs in `plans/`.

- `[x]` is built and working. Don't rebuild or rename it.
- `[ ]` is still to do.
- If this doc and the code disagree, ask before changing either one.

**Where things stand:** Phase 5 (backend) and Phase 6 (frontend) are done and work together locally. In Phase 7, the login (7a) is built and the app is ready to deploy on Railway (7b), but it isn't online yet.

---

## Data model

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
| Reps, `bodyweight` | best added load per workout (assists count up toward 0) |
| Time | longest hold per workout |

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

---

## Phase 5 — Real data model (backend)

### 5a — Exercise model

- [x] Rename `group` → `muscle_group` in the models and routes
- [x] Add `load_type`, `measured_by` and `archived_at`
- [x] Switch `muscle_group` to a fixed list

### 5b — Tables

- [x] `Workout`
- [x] `ExerciseSecondaryMuscle`, sent and returned as a list
- [x] `SetEntry`, with foreign keys to `workout.id` (cascade) and `exercise.id` (restrict)

### 5c — Routes

- [x] `POST`, `GET`, `PATCH` and `DELETE` for `/exercises`, with muscle group and archived filters on the list
- [x] `DELETE /exercises/{id}` — archives when the exercise has history, deletes when it doesn't
- [x] `POST`, `GET`, `PATCH` and `DELETE` for `/workouts`, with `start` and `end` date filters on the list
- [x] `GET /workouts/{id}` — the day with all its sets
- [x] `GET`, `PATCH` and `DELETE` for `/sets/{id}`
- [x] `GET /exercises/{id}/sets` — one lift's history across all days, newest first
- [x] `POST /workouts/{id}/sets` takes a **list** of sets, saved in one transaction (all or nothing), and returns them as a list. Status codes: 404 for a missing workout, 422 for a missing or archived exercise. If any set is invalid, none are saved. The frontend's 3 × 8 @ 235 quick entry and "+ same again" button both just build this list.
- [x] Add the computed `muscle_groups` and `label` to workout responses (see Workout label)

### 5d — `GET /exercises/{id}/progress`

- [x] Estimated 1RM per workout, using Epley: `e1RM = weight * (1 + reps / 30)`
- [x] A session = one `Workout`: compute e1RM for each set, keep the best per workout
- [x] Metric depends on exercise type (see Progress, by exercise type)

### 5e — Close the gaps in the rules

- [x] Unique exercise names, ignoring case: a unique index on `lower(name)`, and a 409 on create and rename
- [x] Take `load_type` out of `ExerciseUpdate`. Changing it would change what past sets mean.
- [x] Postgres `CHECK`: exactly one of `reps` / `duration_seconds`
- [x] `PATCH /exercises/{id}` with `null` for a required field such as `name` returns a 422
- [x] 500 errors carry the CORS headers, so the frontend can read them

`create_all` only creates missing tables. It won't add the index or the `CHECK` to tables that already exist, so an older database needs `server/sql/phase5.sql` run once. My local one is already done.

### 5f — Tests

- [x] Exercises and workout edits
- [x] Sets: the validation rules, 404s, and all-or-nothing saving
- [x] Workout labels: the 25% rule, the roll-up into main groups, and a workout with no sets
- [x] Progress: the 1RM math and all three metrics
- [x] Everything added in 5e

---

## Phase 6 — React frontend (local)

A small React app against the local API, with three screens. It gets used on a phone at the gym, so design for one hand: big tap targets, few steps.

- [x] Scaffold with **Vite** in `client/`
- [x] Add **CORS** middleware to FastAPI
- [x] Put the API base URL in a Vite env variable (`VITE_API_URL`)
- [x] Remove the unused `useState` line in `App.tsx` that made `npm run build` fail
- [x] Tests with Vitest and Testing Library (`npm test`)

Screens, scope kept tight:

1. **Exercise list**
   - [x] See all exercises, with loading, error and empty states
   - [x] Create a new one
2. **Workout logger**
   - [x] Start a workout with a date, add sets as you go
   - [x] 3 × 8 @ weight quick entry and a "+ same again" button
   - [x] + Added / − Assist toggle for bodyweight exercises
   - [x] The label fills in live
   - [x] Tap a set to fix or delete it, and delete a whole workout
3. **Progress chart**
   - [x] The exercise's progress metric over time

The API can also do these, but no screen does them yet: edit, archive or unarchive an exercise, and edit a workout's date or notes.

---

## Phase 7 — Ship it (login, deploy, docs)

### 7a — Login (before anything goes online)

Without this, anyone with the link could read, change or delete my data. The app has one user, me: one password, no sign-up and no users table.

- [x] Two new required settings, `APP_PASSWORD_HASH` and `JWT_SECRET`, in `config.py` and `.env.example`. The API should refuse to start without them. The real values go only in `.env` and the host's dashboard, never in git. I choose the password and create the hash myself.
- [x] `POST /login` checks the password against the bcrypt hash and returns a signed token (JWT) that expires. A wrong password gets a 401.
- [x] A `get_current_user` dependency, the same `Depends` pattern as `get_session`, on every exercise, workout and set route. No token, or a bad or expired one, gets a 401.
- [x] A login screen. The frontend saves the token, sends it as `Authorization: Bearer ...`, and goes back to the login screen on a 401.
- [x] Tests: every data route refuses requests without a token, a wrong password fails, and a valid token works. The existing tests need `get_current_user` overridden in `conftest.py`.

### 7b — Deploy

- [x] `requirements.txt` up to date
- [x] One service for everything: the `Dockerfile` builds the frontend and the API serves it, so there's one address and no CORS online
- [x] Installable on a phone (PWA): manifest, icons, and a service worker that lets the app open without a signal. Loading and saving workouts still needs a connection.
- [ ] Deploy it on Railway with a managed Postgres; set `DATABASE_URL` and the login settings in their dashboard, never in git
- [ ] Log real workouts on the live version for a week

### 7c — README

- [x] What the project is for, who built what, and how to run it
- [ ] Data model diagram, the 1RM decision, live link, `/docs` screenshot, progress chart screenshot

---

## Open questions

Ask me about these when you reach them.

- **How long a login lasts (7a).** Set to 30 days for now, the suggestion that was here. `LOGIN_DAYS` changes it.

## Later (adding these doesn't touch existing data)

- Cardio distance — a new optional column, `measured_by = distance`
- An optional `bodyweight` weigh-in on `Workout`, which would allow true e1RM for bodyweight moves
- Importing old notes-app history — a one-time script; parked

## Notes on order

Finish Phase 5, then build React (Phase 6) before deploying (Phase 7). Deploying the API first would de-risk deployment early, but building against the local API keeps every moving part on my own machine.

Next step: deploy it (7b).
