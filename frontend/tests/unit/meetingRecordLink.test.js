import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from 'vue'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  call: vi.fn(),
  show: { value: true },
}))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: mocks.push }) }))
vi.mock('frappe-ui', () => ({
  call: mocks.call,
  toast: { error: vi.fn() },
}))
vi.mock('@/composables/doctypeModal', () => ({
  useDoctypeModal: () => ({ show: mocks.show }),
}))

describe('MeetingRecordLink', () => {
  let app
  let root

  beforeEach(() => {
    vi.clearAllMocks()
    mocks.call.mockResolvedValue({})
    mocks.show.value = true
    globalThis.__ = (text) => text
    root = document.createElement('div')
    document.body.appendChild(root)
  })

  afterEach(() => {
    app?.unmount()
    root.remove()
  })

  it('displays the meeting title and links to the meeting record', async () => {
    const { default: MeetingRecordLink } = await import(
      '@/components/MeetingRecordLink.vue'
    )
    app = createApp(MeetingRecordLink, {
      meeting: 'MEETING-1',
      title: 'Test Meeting',
    })
    app.config.globalProperties.__ = globalThis.__
    app.mount(root)

    const link = root.querySelector('button')
    expect(link.textContent).toContain('Test Meeting')
    link.click()
    await vi.waitFor(() => {
      expect(mocks.push).toHaveBeenCalledWith({
        name: 'Meetings',
        query: { open: 'MEETING-1' },
      })
    })
    expect(mocks.show.value).toBe(false)
  })
})
