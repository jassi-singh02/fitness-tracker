export type Exercise = {
    id: number;
    name: string;
    muscle_group: string;
    secondary_muscle_groups: string[];
    load_type: "external" | "bodyweight";
    measured_by: "reps" | "time";
    archived_at: string | null;
}