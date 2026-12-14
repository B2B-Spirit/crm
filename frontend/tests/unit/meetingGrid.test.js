import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'

const navigation = vi.hoisted(() => ({ push: vi.fn() }))
vi.mock('vue-router', async (importOriginal) => ({
  ...await importOriginal(),
  useRouter: () => navigation,
}))
vi.mock('@/stores/meta', () => ({
  getMeta: () => ({
    getGridViewSettings: () => [],
    getFields: () => [{ fieldname: 'action_item', fieldtype: 'Data', label: 'Action', in_list_view: 1 }],
    getGridSettings: () => ({ editable_grid: true }),
  }),
}))
vi.mock('@/stores/users', () => ({
  usersStore: () => ({ users: { data: { crmUsers: [] } }, getUser: () => null }),
}))
vi.mock('vuedraggable', () => ({
  default: defineComponent({
    props: ['modelValue'],
    setup: (props, { slots }) => () =>
      h('div', props.modelValue.map((element, index) => slots.item({ element, index }))),
  }),
}))

describe('meeting grid rows', () => {
  let app
  let root

  afterEach(() => {
    app?.unmount()
    root?.remove()
  })

  it.each([[undefined], [[{ name: 'existing', action_item: 'Existing', idx: 1 }]]])(
    'immediately displays added rows and updates the parent model',
    async (initial) => {
      globalThis.__ = (text) => text
      const { default: Grid } = await import('@/components/Controls/Grid.vue')
      const rows = ref(initial)
      const onRowAdd = vi.fn()
      root = document.createElement('div')
      document.body.appendChild(root)
      app = createApp({
        setup() {
          return () => h(Grid, {
            doctype: 'CRM Meeting Action Item',
            parentDoctype: 'CRM Meeting Minutes',
            parentFieldname: 'action_items',
            modelValue: rows.value,
            'onUpdate:modelValue': (value) => { rows.value = value },
          })
        },
      })
      app.config.globalProperties.__ = globalThis.__
      app.provide('triggerOnRowAdd', onRowAdd)
      // Button is registered globally in the CRM application.
      // eslint-disable-next-line vue/no-reserved-component-names
      app.component('Button', defineComponent({
        props: ['label'],
        setup: (props, { attrs }) => () => h('button', attrs, props.label),
      }))
      app.mount(root)
      await nextTick()
      const count = initial?.length || 0
      Array.from(root.querySelectorAll('button')).find((b) => b.textContent === 'Add Row').click()
      await nextTick()
      expect(rows.value).toHaveLength(count + 1)
      expect(root.querySelectorAll('.grid-row')).toHaveLength(count + 1)
      expect(rows.value[count]).toMatchObject({
        idx: count + 1,
        doctype: 'CRM Meeting Action Item',
        parentfield: 'action_items',
      })
      expect(onRowAdd).toHaveBeenCalledWith(rows.value[count])
    },
    30000,
  )

  it('opens the meeting task table in its linked deal without task edit buttons on rows', async () => {
    globalThis.__ = (text) => text
    const { default: Grid } = await import('@/components/Controls/Grid.vue')
    const { useDoctypeModal } = await import('@/composables/doctypeModal')
    const modal = useDoctypeModal()
    modal.show.value = true
    root = document.createElement('div')
    document.body.appendChild(root)
    app = createApp(Grid, {
      doctype: 'CRM Meeting Action Item',
      parentDoctype: 'CRM Meeting Minutes',
      parentFieldname: 'action_items',
      parent: { name: 'M1', deal: 'D1' },
      modelValue: [
        { name: 'A1', action_item: 'Call', crm_task: 42 },
        { name: 'A2', action_item: 'New action' },
      ],
    })
    app.config.globalProperties.__ = globalThis.__
    // eslint-disable-next-line vue/no-reserved-component-names
    app.component('Button', defineComponent({
      props: ['label'],
      setup: (props, { attrs }) => () => h('button', attrs, props.label),
    }))
    app.mount(root)
    const rows = root.querySelectorAll('.grid-row')
    expect([...rows].every((row) => !row.textContent.includes('Open task'))).toBe(true)
    const openTasksButtons = [...root.querySelectorAll('button')]
      .filter((button) => button.textContent === 'Open tasks')
    expect(openTasksButtons).toHaveLength(1)
    openTasksButtons[0].click()
    expect(modal.show.value).toBe(false)
    expect(navigation.push).toHaveBeenCalledWith({
      name: 'Deal',
      params: { dealId: 'D1' },
      hash: '#tasks',
      query: { meeting: 'M1' },
    })
  })

  it('opens the general list view for an unlinked meeting', async () => {
    globalThis.__ = (text) => text
    const { default: Grid } = await import('@/components/Controls/Grid.vue')
    navigation.push.mockClear()
    root = document.createElement('div')
    document.body.appendChild(root)
    app = createApp(Grid, {
      doctype: 'CRM Meeting Action Item',
      parentDoctype: 'CRM Meeting Minutes',
      parentFieldname: 'action_items',
      parent: { name: 'M2' },
      modelValue: [{ name: 'A1', action_item: 'Call', crm_task: 42 }],
    })
    app.config.globalProperties.__ = globalThis.__
    // eslint-disable-next-line vue/no-reserved-component-names
    app.component('Button', defineComponent({
      props: ['label'],
      setup: (props, { attrs }) => () => h('button', attrs, props.label),
    }))
    app.mount(root)
    ;[...root.querySelectorAll('button')]
      .find((button) => button.textContent === 'Open tasks')
      .click()
    expect(navigation.push).toHaveBeenCalledWith({
      name: 'Tasks',
      params: { viewType: 'list' },
      query: { meeting: 'M2' },
    })
  })
})
