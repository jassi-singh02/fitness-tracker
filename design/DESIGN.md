# Supergraphic: the design for Fitness Tracker

A phone-first workout log. White page, plum text, one orange button. Bright color is saved for the sets you have done.

The look comes from Ultramodern Revival, the late-1990s return to 1970s supergraphics: bold parallel stripes, sleek pills and circles, lots of white. Keep the boldness in the shapes and the color. Keep the layout quiet.

## What wins when things conflict

1. **Speed in the gym.** Logging another set at the same weight takes two taps from the workout screen: Add set, then Log set.
2. **What have I done?** Today's sets are readable at arm's length without scrolling past anything else.
3. **One job per screen.** If a screen needs a second main button, it is two screens.
4. The look.

## Files

| Path | Use it for |
| --- | --- |
| `tokens.css` | Every color, font, size and radius. Import once, then use the variables. |
| `screens/*.png` | What each screen should look like, at 390 x 844 (saved at 2x). The target to compare against. |
| `reference/*.html` | The same screens as plain HTML. Read these for exact sizes and spacing. |
| `reference/prototype.html` | Clickable version of the main flow. Read it for behavior. |
| `assets/supergraphic-corner.svg` | The stripes on the Workouts screen. |
| `assets/icon.svg`, `icon-180/192/512.png` | Favicon, Apple touch icon and web manifest icons. |

The reference HTML uses inline styles because it was exported from a design tool. Copy its measurements, not its structure. All workouts in it are sample data.

## Rules

- One orange button per screen: the next step. Everything else is a pale pill (`--panel`) or plain text.
- One circle is one set. The number in it is the reps, or the seconds for a timed exercise.
- Group sets by weight: one line per weight, in the order each weight was first used. Several sets at 170 share a line.
- Set colors follow the order of exercises within that workout, not the exercise or the muscle group. On a page about one exercise, use `--set-1`.
- Color is never the only signal. Every circle has its number and every line has its weight.
- Stripes appear once, in the top right corner of Workouts. Never behind text, never as decoration elsewhere.
- Pills and circles for controls, 2px `--panel` lines between rows. No shadows, no cards, no gradients, no emoji.
- Unbounded is for titles, weights, stepper numbers and the main button. Everything else is Outfit.
- Units sit beside the number, smaller and in `--soft`.
- Plain words on buttons: Add set, Log set 4, Add exercise, Finish. Sentence case.
- Dates read "Sun 20 Dec". Weights are in pounds. Reps for one weight read "170 × 6, 6, 5".

## Screens

### Workouts (`01-workouts.png`)
The history. Title, month, stripes in the corner. Each row has the day number and weekday, the workout's name, and its exercises on one line that cuts off with an ellipsis. Rows are 80px tall.

- The name is worked out, not typed: every primary muscle group with at least 25% of the sets, most sets first, joined with "&". No sets yet reads "New workout".
- An unfinished workout is the top row and reads "In progress, 10 sets".
- The button says "Continue workout" when one is in progress, otherwise "Start workout".
- Rows from another month get a small month heading.

### Workout (`02-workout-today.png`, `06-past-workout.png`, `07-new-workout-empty.png`)
What I have done, and nothing else. Name, "Today, 10 sets", then one section per exercise: its name, "Add set" on the right, and its set lines. "Add exercise" is pinned to the bottom in the pale style.

- "Finish" goes back to Workouts.
- A past workout is the same screen with its date in place of "Today".
- Sections stay in the order the exercises were started.

### Add set (`03-add-set.png`, `04-add-set-after-logging.png`)
For one exercise. Today's sets on top, one "Last time" line, then weight, reps and the button.

- Prefill weight and reps from the last set today. If there is none, use the first set from last time.
- Minus and plus change weight by 5 lb and reps by 1. Tapping the number itself opens the number keyboard, so any weight can be typed.
- "Log set 4" saves and stays on this screen, so the new circle appears and the button becomes "Log set 5".
- "Undo" appears in the top right only after logging something on this visit.
- While saving, disable the button so a double tap cannot log twice. If it fails, keep the numbers and show the error above the button.
- Tapping an existing circle opens the same screen filled with that set: the button says "Save" and "Delete set" replaces Undo.

### Add exercise (`05-add-exercise.png`)
A list to pick from. Each row has the name and what was done last time. Leave out exercises already in this workout. Tapping one opens Add set.

### Bodyweight and timed exercises (`08-bodyweight-and-timed.png`)
- Bodyweight with nothing added reads "Bodyweight". Added weight reads "+15 lb". Assistance is a negative weight and reads "−30 lb".
- Timed exercises show seconds in the circles and end in "sec". With no added weight, the line reads "Hold". On Add set, the reps stepper becomes seconds and moves by 5.

### Exercises (`09-exercises.png`)
Search, muscle group pills that scroll sideways, rows with name, group and when it was last done. "New exercise" is the button. Archived exercises are hidden.

### One exercise, and Progress (`10-exercise-and-progress.png`)
Best estimated max, the set it came from, one thick orange line, 3M / 6M / 1Y / All, then past sessions using the same set lines.

- Estimated max is weight × (1 + reps / 30). One rep counts as the weight itself.
- For bodyweight exercises, chart the most reps. For timed ones, the longest hold.
- The Progress tab is this same view with an exercise picker in place of the title.
- With fewer than two sessions, show the number and "Log this again to see a line here."

### New exercise (`11-new-exercise-error.png`)
Labels above fields, two-way pills for load and for reps or time. Errors go under the field they belong to, in `--error`, with a 3px outline on the field. Edit uses the same form.

### Screens not drawn yet
Build them from the same parts: title at the top left, one column, one orange button at the bottom. Login is the title, two fields and "Log in", with the stripes in the corner.

## States every screen needs

- **Loading:** pale `--panel` bars where the rows will be. No spinner, no shimmer.
- **Empty:** one sentence in `--soft` that says what to do. The main button stays.
- **Error:** what went wrong in plain words, then a pale "Try again" pill. Never show raw API text.
- **Deleting:** ask first, and name the thing: "Delete this set of 170 × 6?"

## Layout and access

- Design for 390px wide and check 320px and 430px. On larger screens, center the column at 480px.
- Respect safe areas with `env(safe-area-inset-*)`. The screenshots leave about 44px at the top for the phone's status bar. Do not add that space in a desktop browser.
- Tap areas are at least 44px. Set circles are drawn at 42px, so give the button around them a little more.
- Inputs are at least 16px text so iPhone does not zoom in.
- Use real buttons, links, labels and headings. Icon-only buttons need an `aria-label`. Keep focus visible.
- A set circle needs a spoken label such as "Set 2, 170 pounds, 6 reps".
- Text contrast is at least 4.5 to 1. Never put white text on the orange, teal or gold.
- Little motion: the new circle may pop in once, under 200ms, and not at all with reduced motion on.
- Light only for now.
