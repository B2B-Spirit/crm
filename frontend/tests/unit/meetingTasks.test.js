/* eslint vue/one-component-per-file: off */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h } from 'vue'

const mocks = vi.hoisted(() => ({
  call: vi.fn(),
  push: vi.fn(),
}))

vi.mock('frappe-ui', () => ({
  call: mocks.call,
}))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: mocks.push }) }))

describe('MeetingTasks', () => {
  let app
  let root

  beforeEach(() => {
    vi.clearAllMocks()
    globalThis.__ = (text) => text
    root = document.createElement('div')
    document.body.appendChild(root)
  })

  afterEach(() => {
    app?.unmount()
    root.remove()
  })

  it('shows tasks linked by meeting field or standard reference without duplicates', async () => {
    mocks.call.mockImplementation(async (_method, params) =>
      params.filters.custom_meeting
        ? [{ name: 'TASK-1', title: 'Call customer' }]
        : [
            { name: 'TASK-1', title: 'Call customer' },
            { name: 'TASK-2', title: 'Send quote' },
          ],
    )
    const { default: MeetingTasks } = await import(
      '@/components/MeetingTasks.vue'
    )
    app = createApp(MeetingTasks, { docname: 'MEETING-1' })
    app.config.globalProperties.__ = globalThis.__
    app.mount(root)

    await vi.waitFor(() => expect(root.querySelectorAll('li')).toHaveLength(2))
    expect(root.textContent).toContain('Call customer')
    expect(root.textContent).toContain('Send quote')
    root.querySelector('button').click()
    expect(mocks.push).toHaveBeenCalledWith({
      name: 'Tasks',
      query: { open: 'TASK-1' },
    })
    expect(mocks.call).toHaveBeenCalledTimes(2)
    expect(mocks.call).toHaveBeenCalledWith(
      'frappe.client.get_list',
      expect.objectContaining({
        doctype: 'CRM Task',
        filters: { custom_meeting: 'MEETING-1' },
      }),
    )
  })

  it('shows a useful error when meeting tasks cannot be loaded', async () => {
    mocks.call.mockRejectedValue({ messages: ['Permission denied'] })
    const { default: MeetingTasks } = await import(
      '@/components/MeetingTasks.vue'
    )
    app = createApp(MeetingTasks, { docname: 'MEETING-1' })
    app.config.globalProperties.__ = globalThis.__
    app.mount(root)

    await vi.waitFor(() =>
      expect(root.textContent).toContain('Permission denied'),
    )
    expect(root.querySelector('[role="alert"]')).not.toBeNull()
  })

  it('loads additional meeting tasks without duplicating linked references', async () => {
    const records = Array.from({ length: 101 }, (_, index) => ({
      name: `TASK-${index}`,
      title: `Task ${index}`,
    }))
    mocks.call.mockImplementation(async (_method, params) =>
      records.slice(params.limit_start, params.limit_start + params.limit_page_length),
    )
    const { default: MeetingTasks } = await import('@/components/MeetingTasks.vue')
    app = createApp(MeetingTasks, { docname: 'MEETING-1' })
    app.config.globalProperties.__ = globalThis.__
    // eslint-disable-next-line vue/no-reserved-component-names
    app.component('Button', defineComponent({
      props: { label: { type: String, default: '' } },
      setup: (props, { attrs }) => () => h('button', attrs, props.label),
    }))
    app.mount(root)

    await vi.waitFor(() => expect(root.querySelectorAll('li')).toHaveLength(100))
    ;[...root.querySelectorAll('button')]
      .find((button) => button.textContent === 'Load more')
      .click()
    await vi.waitFor(() => expect(root.querySelectorAll('li')).toHaveLength(101))
    expect(root.textContent).toContain('Task 100')
  })
})
