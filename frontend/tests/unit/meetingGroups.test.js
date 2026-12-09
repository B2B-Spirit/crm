import { describe, expect, it } from 'vitest'
import { groupByMeeting } from '@/utils/meetingGroups'

describe('groupByMeeting', () => {
  it('keeps unsorted items separate and groups linked items by meeting identity', () => {
    const result = groupByMeeting([
      { name: 'task-1', custom_meeting: 'M1', meeting_title: 'Meeting A' },
      { name: 'task-2', custom_meeting: 'M1' },
      { name: 'task-3' },
      { name: 'task-4', custom_meeting: 'M2', meeting_title: 'Meeting A' },
    ])
    expect(result.unsorted.map((item) => item.name)).toEqual(['task-3'])
    expect(result.groups.map((group) => [group.name, group.items.length])).toEqual([
      ['M1', 2],
      ['M2', 1],
    ])
  })
})
