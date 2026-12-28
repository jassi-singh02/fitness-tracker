// The 9 main muscle groups and the muscles in each. A copy of MAIN_GROUPS in server/labels.py: change both together.
import type { MuscleGroup } from './types'

export const MAIN_GROUPS: Record<string, MuscleGroup[]> = {
  Chest: ['Chest', 'Upper Chest', 'Lower Chest', 'Serratus'],
  Back: ['Back', 'Lats', 'Teres Major', 'Rhomboids', 'Traps', 'Upper Traps', 'Mid Traps', 'Lower Traps', 'Lower Back'],
  Shoulders: ['Shoulders', 'Front Delts', 'Side Delts', 'Rear Delts', 'Rotator Cuff'],
  Biceps: ['Biceps', 'Brachialis', 'Brachioradialis'],
  Triceps: ['Triceps', 'Triceps Long Head', 'Triceps Lateral Head', 'Triceps Medial Head'],
  Forearms: ['Forearms', 'Forearm Flexors', 'Forearm Extensors'],
  Legs: [
    'Legs', 'Quads', 'Hamstrings', 'Glutes', 'Glute Medius', 'Adductors', 'Abductors', 'Hip Flexors', 'Calves', 'Soleus', 'Tibialis',
  ],
  Core: ['Core', 'Abs', 'Obliques', 'Deep Core'],
  Neck: ['Neck'],
}

export function mainGroupOf(muscle: MuscleGroup): string {
  return Object.keys(MAIN_GROUPS).find((group) => MAIN_GROUPS[group].includes(muscle)) ?? muscle
}
