<template>
  <div v-if="groups.length" class="space-y-4">
    <section
      v-for="group in groups"
      :key="group.name"
      class="overflow-hidden rounded-4 border border-outline-gray-2"
    >
      <header
        class="flex flex-wrap items-center justify-between gap-3 bg-surface-gray-1 px-4 py-3"
      >
        <div class="min-w-0">
          <h2 class="truncate text-base font-semibold text-ink-gray-9">
            {{ group.title }}
          </h2>
          <p class="text-sm text-ink-gray-5">
            {{ __('{0} tasks', [group.tasks.length]) }}
          </p>
        </div>
        <Button
          variant="outline"
          :label="__('Open meeting')"
          iconLeft="lucide-external-link"
          @click="openMeeting(group.name)"
        />
      </header>
      <ul class="divide-y divide-outline-gray-2">
        <li
          v-for="task in group.tasks"
          :key="task.name"
          class="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
        >
          <button
            type="button"
            class="text-left font-medium text-ink-gray-8 underline decoration-transparent hover:decoration-current"
            @click="emit('showTask', task.name)"
          >
            {{ task.title || task.name }}
          </button>
          <div class="flex flex-wrap items-center gap-x-3 text-sm text-ink-gray-5">
            <span v-if="task.status">{{ __(task.status) }}</span>
            <span v-if="task.due_date">{{ formatDate(task.due_date, 'D MMM, hh:mm a') }}</span>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup>
import { formatDate } from '@/utils'
import { computed } from 'vue'

const props = defineProps({
  tasks: { type: Array, default: () => [] },
  meetingTitles: { type: Object, default: () => ({}) },
})

const emit = defineEmits(['showTask'])

const groups = computed(() => {
  const grouped = new Map()
  for (const task of props.tasks) {
    const meeting = task.custom_meeting
    const name =
      typeof meeting === 'string'
        ? meeting
        : meeting?.value || meeting?.name || ''
    if (!name) continue
    if (!grouped.has(name)) grouped.set(name, [])
    grouped.get(name).push(task)
  }

  return [...grouped.entries()]
    .map(([name, tasks]) => ({
      name,
      title: props.meetingTitles[name] || __('Meeting title unavailable'),
      tasks: tasks.sort((a, b) =>
        (a.title || a.name).localeCompare(b.title || b.name),
      ),
    }))
    .sort((a, b) => a.title.localeCompare(b.title))
})

function openMeeting(name) {
  window.open(
    `/app/crm-meeting-minutes/${encodeURIComponent(name)}`,
    '_blank',
    'noopener,noreferrer',
  )
}
</script>
