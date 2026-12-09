import { describe, expect, it } from 'vitest'
import { groupTasksByReference } from '@/utils/taskReferenceGroups'

describe('groupTasksByReference', () => {
  it('groups all tasks by their deal or lead rather than their meeting', () => {
    const result = groupTasksByReference([
      { name: 'T1', reference_doctype: 'CRM Deal', reference_docname: 'D1', custom_meeting: 'M1' },
      { name: 'T2', reference_doctype: 'CRM Deal', reference_docname: 'D1', custom_meeting: 'M2' },
      { name: 'T3', reference_doctype: 'CRM Deal', reference_docname: 'D1' },
      { name: 'T4', reference_doctype: 'CRM Lead', reference_docname: 'D1' },
      { name: 'T5', reference_doctype: 'CRM Meeting Minutes', reference_docname: 'M1' },
      { name: 'T6' },
    ])
    expect(result.groups.map((group) => [group.key, group.items.map((item) => item.name)])).toEqual([
      ['CRM Deal:D1', ['T1', 'T2', 'T3']],
      ['CRM Lead:D1', ['T4']],
    ])
    expect(result.unsorted.map((item) => item.name)).toEqual(['T5', 'T6'])
  })
})
