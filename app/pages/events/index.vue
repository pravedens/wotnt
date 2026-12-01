<template>
  <div class="min-h-screen bg-gradient-to-br from-blue-900 to-purple-900 py-12">
    <div class="container mx-auto px-4">
      <h1 class="text-3xl md:text-4xl font-bold text-white mb-8 text-center">
        Календарь событий
      </h1>

      <EventsCalendar />
    </div>
  </div>
</template>

<script setup lang="ts">
useHead({ title: 'Календарь событий' })
</script>