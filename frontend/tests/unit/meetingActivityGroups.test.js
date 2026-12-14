/* eslint vue/one-component-per-file: off, vue/no-reserved-component-names: off */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick } from 'vue'

const mocks = vi.hoisted(() => ({ call: vi.fn(), push: vi.fn(), query: {} }))
vi.mock('frappe-ui', () => ({
  call: mocks.call,
  toast: { error: vi.fn() },
  Tooltip: { template: '<div><slot /></div>' },
  Dropdown: { template: '<div><slot /></div>' },
}))
vi.mock('vue-router', () => ({
  useRoute: () => ({ query: mocks.query }),
  useRouter: () => ({ push: mocks.push }),
}))
vi.mock('@/stores/global', () => ({ globalStore: () => ({ $dialog: vi.fn() }) }))
vi.mock('@/stores/users', () => ({
  usersStore: () => ({ getUser: () => ({ full_name: 'User' }) }),
}))
vi.mock('@/composables/whatsapp', () => ({ whatsappEnabled: { value: false } }))
vi.mock('@/composables/telephony', () => ({ callEnabled: { value: false } }))
vi.mock('@/components/MultiActionButton.vue', () => ({
  default: { template: '<div />' },
}))
vi.mock('@/components/UserAvatar.vue', () => ({ default: { template: '<span />' } }))
vi.mock('@/components/Activities/TimelineTimestamp.vue', () => ({
  default: { template: '<span />' },
}))
vi.mock('@/utils', () => ({
  convertSize: () => '1 KB',
  isImage: () => false,
  formatDate: (value) => value,
  taskStatusOptions: () => [],
}))

const Button = defineComponent({
  setup: (_props, { attrs, slots }) => () => h('button', attrs, slots.default?.()),
})

describe('meeting activity groups', () => {
  let app
  let root

  beforeEach(() => {
    vi.clearAllMocks()
    mocks.query = {}
    globalThis.__ = (text) => text
    root = document.createElement('div')
    document.body.appendChild(root)
  })

  afterEach(() => {
    app?.unmount()
    root.remove()
  })

  function mount(component, props) {
    app = createApp({ render: () => h(component, props) })
    app.config.globalProperties.__ = globalThis.__
    app.component('Button', Button)
    app.mount(root)
  }

  it('groups deal or lead tasks and links each meeting heading to CRM', async () => {
    const { default: TaskArea } = await import('@/components/Activities/TaskArea.vue')
    mount(TaskArea, {
      tasks: [
        { name: 'T1', title: 'Meeting task', custom_meeting: 'M1', meeting_title: 'Planning' },
        { name: 'T2', title: 'Other task' },
      ],
      modalRef: { showTask: vi.fn(), updateTaskStatus: vi.fn() },
    })
    const sections = [...root.querySelectorAll('section')]
    expect(sections.map((section) => section.querySelector('h3').textContent)).toEqual([
      'Unsorted tasks',
      'Planning',
    ])
    expect(sections[0].textContent).toContain('Other task')
    expect(sections[1].textContent).toContain('Meeting task')
    mocks.call.mockResolvedValueOnce({ lead: 'LEAD-1' })
    sections[1].querySelector('header button').click()
    await vi.waitFor(() => {
      expect(mocks.push).toHaveBeenCalledWith({
        name: 'Lead',
        params: { leadId: 'LEAD-1' },
        hash: '#meetings',
        query: { meeting: 'M1' },
      })
    })
  })

  it('scrolls to the meeting task group when opened from its action items', async () => {
    const { default: TaskArea } = await import('@/components/Activities/TaskArea.vue')
    mocks.query = { meeting: 'M1' }
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    mount(TaskArea, {
      tasks: [
        { name: 'T1', title: 'Meeting task', custom_meeting: 'M1', meeting_title: 'Planning' },
      ],
      modalRef: { showTask: vi.fn(), updateTaskStatus: vi.fn() },
    })
    await vi.waitFor(() => expect(scroll).toHaveBeenCalledWith({ block: 'center' }))
    expect(root.querySelector('#meeting-task-group-M1')).not.toBeNull()
  })

  it('does not scroll the task tab without a meeting redirect', async () => {
    const { default: TaskArea } = await import('@/components/Activities/TaskArea.vue')
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    mount(TaskArea, {
      tasks: [{ name: 'T1', title: 'Regular task' }],
      modalRef: { showTask: vi.fn(), updateTaskStatus: vi.fn() },
    })
    await nextTick()
    expect(scroll).not.toHaveBeenCalled()
  })

  it('offers attachment sorting beside the heading', async () => {
    const { default: ActivityHeader } = await import(
      '@/components/Activities/ActivityHeader.vue'
    )
    const updateSort = vi.fn()
    mount(ActivityHeader, {
      title: 'Attachments',
      attachmentSort: 'importance',
      'onUpdate:attachmentSort': updateSort,
      doc: {},
      modalRef: {},
      whatsappBox: {},
    })
    const select = root.querySelector('select')
    expect(select.getAttribute('aria-label')).toBe('Sort attachments')
    expect([...select.options].map((option) => option.textContent)).toEqual([
      'Importance',
      'Alphabetical',
    ])
    select.value = 'alphabetical'
    select.dispatchEvent(new Event('change'))
    await nextTick()
    expect(updateSort).toHaveBeenLastCalledWith('alphabetical')
  })

  it('opens an unlinked meeting on the general Meetings page', async () => {
    const { default: TaskArea } = await import('@/components/Activities/TaskArea.vue')
    mount(TaskArea, {
      tasks: [
        { name: 'T1', title: 'Meeting task', custom_meeting: 'M1', meeting_title: 'Planning' },
      ],
      modalRef: { showTask: vi.fn(), updateTaskStatus: vi.fn() },
    })
    mocks.call.mockResolvedValueOnce({})
    root.querySelector('section header button').click()
    await vi.waitFor(() => {
      expect(mocks.push).toHaveBeenCalledWith({
        name: 'Meetings',
        query: { open: 'M1' },
      })
    })
  })

  it('sorts attachments by importance and reverts a failed change', async () => {
    const { default: AttachmentArea } = await import('@/components/Activities/AttachmentArea.vue')
    const reload = vi.fn()
    mount(AttachmentArea, {
      attachments: [
        { name: 'L', file_name: 'Low file', custom_meeting: 'M1', meeting_title: 'Planning', custom_meeting_importance: 'Low' },
        { name: 'U', file_name: 'Unsorted file' },
        { name: 'H', file_name: 'High file', custom_meeting: 'M1', meeting_title: 'Planning', custom_meeting_importance: 'High' },
        { name: 'N', file_name: 'No priority', custom_meeting: 'M1', meeting_title: 'Planning' },
      ],
      onReload: reload,
    })
    const sections = [...root.querySelectorAll('section')]
    expect(sections.map((section) => section.querySelector('h3').textContent)).toEqual([
      'Unsorted attachments',
      'Planning',
    ])
    expect([...sections[1].querySelectorAll('[id^="attachment-"]')].map((el) => el.id)).toEqual([
      'attachment-H', 'attachment-L', 'attachment-N',
    ])
    const select = sections[1].querySelector('select')
    expect(select.className).toContain('appearance-none')
    expect(sections[1].querySelector('.lucide-chevron-down')).not.toBeNull()
    mocks.call.mockRejectedValueOnce(new Error('failed'))
    select.value = 'Medium'
    select.dispatchEvent(new Event('change'))
    await vi.waitFor(() => expect(root.querySelector('[role="alert"]')).not.toBeNull())
    expect(select.value).toBe('High')
    expect(reload).not.toHaveBeenCalled()
    mocks.call.mockResolvedValueOnce({})
    select.value = 'Medium'
    select.dispatchEvent(new Event('change'))
    await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce())
    expect(mocks.call).toHaveBeenLastCalledWith('frappe.client.set_value', {
      doctype: 'File',
      name: 'H',
      fieldname: 'custom_meeting_importance',
      value: 'Medium',
    })
    await nextTick()
  })

  it('sorts attachments alphabetically within their existing groups', async () => {
    const { default: AttachmentArea } = await import('@/components/Activities/AttachmentArea.vue')
    mount(AttachmentArea, {
      sortBy: 'alphabetical',
      attachments: [
        { name: 'L', file_name: 'zebra.txt', custom_meeting: 'M1', meeting_title: 'Planning' },
        { name: 'U2', file_name: 'Zulu.txt' },
        { name: 'A', file_name: 'alpha.txt', custom_meeting: 'M1', meeting_title: 'Planning' },
        { name: 'U1', file_name: 'beta.txt' },
      ],
    })
    const sections = [...root.querySelectorAll('section')]
    expect(sections.map((section) => section.querySelector('h3').textContent)).toEqual([
      'Unsorted attachments',
      'Planning',
    ])
    expect([...sections[0].querySelectorAll('[id^="attachment-"]')].map((el) => el.id)).toEqual([
      'attachment-U1', 'attachment-U2',
    ])
    expect([...sections[1].querySelectorAll('[id^="attachment-"]')].map((el) => el.id)).toEqual([
      'attachment-A', 'attachment-L',
    ])
  })

  it('does not scroll to an attachment without a meeting redirect', async () => {
    const { default: AttachmentArea } = await import('@/components/Activities/AttachmentArea.vue')
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    mount(AttachmentArea, {
      attachments: [{ name: 'A', file_name: 'File' }],
    })
    await nextTick()
    expect(scroll).not.toHaveBeenCalled()
  })

  it('scrolls to a linked attachment without outlining it', async () => {
    const { default: AttachmentArea } = await import('@/components/Activities/AttachmentArea.vue')
    mocks.query = { attachment: 'H' }
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    mount(AttachmentArea, {
      attachments: [{ name: 'H', file_name: 'File', custom_meeting: 'M1', meeting_title: 'Planning' }],
    })
    await vi.waitFor(() => expect(scroll).toHaveBeenCalled())
    expect(root.querySelector('#attachment-H').className).not.toContain('ring')
  })
})
