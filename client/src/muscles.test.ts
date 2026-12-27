import { expect, it } from 'vitest'
import { MAIN_GROUPS, mainGroupOf } from './muscles'
import { MuscleGroup } from './types'

it('puts every muscle in exactly one main group', () => {
  expect(Object.values(MAIN_GROUPS).flat().toSorted()).toEqual(Object.values(MuscleGroup).toSorted())
  expect(mainGroupOf('Hamstrings')).toBe('Legs')
})
