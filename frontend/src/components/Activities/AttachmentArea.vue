<template>
  <div v-if="attachments.length">
    <p v-if="error" role="alert" class="mb-2 text-ink-red-4">{{ error }}</p>
    <section v-for="group in attachmentGroups" :key="group.name" class="mb-5">
      <header class="flex items-center justify-between gap-2 rounded-4 bg-surface-gray-1 px-3 py-2">
        <h3 class="font-semibold text-ink-gray-9">{{ group.title }}</h3>
        <MeetingRecordLink v-if="group.name" :meeting="group.name" :title="group.title" />
      </header>
    <div
      v-for="(attachment, i) in group.items"
      :id="`attachment-${attachment.name}`"
      :key="attachment.name"
    >
      <div
        class="activity flex justify-between gap-2 hover:bg-surface-sidebar rounded-4 text-base p-2.5 cursor-pointer"
        @click="openFile(attachment)"
      >
        <div class="flex gap-2 truncate">
          <div
            class="size-11 bg-surface-base rounded-4 overflow-hidden flex-shrink-0 flex justify-center items-center"
            :class="{ border: !isImage(attachment.file_type) }"
          >
            <img
              v-if="isImage(attachment.file_type)"
              class="size-full object-cover"
              :src="attachment.file_url"
              :alt="attachment.file_name"
            />
            <component
              :is="fileIcon(attachment.file_type)"
              v-else
              class="size-4 text-ink-gray-7"
            />
          </div>
          <div class="flex flex-col justify-center gap-1 truncate">
            <div class="text-base text-ink-gray-8 truncate">
              {{ attachment.file_name }}
            </div>
            <MeetingRecordLink
              v-if="attachment.custom_meeting"
              :meeting="attachment.custom_meeting"
              :title="attachment.meeting_title"
            />
            <div class="mb-1 text-sm text-ink-gray-5">
              {{ convertSize(attachment.file_size) }}
            </div>
          </div>
        </div>
        <div class="flex flex-col items-end gap-2 flex-shrink-0">
          <TimelineTimestamp :date="attachment.creation" />
          <label class="flex items-center gap-1.5 text-sm text-ink-gray-7" @click.stop>
            <span>{{ __('Importance') }}</span>
            <span class="relative inline-flex">
              <select
                class="h-7 min-w-[5.5rem] appearance-none rounded-4 border border-outline-gray-2 bg-surface-base py-1 pl-2 pr-7 text-xs text-ink-gray-8 shadow-sm transition-colors hover:border-outline-gray-3 focus:border-outline-gray-4 focus:outline-none focus:ring-1 focus:ring-outline-gray-3 disabled:cursor-not-allowed disabled:opacity-60"
                :value="attachment.custom_meeting_importance || ''"
                :disabled="saving === attachment.name"
                @change="setImportance(attachment, $event)"
                @click.stop
              >
                <option value="">{{ __('Not set') }}</option>
                <option value="High">{{ __('High') }}</option>
                <option value="Medium">{{ __('Medium') }}</option>
                <option value="Low">{{ __('Low') }}</option>
              </select>
              <span
                class="lucide-chevron-down pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-ink-gray-5"
                aria-hidden="true"
              />
            </span>
          </label>
          <div class="flex gap-1">
            <Button
              :tooltip="
                attachment.is_private ? __('Make Public') : __('Make Private')
              "
              class="!size-5"
              @click.stop="
                togglePrivate(attachment.name, attachment.is_private)
              "
            >
              <template #icon>
                <span
                  :class="
                    attachment.is_private ? 'lucide-lock' : 'lucide-unlock'
                  "
                  class="size-3 text-ink-gray-7"
                  aria-hidden="true"
                />
              </template>
            </Button>
            <Button
              :tooltip="__('Delete Attachment')"
              class="!size-5"
              @click.stop="() => deleteAttachment(attachment.name)"
            >
              <template #icon>
                <span
                  class="lucide-trash-2 size-3 text-ink-gray-7"
                  aria-hidden="true"
                />
              </template>
            </Button>
          </div>
        </div>
      </div>
      <div
        v-if="i < group.items.length - 1"
        class="mx-2 h-px border-t border-outline-elevation-2"
      />
    </div>
    </section>
  </div>
</template>
<script setup>
import FileAudioIcon from '@/components/Icons/FileAudioIcon.vue'
import FileTextIcon from '@/components/Icons/FileTextIcon.vue'
import FileVideoIcon from '@/components/Icons/FileVideoIcon.vue'
import MeetingRecordLink from '@/components/MeetingRecordLink.vue'
import { globalStore } from '@/stores/global'
import { call } from 'frappe-ui'
import TimelineTimestamp from '@/components/Activities/TimelineTimestamp.vue'
import { convertSize, isImage } from '@/utils'
import { groupByMeeting } from '@/utils/meetingGroups'
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

const props = defineProps({
  attachments: { type: Array, default: () => [] },
  sortBy: { type: String, default: 'importance' },
})

const emit = defineEmits(['reload'])

const { $dialog } = globalStore()
const route = useRoute()
const error = ref('')
const saving = ref('')
const attachmentGroups = computed(() => {
  const { groups, unsorted } = groupByMeeting(props.attachments)
  const importance = { High: 3, Medium: 2, Low: 1 }
  return [
    ...(unsorted.length ? [{ name: '', title: __('Unsorted attachments'), items: unsorted }] : []),
    ...groups.map((group) => ({
      ...group,
      title: group.title || __('Meeting title unavailable'),
    })),
  ].map((group) => ({
    ...group,
    items: [...group.items].sort((a, b) => {
      if (props.sortBy === 'alphabetical') {
        return (a.file_name || '').localeCompare(b.file_name || '', undefined, {
          numeric: true,
          sensitivity: 'base',
        })
      }
      return (importance[b.custom_meeting_importance] || 0) -
        (importance[a.custom_meeting_importance] || 0)
    }),
  }))
})

watch(
  () => [route.query.attachment, props.attachments],
  async ([name]) => {
    if (typeof name !== 'string') return
    await nextTick()
    document.getElementById(`attachment-${name}`)?.scrollIntoView({ block: 'center' })
  },
  { immediate: true },
)

async function setImportance(attachment, event) {
  saving.value = attachment.name
  error.value = ''
  try {
    await call('frappe.client.set_value', {
      doctype: 'File',
      name: attachment.name,
      fieldname: 'custom_meeting_importance',
      value: event.target.value,
    })
    emit('reload')
  } catch (err) {
    event.target.value = attachment.custom_meeting_importance || ''
    error.value = err.messages?.[0] || __('Could not update attachment importance')
  } finally {
    saving.value = ''
  }
}

function openFile(attachment) {
  window.open(attachment.file_url, '_blank')
}

function togglePrivate(fileName, isPrivate) {
  let changeTo = isPrivate ? __('public') : __('private')
  let title = __('Make attachment {0}', [changeTo])
  let message = __('Are you sure you want to make this attachment {0}?', [
    changeTo,
  ])
  $dialog({
    title,
    message,
    actions: [
      {
        label: __('Make {0}', [changeTo]),
        variant: 'solid',
        onClick: async ({ close }) => {
          await call('frappe.client.set_value', {
            doctype: 'File',
            name: fileName,
            fieldname: {
              is_private: !isPrivate,
            },
          })
          emit('reload')
          close()
        },
      },
    ],
  })
}

function deleteAttachment(fileName) {
  $dialog({
    title: __('Delete Attachment'),
    message: __('Are you sure you want to delete this attachment?'),
    actions: [
      {
        label: __('Delete'),
        variant: 'solid',
        theme: 'red',
        onClick: async ({ close }) => {
          await call('frappe.client.delete', {
            doctype: 'File',
            name: fileName,
          })
          emit('reload')
          close()
        },
      },
    ],
  })
}

function fileIcon(type) {
  if (!type) return FileTextIcon
  let audioExtentions = ['wav', 'mp3', 'ogg', 'flac', 'aac']
  let videoExtentions = ['mp4', 'avi', 'mkv', 'flv', 'mov']
  if (audioExtentions.includes(type.toLowerCase())) {
    return FileAudioIcon
  } else if (videoExtentions.includes(type.toLowerCase())) {
    return FileVideoIcon
  }
  return FileTextIcon
}
</script>
