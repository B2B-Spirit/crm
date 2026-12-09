import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from 'vue'

const navigation = vi.hoisted(() => ({ push: vi.fn() }))
vi.mock('vue-router', () => ({ useRouter: () => navigation }))

describe('MeetingRecordLink', () => {
  let app
  let root

  beforeEach(() => {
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
    expect(navigation.push).toHaveBeenCalledWith({
      name: 'Meetings',
      query: { open: 'MEETING-1' },
    })
  })
})
