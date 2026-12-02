<template>
  <a
    :href="`/app/crm-meeting-minutes/${encodeURIComponent(meeting)}`"
    target="_blank"
    rel="noopener noreferrer"
    class="max-w-full truncate text-sm text-ink-gray-6 underline"
    @click.stop
  >
    {{ __('Meeting') }}: {{ title || __('Open meeting') }}
  </a>
</template>

<script setup>
defineProps({
  meeting: { type: String, required: true },
  title: { type: String, default: '' },
})
</script>
