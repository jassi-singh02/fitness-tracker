# Fitness Tracker

A workout log I'm building for my own gym sessions.

I used to keep my workouts in a notes app. That works for writing things down, but not for looking back: it's hard to see whether a lift is going up, or which muscles I haven't trained lately. This app stores every set I do, so I can log a workout quickly, look up what I lifted last time, and track my progress on each exercise.

## Who built what

I designed and built the entire backend myself: the data model, the API, the validation rules and the tests. [This commit](https://github.com/jassi-singh02/fitness-tracker/tree/a8f996dc2ebbc1a1182818ef07c698bea6609491/server) is the backend exactly as I wrote it.

## What works today

**Backend**

- Add, edit, list and delete exercises, each with a primary muscle and any secondary muscles
- Log workouts by date, and the sets in each one
- See the full history of any exercise, newest first
- Handles weighted, bodyweight, assisted and timed exercises. An assisted pull-up is saved as a negative weight and a weighted one as a positive, so progress stays on one line.
- Exercises with history are archived instead of deleted, so past workouts are never lost

**Frontend**

- Shows the exercise list from the API. The rest is in progress.

**Next:** the workout logging screen, progress charts with estimated one-rep max, a login, and putting it online. The full plan is in [ROADMAP.md](ROADMAP.md).

## Built with

- **Backend:** Python, FastAPI, SQLModel, PostgreSQL, pytest
- **Frontend:** React, TypeScript, Vite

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

## Run the tests

```bash
cd server
source venv/bin/activate
pytest
```

The tests use a temporary in-memory database, so they never touch your real data.
