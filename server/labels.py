# Works out a workout's label ("Chest & Triceps") from the sets logged in it.
# Nothing here is stored, so a label can never go stale.
from collections import Counter
from collections.abc import Mapping
from models import MainGroupCount, MuscleGroup as M

# The 44 muscles are too fine for a label, so each one rolls up into one of 9 main groups
MAIN_GROUPS = {
    "Chest": [M.chest, M.upper_chest, M.lower_chest, M.serratus],
    "Back": [M.back, M.lats, M.teres_major, M.rhomboids, M.traps, M.upper_traps, M.mid_traps, M.lower_traps, M.lower_back],
    "Shoulders": [M.shoulders, M.front_delts, M.side_delts, M.rear_delts, M.rotator_cuff],
    "Biceps": [M.biceps, M.brachialis, M.brachioradialis],
    "Triceps": [M.triceps, M.triceps_long_head, M.triceps_lateral_head, M.triceps_medial_head],
    "Forearms": [M.forearms, M.forearm_flexors, M.forearm_extensors],
    "Legs": [M.legs, M.quads, M.hamstrings, M.glutes, M.glute_medius, M.adductors, M.abductors, M.hip_flexors, M.calves, M.soleus, M.tibialis],
    "Core": [M.core, M.abs, M.obliques, M.deep_core],
    "Neck": [M.neck],
}

# The same lookup the other way around: muscle -> main group
MAIN_GROUP_OF = {muscle: name for name, muscles in MAIN_GROUPS.items() for muscle in muscles}

# A group has to be at least this much of the day's sets to be named
MIN_SHARE = 0.25


# Adds up sets per muscle into sets per main group, most sets first, then by name
def count_main_groups(sets_per_muscle: Mapping[M, int]) -> list[MainGroupCount]:
    totals = Counter()
    for muscle, sets in sets_per_muscle.items():
        totals[MAIN_GROUP_OF[muscle]] += sets

    in_order = sorted(totals.items(), key=lambda item: (-item[1], item[0]))
    return [MainGroupCount(name=name, sets=sets) for name, sets in in_order]


# None means there's nothing to name, so the client shows just the date
def make_label(groups: list[MainGroupCount]) -> str | None:
    total = sum(group.sets for group in groups)
    names = [group.name for group in groups if group.sets >= total * MIN_SHARE]

    if not names:
        return None
    if len(names) == 1:
        return names[0]
    return ", ".join(names[:-1]) + " & " + names[-1]
