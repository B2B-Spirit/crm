export function groupTasksByReference(tasks) {
  const grouped = new Map()
  const unsorted = []
  for (const task of tasks) {
    const doctype = task.reference_doctype
    const name = task.reference_docname
    if (!['CRM Deal', 'CRM Lead'].includes(doctype) || !name) {
      unsorted.push(task)
      continue
    }
    const key = `${doctype}:${name}`
    if (!grouped.has(key)) grouped.set(key, { key, doctype, name, items: [] })
    grouped.get(key).items.push(task)
  }
  return { groups: [...grouped.values()], unsorted }
}
