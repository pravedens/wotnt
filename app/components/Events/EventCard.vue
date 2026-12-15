<template>
  <NuxtLink
    :to="`/events/${event.slug}`"
    class="block bg-white/10 hover:bg-white/20 transition rounded-2xl overflow-hidden border border-white/10 relative"
    :class="{
      'line-through opacity-50': event.is_past,
      'opacity-70 grayscale': event.status === 'cancelled'
    }"
  >
    <!-- Бейдж "Отменено" -->
    <div
      v-if="event.status === 'cancelled'"
      class="absolute top-2 left-2 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded z-10"
    >
      Отменено
    </div>

    <div v-if="event.image_url" class="aspect-video overflow-hidden">
      <img
        :src="event.image_url"
        :alt="event.title"
        class="w-full h-full object-cover"
        loading="lazy"
      />
    </div>

    <div class="p-4">
      <div class="flex items-center justify-between mb-2">
        <h3 class="text-white font-semibold text-lg">{{ event.title }}</h3>
        <span
          v-if="event.color"
          class="w-3 h-3 rounded-full"
          :style="{ backgroundColor: event.color }"
        />
      </div>

      <p class="text-white/60 text-sm mb-2">
        {{ formatDate(event.start_time) }}
        <span v-if="event.start_time">
          в {{ formatTime(event.start_time) }}
        </span>
      </p>

      <p v-if="event.location" class="text-white/50 text-sm mb-3">
        📍 {{ event.location }}
      </p>

      <div class="flex items-center justify-between text-white/70 text-sm">
        <span>👥 {{ event.attendees_count }}</span>
        <span v-if="event.is_attending" class="text-green-400">Вы идёте</span>
      </div>
    </div>
  </NuxtLink>
</template>

<script setup lang="ts">
import type { Event } from '~/types/event'

defineProps<{ event: Event }>()

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  })
</script>