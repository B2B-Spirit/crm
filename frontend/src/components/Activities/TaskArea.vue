<template>
  <div v-if="tasks.length">
    <section
      v-for="group in taskGroups"
      :id="group.name ? `meeting-task-group-${group.name}` : undefined"
      :key="group.name"
      class="mb-5"
    >
      <header class="flex items-center justify-between gap-2 rounded-4 bg-surface-gray-1 px-3 py-2">
        <h3 class="font-semibold text-ink-gray-9">{{ group.title }}</h3>
        <MeetingRecordLink
          v-if="group.name"
          :meeting="group.name"
          :title="group.title"
        />
      </header>
    <div v-for="(task, i) in group.items" :key="task.name">
      <div
        class="activity flex cursor-pointer gap-6 rounded-4 p-2.5 duration-300 ease-in-out hover:bg-surface-gray-1"
        @click="modalRef.showTask(task)"
      >
        <div class="flex flex-1 flex-col gap-1.5 text-base truncate">
          <div class="font-medium text-ink-gray-9 truncate">
            {{ task.title }}
          </div>
          <div class="flex gap-1.5 text-ink-gray-8">
            <div class="flex items-center gap-1.5">
              <UserAvatar :user="task.assigned_to" size="xs" />
              {{ getUser(task.assigned_to).full_name }}
            </div>
            <div v-if="task.due_date" class="flex items-center justify-center">
              <DotIcon class="h-2.5 w-2.5 text-ink-gray-5" :radius="2" />
            </div>
            <div v-if="task.due_date">
              <Tooltip
                :text="formatDate(task.due_date, 'ddd, MMM D, YYYY | hh:mm a')"
              >
                <div class="flex gap-2">
                  <CalendarIcon />
                  <div>{{ formatDate(task.due_date, 'D MMM, hh:mm a') }}</div>
                </div>
              </Tooltip>
            </div>
            <div class="flex items-center justify-center">
              <DotIcon class="h-2.5 w-2.5 text-ink-gray-5" :radius="2" />
            </div>
            <div class="flex gap-2">
              <TaskPriorityIcon :priority="task.priority" />
              {{ task.priority }}
            </div>
          </div>
        </div>
        <div class="flex items-center gap-1">
          <Dropdown
            :options="taskStatusOptions(modalRef.updateTaskStatus, task)"
          >
            <Button
              :tooltip="__('Change Status')"
              variant="ghost"
              class="hover:bg-surface-gray-4"
              @click.stop.prevent
            >
              <TaskStatusIcon :status="task.status" />
            </Button>
          </Dropdown>
          <Dropdown
            :options="[
              {
                label: __('Delete'),
                icon: 'lucide-trash-2',
                onClick: () => {
                  $dialog({
                    title: __('Delete Task'),
                    message: __('Are you sure you want to delete this task?'),
                    actions: [
                      {
                        label: __('Delete'),
                        theme: 'red',
                        variant: 'solid',
                        onClick({ close }) {
                          modalRef.deleteTask(task.name)
                          close()
                        },
                      },
                    ],
                  })
                },
              },
            ]"
          >
            <Button
              icon="lucide-more-horizontal"
              variant="ghost"
              class="hover:bg-surface-gray-4 text-ink-gray-9"
              @click.stop.prevent
            />
          </Dropdown>
        </div>
      </div>
      <div
        v-if="i < group.items.length - 1"
        class="h-px border-t border-outline-elevation-2"
      />
    </div>
    </section>
  </div>
</template>
<script setup>
import CalendarIcon from '@/components/Icons/CalendarIcon.vue'
import TaskStatusIcon from '@/components/Icons/TaskStatusIcon.vue'
import TaskPriorityIcon from '@/components/Icons/TaskPriorityIcon.vue'
import DotIcon from '@/components/Icons/DotIcon.vue'
import UserAvatar from '@/components/UserAvatar.vue'
import MeetingRecordLink from '@/components/MeetingRecordLink.vue'
import { formatDate, taskStatusOptions } from '@/utils'
import { groupByMeeting } from '@/utils/meetingGroups'
import { usersStore } from '@/stores/users'
import { globalStore } from '@/stores/global'
import { Tooltip, Dropdown } from 'frappe-ui'
import { computed, nextTick, watch } from 'vue'
import { useRoute } from 'vue-router'

const props = defineProps({
  tasks: { type: Array, default: () => [] },
  modalRef: { type: Object, default: () => ({}) },
})

const { getUser } = usersStore()
const { $dialog } = globalStore()
const route = useRoute()
const taskGroups = computed(() => {
  const { groups, unsorted } = groupByMeeting(props.tasks)
  return [
    ...(unsorted.length ? [{ name: '', title: __('Unsorted tasks'), items: unsorted }] : []),
    ...groups.map((group) => ({
      ...group,
      title: group.title || __('Meeting title unavailable'),
    })),
  ]
})

watch(
  () => [route.query.meeting, props.tasks],
  async ([meeting]) => {
    if (typeof meeting !== 'string' || !meeting) return
    await nextTick()
    document
      .getElementById(`meeting-task-group-${meeting}`)
      ?.scrollIntoView({ block: 'center' })
  },
  { immediate: true },
)
</script>
