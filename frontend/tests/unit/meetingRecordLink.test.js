import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from 'vue'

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

    const link = root.querySelector('a')
    expect(link.textContent).toContain('Test Meeting')
    expect(link.getAttribute('href')).toBe(
      '/app/crm-meeting-minutes/MEETING-1',
    )
    expect(link.getAttribute('target')).toBe('_blank')
  })
})
