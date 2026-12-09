/* eslint vue/one-component-per-file: off */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h } from 'vue'

vi.mock('@/utils', () => ({
  formatDate: (value) => value,
}))
const navigation = vi.hoisted(() => ({ push: vi.fn() }))
vi.mock('vue-router', () => ({ useRouter: () => navigation }))

describe('MeetingTaskGroups', () => {
  let app
  let root

  beforeEach(() => {
    root = document.createElement('div')
    document.body.appendChild(root)
  })

  afterEach(() => {
    app?.unmount()
    root.remove()
    vi.restoreAllMocks()
  })

  it('groups tasks under meeting titles and provides links to open each record', async () => {
    const showTask = vi.fn()
    const { default: MeetingTaskGroups } = await import(
      '@/components/MeetingTaskGroups.vue'
    )
    app = createApp({
      setup: () => () =>
        h(MeetingTaskGroups, {
          tasks: [
            {
              name: 'TASK-1',
              title: 'Send quote',
              status: 'Todo',
              custom_meeting: 'MEETING-1',
            },
            {
              name: 'TASK-2',
              title: 'Book follow-up',
              status: 'In Progress',
              custom_meeting: 'MEETING-1',
            },
          ],
          meetingTitles: { 'MEETING-1': 'Test Meeting' },
          onShowTask: showTask,
        }),
    })
    app.config.globalProperties.__ = (text) => text
    app.component(
      // eslint-disable-next-line vue/no-reserved-component-names
      'Button',
      defineComponent({
        props: { label: { type: String, default: '' } },
        setup: (props, { attrs }) => () =>
          h('button', { ...attrs, type: 'button' }, props.label),
      }),
    )
    app.mount(root)

    expect(root.textContent).toContain('Test Meeting')
    expect(root.textContent).toContain('Send quote')
    expect(root.textContent).toContain('Book follow-up')

    const buttons = [...root.querySelectorAll('button')]
    buttons.find((button) => button.textContent === 'Open meeting').click()
    buttons.find((button) => button.textContent === 'Send quote').click()

    expect(navigation.push).toHaveBeenCalledWith({
      name: 'Meetings',
      query: { open: 'MEETING-1' },
    })
    expect(showTask).toHaveBeenCalledWith('TASK-1')
  })
})
