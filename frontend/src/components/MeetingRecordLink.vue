<template>
  <button
    type="button"
    class="max-w-full truncate text-left text-sm text-ink-gray-6 underline"
    :disabled="opening"
    @click.stop="openMeeting"
  >
    {{ __('Meeting') }}: {{ title || __('Open meeting') }}
  </button>
</template>

<script setup>
import { useRouter } from 'vue-router'
import { useDoctypeModal } from '@/composables/doctypeModal'
import { toast } from 'frappe-ui'
import { getMeetingRoute } from '@/utils/meetingNavigation'
import { ref } from 'vue'

const props = defineProps({
  meeting: { type: String, required: true },
  title: { type: String, default: '' },
})

const router = useRouter()
const { show } = useDoctypeModal()
const opening = ref(false)

async function openMeeting() {
  if (opening.value) return
  opening.value = true
  try {
    const target = await getMeetingRoute(props.meeting)
    show.value = false
    router.push(target)
  } catch (err) {
    toast.error(err.messages?.[0] || __('Could not open meeting'))
  } finally {
    opening.value = false
  }
}
</script>
