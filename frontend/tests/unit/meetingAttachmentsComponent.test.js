/* eslint vue/one-component-per-file: off */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'

const mocks = vi.hoisted(() => ({
  call: vi.fn(),
  upload: vi.fn(),
  push: vi.fn(),
}))

vi.mock('frappe-ui', () => ({
  call: mocks.call,
}))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: mocks.push }) }))
vi.mock('@/components/FilesUploader/filesUploaderHandler', () => ({
  default: class {
    upload(...args) {
      return mocks.upload(...args)
    }
  },
}))
vi.mock('@/components/FilesUploader/FilesUploader.vue', async () => {
  const { defineComponent: component, h: createElement } = await import('vue')
  return {
    default: component({
      emits: ['selected'],
      setup(_props, { emit }) {
        return () =>
          createElement(
            'button',
            {
              type: 'button',
              onClick: () =>
                emit('selected', [
                  {
                    name: 'report.pdf',
                    fileObj: { name: 'report.pdf' },
                    type: 'application/pdf',
                  },
                ]),
            },
            'Choose test file',
          )
      },
    }),
  }
})

const Button = defineComponent({
  props: { label: { type: String, default: '' } },
  setup: (props, { attrs }) => () => h('button', attrs, props.label),
})

describe('MeetingAttachments', () => {
  let app
  let root
  let attachments

  beforeEach(() => {
    vi.clearAllMocks()
    globalThis.__ = (text) => text
    mocks.call.mockImplementation(async (method, params) => {
      if (
        method === 'frappe.client.get_list' &&
        params.filters?.custom_meeting
      ) {
        return [
          {
            name: 'FILE-1',
            file_name: 'report.pdf',
            file_url: '/private/files/report.pdf',
            attached_to_doctype: 'CRM Deal',
            attached_to_name: 'DEAL-1',
            creation: '2026-03-01 10:00:00',
          },
        ]
      }
      return []
    })
    mocks.upload.mockResolvedValue({ name: 'FILE-1' })
    root = document.createElement('div')
    document.body.appendChild(root)
  })

  afterEach(() => {
    app?.unmount()
    root.remove()
  })

  it('keeps the existing deal attachment and records the meeting association', async () => {
    const { default: MeetingAttachments } = await import(
      '@/components/MeetingAttachments.vue'
    )
    const attachmentRef = ref(null)
    app = createApp({
      setup: () => () =>
        h(MeetingAttachments, {
          ref: attachmentRef,
          doc: { deal: 'DEAL-1' },
          docname: 'MEETING-1',
        }),
    })
    app.config.globalProperties.__ = globalThis.__
    // eslint-disable-next-line vue/no-reserved-component-names
    app.component('Button', Button)
    app.mount(root)
    attachments = attachmentRef

    root.querySelector('button').click()
    await nextTick()
    root.querySelectorAll('button')[1].click()
    await nextTick()
    await attachments.value.uploadPending({
      name: 'MEETING-1',
      deal: 'DEAL-1',
    })

    expect(mocks.upload).toHaveBeenCalledWith(
      { name: 'report.pdf' },
      expect.objectContaining({
        doctype: 'CRM Deal',
        docname: 'DEAL-1',
      }),
    )
    expect(mocks.call).toHaveBeenCalledWith('frappe.client.set_value', {
      doctype: 'File',
      name: 'FILE-1',
      fieldname: 'custom_meeting',
      value: 'MEETING-1',
    })
    await vi.waitFor(() =>
      expect(root.textContent).toContain('report.pdf'),
    )
    ;[...root.querySelectorAll('button')]
      .find((button) => button.textContent === 'report.pdf')
      .click()
    expect(mocks.push).toHaveBeenCalledWith({
      name: 'Deal',
      params: { dealId: 'DEAL-1' },
      query: { attachment: 'FILE-1' },
      hash: '#attachments',
    })
  })
})
