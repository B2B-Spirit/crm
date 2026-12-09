<template>
  <button
    type="button"
    class="max-w-full truncate text-left text-sm text-ink-gray-6 underline"
    @click.stop="openMeeting"
  >
    {{ __('Meeting') }}: {{ title || __('Open meeting') }}
  </button>
</template>

<script setup>
import { useRouter } from 'vue-router'
import { useDoctypeModal } from '@/composables/doctypeModal'

const props = defineProps({
  meeting: { type: String, required: true },
  title: { type: String, default: '' },
})

const router = useRouter()
const { show } = useDoctypeModal()
function openMeeting() {
  show.value = false
  router.push({ name: 'Meetings', query: { open: props.meeting } })
}
</script>
