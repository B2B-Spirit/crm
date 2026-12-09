export function groupByMeeting(items, titles = {}) {
  const grouped = new Map()
  const unsorted = []
  for (const item of items) {
    const meeting = item.custom_meeting
    const name =
      typeof meeting === 'string' ? meeting : meeting?.value || meeting?.name
    if (!name) {
      unsorted.push(item)
      continue
    }
    if (!grouped.has(name)) {
      grouped.set(name, {
        name,
        title: titles[name] || item.meeting_title || '',
        items: [],
      })
    }
    grouped.get(name).items.push(item)
  }
  return {
    unsorted,
    groups: [...grouped.values()].sort((a, b) =>
      (a.title || a.name).localeCompare(b.title || b.name),
    ),
  }
}
