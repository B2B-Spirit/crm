<template>
  <section class="mt-5 border-t border-outline-elevation-2 pt-4">
    <h4 class="text-lg font-medium text-ink-gray-9">
      {{ __('Tasks from this meeting') }}
    </h4>
    <p v-if="error" role="alert" class="mt-2 text-ink-red-4">{{ error }}</p>
    <p v-else-if="loading && !tasks.length" class="mt-2">
      {{ __('Loading...') }}
    </p>
    <p v-else-if="!tasks.length" class="mt-2 text-ink-gray-5">
      {{ __('No tasks linked to this meeting') }}
    </p>
    <ul v-else class="mt-2 divide-y divide-outline-elevation-2">
      <li v-for="task in tasks" :key="task.name" class="py-2">
        <a
          :href="`/app/crm-task/${encodeURIComponent(task.name)}`"
          target="_blank"
          rel="noopener noreferrer"
          class="font-medium text-ink-gray-8 underline"
        >
          {{ task.title || task.name }}
        </a>
        <div class="mt-1 flex flex-wrap gap-x-3 text-sm text-ink-gray-5">
          <span v-if="task.status">{{ __(task.status) }}</span>
          <span v-if="task.due_date">{{ task.due_date }}</span>
        </div>
      </li>
    </ul>
  </section>
</template>

<script setup>
import { call } from 'frappe-ui'
import { ref, watch } from 'vue'

const props = defineProps({
  docname: { type: String, default: '' },
})

const tasks = ref([])
const loading = ref(false)
const error = ref('')
let requestId = 0

async function loadTasks() {
  const id = ++requestId
  if (!props.docname) {
    tasks.value = []
    return
  }

  loading.value = true
  error.value = ''
  try {
    const fields = [
      'name',
      'title',
      'status',
      'due_date',
      'custom_meeting',
      'reference_doctype',
      'reference_docname',
    ]
    const [linkedTasks, referencedTasks] = await Promise.all([
      call('frappe.client.get_list', {
        doctype: 'CRM Task',
        fields,
        filters: { custom_meeting: props.docname },
        order_by: 'creation desc, name desc',
        limit_page_length: 100,
      }),
      call('frappe.client.get_list', {
        doctype: 'CRM Task',
        fields,
        filters: {
          reference_doctype: 'CRM Meeting Minutes',
          reference_docname: props.docname,
        },
        order_by: 'creation desc, name desc',
        limit_page_length: 100,
      }),
    ])
    if (id !== requestId) return
    const byName = new Map()
    for (const task of [...linkedTasks, ...referencedTasks]) {
      byName.set(task.name, task)
    }
    tasks.value = [...byName.values()]
  } catch (err) {
    if (id === requestId) {
      error.value = err.messages?.[0] || __('Could not load meeting tasks')
    }
  } finally {
    if (id === requestId) loading.value = false
  }
}

watch(() => props.docname, loadTasks, { immediate: true })
</script>
