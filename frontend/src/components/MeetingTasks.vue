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
        <button
          type="button"
          class="font-medium text-ink-gray-8 underline"
          @click="openTask(task.name)"
        >
          {{ task.title || task.name }}
        </button>
        <div class="mt-1 flex flex-wrap gap-x-3 text-sm text-ink-gray-5">
          <span v-if="task.status">{{ __(task.status) }}</span>
          <span v-if="task.due_date">{{ task.due_date }}</span>
        </div>
      </li>
    </ul>
    <Button
      v-if="hasMore"
      class="mt-2"
      :label="__('Load more')"
      :loading="loading"
      @click="loadTasks(true)"
    />
  </section>
</template>

<script setup>
import { call } from 'frappe-ui'
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useDoctypeModal } from '@/composables/doctypeModal'

const props = defineProps({
  docname: { type: String, default: '' },
})

const tasks = ref([])
const router = useRouter()
const { show } = useDoctypeModal()
const loading = ref(false)
const error = ref('')
const hasMore = ref(false)
const pageSize = 100
const offsets = ref({ linked: 0, referenced: 0 })
let requestId = 0

function openTask(name) {
  show.value = false
  router.push({ name: 'Tasks', query: { open: name } })
}

async function loadTasks(append = false) {
  const id = ++requestId
  if (!props.docname) {
    tasks.value = []
    hasMore.value = false
    return
  }

  loading.value = true
  error.value = ''
  if (!append) {
    tasks.value = []
    hasMore.value = false
    offsets.value = { linked: 0, referenced: 0 }
  }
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
        limit_start: offsets.value.linked,
        limit_page_length: pageSize + 1,
      }),
      call('frappe.client.get_list', {
        doctype: 'CRM Task',
        fields,
        filters: {
          reference_doctype: 'CRM Meeting Minutes',
          reference_docname: props.docname,
        },
        order_by: 'creation desc, name desc',
        limit_start: offsets.value.referenced,
        limit_page_length: pageSize + 1,
      }),
    ])
    if (id !== requestId) return
    const linkedPage = linkedTasks.slice(0, pageSize)
    const referencedPage = referencedTasks.slice(0, pageSize)
    offsets.value = {
      linked: offsets.value.linked + linkedPage.length,
      referenced: offsets.value.referenced + referencedPage.length,
    }
    hasMore.value = linkedTasks.length > pageSize || referencedTasks.length > pageSize
    const byName = new Map((append ? tasks.value : []).map((task) => [task.name, task]))
    for (const task of [...linkedPage, ...referencedPage]) {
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

watch(() => props.docname, () => loadTasks(), { immediate: true })
</script>
