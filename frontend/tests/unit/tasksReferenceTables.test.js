/* eslint vue/one-component-per-file: off, vue/no-reserved-component-names: off */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, onMounted } from 'vue'

const mocks = vi.hoisted(() => ({
  call: vi.fn(), push: vi.fn(), showModal: vi.fn(), updateSelections: vi.fn(),
}))
vi.mock('vue-router', () => ({
  useRoute: () => ({ query: {}, params: {}, name: 'Tasks' }),
  useRouter: () => ({ push: mocks.push, replace: vi.fn() }),
}))
vi.mock('frappe-ui', () => ({
  call: mocks.call,
  Tooltip: { template: '<div><slot /></div>' },
  Dropdown: { template: '<div><slot /></div>' },
}))
vi.mock('frappe-ui/experimental', () => ({
  ListFooter: { template: '<div />' },
}))
vi.mock('@/components/LayoutHeader.vue', () => ({ default: { template: '<div><slot name="right-header" /></div>' } }))
vi.mock('@/components/ViewBreadcrumbs.vue', () => ({ default: { template: '<div />' } }))
vi.mock('@/components/CustomActions.vue', () => ({ default: { template: '<div />' } }))
vi.mock('@/components/Kanban/KanbanView.vue', () => ({ default: { template: '<div />' } }))
vi.mock('@/components/ListViews/EmptyState.vue', () => ({ default: { template: '<div />' } }))
vi.mock('@/components/DeleteLinkedDocModal.vue', () => ({ default: { template: '<div />' } }))
vi.mock('@/components/UserAvatar.vue', () => ({ default: { template: '<div />' } }))
vi.mock('@/components/ViewControls.vue', () => ({
  default: defineComponent({
    emits: ['update:modelValue'],
    setup(_props, { emit, expose }) {
      expose({ updateSelections: mocks.updateSelections })
      onMounted(() => emit('update:modelValue', {
        data: {
          view_type: 'list',
          columns: [{ key: 'title', type: 'Data' }],
          rows: ['name', 'title', 'reference_doctype', 'reference_docname'],
          data: [
            { name: 'T1', title: 'Meeting action', reference_doctype: 'CRM Deal', reference_docname: 'D1' },
            { name: 'T2', title: 'Regular task', reference_doctype: 'CRM Deal', reference_docname: 'D1' },
            { name: 'T3', title: 'Lead task', reference_doctype: 'CRM Lead', reference_docname: 'L1' },
            { name: 'T4', title: 'Personal task' },
          ],
          row_count: 4,
          total_count: 4,
        },
        params: { filters: {} },
      }))
      return () => h('div')
    },
  }),
}))
vi.mock('@/components/ListViews/TasksListView.vue', () => ({
  default: defineComponent({
    props: {
      rows: { type: Array, required: true },
      columns: { type: Array, required: true },
    },
    emits: ['showTask', 'selectionsChanged'],
    setup(props, { emit }) {
      return () => h('div', { class: 'task-table' }, [
        ...props.rows.map((row) =>
          h('button', { onClick: () => emit('showTask', row.name) }, row.title),
        ),
        h('input', {
          type: 'checkbox',
          onChange: () => emit('selectionsChanged', new Set([props.rows[0].name])),
        }),
      ])
    },
  }),
}))
vi.mock('@/composables/doctypeModal', () => ({
  useDoctypeModal: () => ({ showModal: mocks.showModal }),
}))
vi.mock('@/stores/meta', () => ({
  getMeta: () => ({ getFormattedPercent: vi.fn(), getFormattedFloat: vi.fn(), getFormattedCurrency: vi.fn() }),
}))
vi.mock('@/stores/users', () => ({ usersStore: () => ({ getUser: vi.fn() }) }))
vi.mock('@/composables/useTimelinePreferences', () => ({ timestampCell: vi.fn() }))
vi.mock('@/composables/onboarding', () => ({ useCrmOnboarding: () => ({ completeStep: vi.fn() }) }))
vi.mock('@framework/ui/telemetry', () => ({ useTelemetry: () => ({ capture: vi.fn() }) }))
vi.mock('@/utils', () => ({ formatDate: vi.fn(), sanitizeHTML: vi.fn() }))

describe('general task tables', () => {
  let app
  let root
  afterEach(() => {
    app?.unmount()
    root?.remove()
    vi.clearAllMocks()
  })

  it('renders the same task table for each deal, lead and unsorted group', async () => {
    globalThis.__ = (text) => text
    mocks.call.mockImplementation(async (_method, params) =>
      params.doctype === 'CRM Deal'
        ? [{ name: 'D1', organization: 'Acme' }]
        : [{ name: 'L1', lead_name: 'Alex' }],
    )
    const { default: Tasks } = await import('@/pages/Tasks.vue')
    root = document.createElement('div')
    document.body.appendChild(root)
    app = createApp(Tasks)
    app.config.globalProperties.__ = globalThis.__
    app.config.globalProperties.$route = { params: {} }
    app.component('Button', defineComponent({
      props: { label: { type: String, default: '' } },
      setup: (props, { attrs }) => () => h('button', attrs, props.label),
    }))
    app.mount(root)

    await vi.waitFor(() => expect(root.textContent).toContain('Deal: Acme (D1)'))
    const sections = [...root.querySelectorAll('section')]
    expect(sections.map((section) => section.querySelector('h2').textContent.trim())).toEqual([
      'Deal: Acme (D1)', 'Lead: Alex (L1)', 'Unsorted tasks',
    ])
    expect(sections.map((section) => [...section.querySelectorAll('.task-table button')].map((button) => button.textContent))).toEqual([
      ['Meeting action', 'Regular task'], ['Lead task'], ['Personal task'],
    ])
    sections[0].querySelector('.task-table button').click()
    expect(mocks.showModal).toHaveBeenCalledWith(expect.objectContaining({ doctype: 'CRM Task', name: 'T1' }))
    sections[0].querySelector('input').click()
    sections[1].querySelector('input').click()
    expect(mocks.updateSelections).toHaveBeenLastCalledWith(new Set(['T1', 'T3']))
    ;[...sections[1].querySelectorAll('button')]
      .find((button) => button.textContent === 'Open lead')
      .click()
    expect(mocks.push).toHaveBeenCalledWith({ name: 'Lead', params: { leadId: 'L1' } })
  })
})
