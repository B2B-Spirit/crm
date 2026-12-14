import { call } from 'frappe-ui'

export async function getMeetingRoute(meeting) {
  const linkedRecord = await call('frappe.client.get_value', {
    doctype: 'CRM Meeting Minutes',
    filters: { name: meeting },
    fieldname: ['deal', 'lead'],
  })

  if (linkedRecord?.deal) {
    return {
      name: 'Deal',
      params: { dealId: linkedRecord.deal },
      hash: '#meetings',
      query: { meeting },
    }
  }
  if (linkedRecord?.lead) {
    return {
      name: 'Lead',
      params: { leadId: linkedRecord.lead },
      hash: '#meetings',
      query: { meeting },
    }
  }
  return { name: 'Meetings', query: { open: meeting } }
}
