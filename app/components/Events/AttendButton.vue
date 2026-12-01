<template>
  <div class="bg-white/5 border border-white/10 rounded-2xl p-6 text-center">
    <p class="text-white/80 mb-3">
      👥 Записалось: <span class="font-semibold text-white">{{ count }}</span>
    </p>

    <button
      :disabled="loading || !canAttend"
      class="px-8 py-3 rounded-xl font-semibold transition disabled:opacity-50"
      :class="attending
        ? 'bg-green-600 hover:bg-green-700 text-white'
        : 'bg-blue-600 hover:bg-blue-700 text-white'"
      @click="toggleAttend"
    >
      {{ attending ? 'Вы записаны ✓' : 'Я буду' }}
    </button>

    <p v-if="!canAttend" class="text-red-300 text-sm mt-3">
      Только зарегистрированные участники могут записываться.
    </p>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import type { AttendResponse } from '~/types/event'

const props = defineProps<{
  eventId: number
  initialAttending: boolean
  initialCount: number
}>()

const client = useSanctumClient()
const user = useSanctumUser()

const attending = ref(props.initialAttending)
const count = ref(props.initialCount)
const loading = ref(false)

const canAttend = computed(() => !!user.value)

const toggleAttend = async () => {
  if (loading.value) return
  loading.value = true
  try {
    const res = await client<AttendResponse>(`/api/events/${props.eventId}/attend`, {
      method: 'POST',
    })
    attending.value = res.attending
    count.value = res.count
  } catch (e) {
    console.error('Ошибка записи на событие', e)
  } finally {
    loading.value = false
  }
}
</script>