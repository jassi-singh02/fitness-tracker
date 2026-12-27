export type Exercise = {
    id: number;
    name: string;
    muscle_group: MuscleGroup;
    secondary_muscle_groups: MuscleGroup[];
    load_type: "external" | "bodyweight";
    measured_by: "reps" | "time";
    archived_at: string | null;
    last_performed_on: string | null;               // null means never done
    last_sets: SetEntry[];                          // from that day, in the order they were done
}

// What the client sends to create an exercise
export type NewExercise = Pick<Exercise, "name" | "muscle_group" | "secondary_muscle_groups" | "load_type" | "measured_by">

// What can change later. load_type can't, and measured_by only while the exercise has no sets.
export type ExerciseChanges = Partial<Omit<NewExercise, "load_type">>

// One set. weight is in lb: negative means assisted, 0 means bodyweight only.
// Exactly one of reps / duration_seconds is filled.
export type SetEntry = {
    id: number;
    workout_id: number;
    exercise_id: number;
    weight: number | null;
    reps: number | null;
    duration_seconds: number | null;
    note: string | null;
}

// The part of a set you can type in or edit
export type SetValues = Pick<SetEntry, "weight" | "reps" | "duration_seconds" | "note">

export type NewSet = SetValues & { exercise_id: number }

export type Workout = {
    id: number;
    performed_on: string;                           // "2026-12-25"
    notes: string | null;
    muscle_groups: { name: string; sets: number }[]; // most sets first
    label: string | null;                           // "Chest & Triceps", null means nothing to name yet
    exercises: string[];                            // names, in the order they were started
}

export type WorkoutDetail = Workout & { sets: SetEntry[] }

export type ProgressMetric = "estimated_1rm" | "added_weight" | "longest_hold"

// The best set of one workout
export type ProgressPoint = {
    workout_id: number;
    performed_on: string;
    value: number;
    high_reps: boolean;                             // came from more than 10 reps, so it's a rough estimate
}

export type Progress = {
    exercise_id: number;
    metric: ProgressMetric;
    points: ProgressPoint[];                        // oldest first
}

export const MuscleGroup = {
    chest: "Chest",                          // broad: any chest work, flat pressing
    upper_chest: "Upper Chest",              // incline press, low-to-high flyes
    lower_chest: "Lower Chest",              // decline press, dips
    serratus: "Serratus",                    // ab rollouts, scap push-ups

    // Back
    back: "Back",                            // broad: general back work
    lats: "Lats",                            // pulldowns, pull-ups
    teres_major: "Teres Major",              // pulldowns, rows
    rhomboids: "Rhomboids",                  // rows with a shoulder-blade squeeze
    traps: "Traps",                          // broad traps
    upper_traps: "Upper Traps",              // shrugs
    mid_traps: "Mid Traps",                  // wide-grip rows, face pulls
    lower_traps: "Lower Traps",              // Y-raises
    lower_back: "Lower Back",                // deadlifts, back extensions

    // Shoulders
    shoulders: "Shoulders",                  // broad: general shoulder work
    front_delts: "Front Delts",              // overhead press, front raises
    side_delts: "Side Delts",                // lateral raises
    rear_delts: "Rear Delts",                // reverse flyes, face pulls
    rotator_cuff: "Rotator Cuff",            // external rotations

    // Biceps
    biceps: "Biceps",                        // broad: curls
    brachialis: "Brachialis",                // hammer curls, reverse curls
    brachioradialis: "Brachioradialis",      // hammer and reverse curls

    // Triceps
    triceps: "Triceps",                      // broad: pushdowns, close-grip press
    triceps_long_head: "Triceps Long Head",  // overhead extensions
    triceps_lateral_head: "Triceps Lateral Head",  // pushdowns
    triceps_medial_head: "Triceps Medial Head",    // reverse-grip pushdowns

    // Forearms
    forearms: "Forearms",                    // broad: grip and wrist work
    forearm_flexors: "Forearm Flexors",      // wrist curls
    forearm_extensors: "Forearm Extensors",  // reverse wrist curls

    // Legs
    legs: "Legs",                            // broad: general leg work
    quads: "Quads",                          // squats, leg press, leg extensions
    hamstrings: "Hamstrings",                // leg curls, RDLs
    glutes: "Glutes",                        // hip thrusts, squats
    glute_medius: "Glute Medius",            // side-lying raises
    adductors: "Adductors",                  // adduction machine
    abductors: "Abductors",                  // abduction machine
    hip_flexors: "Hip Flexors",              // hanging leg raises, knee drives
    calves: "Calves",                        // standing calf raises
    soleus: "Soleus",                        // seated calf raises
    tibialis: "Tibialis",                    // tib raises

    // Core
    core: "Core",                            // broad: general core work
    abs: "Abs",                              // crunches, leg raises
    obliques: "Obliques",                    // side bends, woodchops
    deep_core: "Deep Core",                  // planks, dead bugs

    // Neck
    neck: "Neck",                            // neck curls and extensions
} as const;

export type MuscleGroup = (typeof MuscleGroup)[keyof typeof MuscleGroup];
