<template>
  <div class="min-h-screen bg-gradient-to-br from-blue-900 to-purple-900 py-12">
    <div class="container mx-auto px-4 max-w-4xl">
      <div v-if="pending" class="text-center py-12 text-white/60">
        Загрузка...
      </div>

      <article v-else-if="course">
        <h1 class="text-3xl font-bold text-white mb-6">{{ course.title }}</h1>

        <div class="space-y-6">
          <div
            v-for="topic in course.topics"
            :key="topic.id"
            class="bg-white/5 border border-white/10 rounded-2xl p-6"
          >
            <h2 class="text-xl font-semibold text-white mb-4">
              {{ topic.position + 1 }}. {{ topic.title }}
            </h2>
            <ul class="space-y-2">
              <li v-for="lesson in topic.lessons" :key="lesson.id">
                <!-- Доступный урок — ссылка -->
                <NuxtLink
                  v-if="lesson.is_available"
                  :to="`/dashboard/courses/${course.slug}/lessons/${lesson.id}`"
                  class="flex items-center justify-between p-3 rounded-lg hover:bg-white/10 transition"
                >
                  <span class="text-white/90">
                    {{ lesson.title }}
                    <span
                      v-if="lesson.is_completed"
                      class="ml-2 text-green-400 text-xs"
                      >✓ Пройден</span
                    >
                  </span>
                  <span class="text-white/50">
                    <span
                      v-if="lesson.has_test"
                      class="ml-2 px-2 py-0.5 rounded bg-blue-500/30 text-blue-200 text-xs"
                      >Тест</span
                    >
                    <span
                      v-if="lesson.has_essay"
                      class="ml-2 px-2 py-0.5 rounded bg-purple-500/30 text-purple-200 text-xs"
                      >Эссе</span
                    >
                  </span>
                </NuxtLink>

                <!-- Закрытый урок — без ссылки, с замком -->
                <div
                  v-else
                  class="flex items-center justify-between p-3 rounded-lg bg-white/5 opacity-60 cursor-not-allowed"
                  title="Сначала пройдите предыдущие уроки"
                >
                  <span class="text-white/60 flex items-center gap-2">
                    🔒 {{ lesson.title }}
                  </span>
                  <span class="text-white/30 text-xs">Закрыт</span>
                </div>
              </li>
            </ul>
          </div>
        </div>
      </article>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Course } from "~/types/course";

const route = useRoute();
const client = useSanctumClient();
const slug = route.params.slug as string;

const { data, pending } = await useAsyncData(`course-${slug}`, () =>
  client<{ data: Course }>(`/api/courses/${slug}`),
);

const course = computed<Course | null>(() => data.value?.data ?? null);

definePageMeta({
  layout: "default",
  middleware: ["sanctum:auth", "verified"],
});
</script>
