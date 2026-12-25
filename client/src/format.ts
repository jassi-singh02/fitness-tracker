import type { Exercise, ProgressMetric, SetValues } from "./types";

// "2026-12-25" -> "Fri, Dec 25, 2026"
// new Date("2026-12-25") would mean midnight in London, which is still the 24th here, so build it from parts
export function formatDate(date: string): string {
    const [year, month, day] = date.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("en-US", {
        weekday: "short", month: "short", day: "numeric", year: "numeric",
    });
}

// Today in this device's time zone, as "2026-12-25"
export function today(): string {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// 0 -> "Bodyweight", 25 -> "+25 lb", -18 -> "18 lb assist"
export function formatAddedWeight(weight: number): string {
    if (weight === 0) return "Bodyweight";
    return weight > 0 ? `+${weight} lb` : `${-weight} lb assist`;
}

// "165 lb × 6", "+25 lb × 5", "Bodyweight × 60 s"
export function formatSet(exercise: Exercise, set: SetValues): string {
    const weight = set.weight ?? 0;
    const load = exercise.load_type === "bodyweight" ? formatAddedWeight(weight) : `${weight} lb`;
    const amount = exercise.measured_by === "time" ? `${set.duration_seconds} s` : set.reps;
    return `${load} × ${amount}`;
}

export const METRIC_NAMES: Record<ProgressMetric, string> = {
    estimated_1rm: "Estimated one-rep max",
    added_weight: "Best added weight",
    longest_hold: "Longest hold",
};

export function formatProgress(metric: ProgressMetric, value: number): string {
    if (metric === "added_weight") return formatAddedWeight(value);
    return metric === "longest_hold" ? `${value} s` : `${value} lb`;
}

export function plural(count: number, word: string): string {
    return `${count} ${word}${count === 1 ? "" : "s"}`;
}
