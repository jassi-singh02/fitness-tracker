Restyle my Fitness Tracker frontend to match the design in the `design/` folder at the root of this repo.

**Read first, in this order**
1. `design/DESIGN.md`, all of it. It is the source of truth for the look and behavior.
2. `design/tokens.css`.
3. Every image in `design/screens/`. Open them and look, because they are the target.
4. `design/reference/02-workout-today.html` and `design/reference/03-add-set.html` for exact measurements, and `design/reference/prototype.html` for how the main flow behaves.
5. My code: everything in `client/src/`, then the routes and models in `server/`, so you know what the API really returns.

**What this project is**
A workout log I use on my phone at the gym. The backend is FastAPI, SQLModel and Postgres in `server/`. The frontend is React and TypeScript with Vite in `client/`. My notes may be older than the code, so where they disagree, trust the code.

**What I want**
- Every existing screen restyled, and the workout flow reorganized into the three screens in DESIGN.md: Workouts, Workout and Add set.
- Finished, working code. If a CLAUDE.md or other note in this repo says to teach me or leave TODOs, ignore that for this work.
- Keep my API calls, types and working logic. Change how things look and are arranged, and only touch data code where a screen needs it.

**How to build it**
1. Make a branch called `supergraphic-ui`.
2. Install the fonts with `npm i @fontsource-variable/unbounded @fontsource-variable/outfit` in `client/` and import them in `main.tsx`. Bring the tokens in from `design/tokens.css` by copying it to `client/src/styles/tokens.css`. Copy the files in `design/assets/` to `client/public/`, then set up the favicon, the Apple touch icon and a web manifest.
3. Build the shared parts first: Button, SetLine (one weight and its circles), Stepper, ListRow, ScreenHeader, TabBar, and the Loading, Empty and Error states. Use plain CSS or CSS Modules, whichever the repo already uses. Do not add a UI library or Tailwind.
4. Then one screen at a time, in this order: Workout, Add set, Workouts, Add exercise, Exercises, One exercise and Progress, New exercise. Commit after each one.
5. Put the sums in one small file with tests: grouping sets by weight, naming a workout from its muscle groups, and estimated max. If there is no test runner in `client/`, add Vitest.

**Use only real data.** Everything in the design files is sample data. Do not hardcode any of it, and do not invent fields. If a screen needs something the API does not return (for example "last time", or whether a workout is finished), work it out from what the API already gives you. If that is not possible, or would take a lot of extra requests, stop and tell me what backend change you suggest. Do not change `server/` or the database without asking me.

**Check your work**
- Run lint, type check, tests and the production build after each screen.
- If you can open a browser, take a screenshot at 390 x 844 and compare it with the matching image in `design/screens/`. Fix what is different, then check 320px wide too.
- Try long exercise names, six or more sets at one weight, a workout with no sets, and the server being off.

**Make it stick**
Add this section to the `CLAUDE.md` at the repo root (create the file if there is none, and keep whatever is already there):

    ## Design
    Before any UI work, read `design/DESIGN.md` and look at the matching image in `design/screens/`.
    Use the variables in `client/src/styles/tokens.css`. No raw hex values, no new fonts, no UI library.
    Reuse the shared components before making a new one. One orange button per screen.
    For a screen that is not drawn, follow "Screens not drawn yet" in DESIGN.md.
    If a request conflicts with DESIGN.md, say so before building it.

**Before you write code,** reply with a short list: which files you will change, anything in the design my API cannot support yet, and any feature of mine that has no place in the new design. Then wait for my go-ahead.
