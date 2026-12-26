# Fitness Tracker

A workout log I'm building for my own gym sessions.

I used to keep my workouts in a notes app. That works for writing things down, but not for looking back: it's hard to see whether a lift is going up, or which muscles I haven't trained lately. This app stores every set I do, so I can log a workout quickly, look up what I lifted last time, and track my progress on each exercise.

## Who built what

I designed the app and built the first version of the backend myself: the data model, the API for exercises, workouts and sets, the validation rules and the first tests. I also built the first screen, the exercise list. [This commit](https://github.com/jassi-singh02/fitness-tracker/tree/a8f996dc2ebbc1a1182818ef07c698bea6609491) is the code as I wrote it.

I built the rest with [Claude Code](https://claude.com/claude-code), following the plan in [ROADMAP.md](ROADMAP.md): logging several sets at once, workout labels, progress tracking, stricter rules, most of the tests, and the workout and progress screens. I planned the features and made the main design choices, and Claude wrote the code.

## What works today

**Backend**

- Add, edit, list and delete exercises, each with a primary muscle and any secondary muscles
- Log workouts by date, and several sets at once, saved all or nothing
- Names each workout from what was trained, like "Chest & Triceps"
- Tracks progress per exercise: estimated one-rep max, best added weight, or longest hold
- See the full history of any exercise, newest first
- Handles weighted, bodyweight, assisted and timed exercises. An assisted pull-up is saved as a negative weight and a weighted one as a positive, so progress stays on one line.
- Exercises with history are archived instead of deleted, so past workouts are never lost

**Frontend**

- Built for one hand on a phone, in light and dark mode
- Log sets with quick entry (3 × 8 @ 235) or a "same again" button, and fix mistakes by tapping a set
- Create exercises, with a warning if a similar one exists
- See each exercise's progress as a chart
- Behind a password, and installs on a phone's home screen like an app. It opens without a signal, but needs one to load or save workouts.

**Next:** showing last time's numbers while I log, a full history for each exercise, and better charts. The full plan is in [ROADMAP.md](ROADMAP.md).

## Built with

- **Backend:** Python, FastAPI, SQLModel, PostgreSQL, pytest
- **Frontend:** React, TypeScript, Vite, TanStack Query, React Router, Vitest

## How the data fits together

- A **workout** is one gym day.
- Each workout has many **sets**. A set stores its weight, plus either reps or seconds.
- Each set belongs to one **exercise**, which is created once and reused.

Weights are in pounds, and dumbbell weights are per hand.

## Run it locally

You'll need Python 3.14, Node 22.12 or newer, and PostgreSQL.

**1. Create a database**

```bash
createdb fitness
```

**2. Start the API**

```bash
cd server
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

Create `server/.env` with your own Postgres username and password:

```
DATABASE_URL=postgresql+psycopg://USER:PASSWORD@localhost:5432/fitness
```

Choose a password for the app, and add the two lines this prints to `server/.env`. The API won't start without them.

```bash
python make_password.py
```

Then start it. The tables are created the first time it runs.

```bash
uvicorn main:app --reload
```

The API runs at `http://127.0.0.1:8000`, and you can try every route at `http://127.0.0.1:8000/docs`.

**3. Start the frontend**

In a second terminal, create `client/.env`:

```
VITE_API_URL=http://127.0.0.1:8000
```

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173`.

## Deploy it on Railway

One Railway service runs the whole app: the [Dockerfile](Dockerfile) builds the frontend, and the API serves it.

1. Create a Railway project with a PostgreSQL database and a service that uses this repo.
2. Set three variables on the service: `DATABASE_URL` to `${{Postgres.DATABASE_URL}}`, and `APP_PASSWORD_HASH` and `JWT_SECRET` from `python make_password.py`, without the quotes around them. Use different values from your local ones.
3. In the service's settings, set the healthcheck path to `/health`, so a version that can't start never replaces one that works. Then generate a domain.
4. Open it on your phone. On an iPhone, tap Share, then Add to Home Screen. On Android, use Install app in Chrome's menu.

A login lasts 30 days. To change that, set `LOGIN_DAYS`. To log out every device, change `JWT_SECRET`.

## Run the tests

```bash
cd server
source venv/bin/activate
pytest
```

The backend tests use a temporary in-memory database, so they never touch your real data.

```bash
cd client
npm test
```

The frontend tests use a fake API, so nothing needs to be running.
