<template>
  <div class="min-h-screen bg-gradient-to-br from-blue-900 to-purple-900 py-12">
    <div class="container mx-auto px-4 max-w-5xl">
      <h1 class="text-3xl font-bold text-white mb-8">Мои курсы</h1>

      <div v-if="pending" class="text-center py-12 text-white/60">Загрузка...</div>
      <div v-else-if="!courses.length" class="text-center text-white/60">Вы ещё не записаны ни на один курс.</div>

      <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <NuxtLink
          v-for="course in courses"
          :key="course.id"
          :to="`/dashboard/courses/${course.slug}`"
          class="block bg-white/10 hover:bg-white/20 transition rounded-2xl overflow-hidden border border-white/10"
        >
          <div v-if="course.thumbnail_url" class="aspect-video">
            <img :src="course.thumbnail_url" :alt="course.title" class="w-full h-full object-cover" />
          </div>
          <div class="p-4">
            <h3 class="text-white font-semibold text-lg mb-1">{{ course.title }}</h3>
            <p class="text-white/60 text-sm">{{ course.description }}</p>
            <p v-if="course.enrollment_status === 'completed'" class="text-green-400 text-sm mt-2">Курс завершён</p>
            <p v-else class="text-blue-300 text-sm mt-2">В процессе</p>
          </div>
        </NuxtLink>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Course } from '~/types/course'

const client = useSanctumClient()

const { data, pending } = await useAsyncData(
  'my-courses',
  () => client<{ data: Course[] }>('/api/my/courses'),
)

const courses = computed<Course[]>(() => data.value?.data ?? [])

definePageMeta({
  layout: 'default',
  middleware: ['sanctum:auth', 'verified'],
})

useHead({ title: 'Мои курсы' })
</script>