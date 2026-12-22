<template>
  <div class="min-h-screen bg-gradient-to-br from-blue-900 to-purple-900 py-12">
    <div class="container mx-auto px-4">
      <h1 class="text-3xl md:text-4xl font-bold text-white mb-8 text-center">
        Ученичество
      </h1>

      <div v-if="pending" class="text-center py-12">
        <div class="inline-block animate-spin rounded-full h-8 w-8 border-4 border-white border-t-transparent"></div>
      </div>

      <div v-else-if="!courses.length" class="text-center text-white/60 py-12">
        Пока нет опубликованных курсов.
      </div>

      <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <NuxtLink
          v-for="course in courses"
          :key="course.id"
          :to="`/courses/${course.slug}`"
          class="block bg-white/10 hover:bg-white/20 transition rounded-2xl overflow-hidden border border-white/10"
        >
          <div v-if="course.thumbnail_url" class="aspect-video overflow-hidden">
            <img :src="course.thumbnail_url" :alt="course.title" class="w-full h-full object-cover" loading="lazy" />
          </div>
          <div class="p-4">
            <h3 class="text-white font-semibold text-lg mb-2">{{ course.title }}</h3>
            <p class="text-white/60 text-sm line-clamp-3">{{ course.description }}</p>
            <p class="text-blue-300 text-sm mt-3">Тем: {{ course.topics_count }}</p>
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
  'discipleship-courses',
  () => client<{ data: Course[] }>('/api/courses'),
)

const courses = computed<Course[]>(() => data.value?.data ?? [])

useHead({ title: 'Ученичество' })
</script>