<template>
  <div class="min-h-screen bg-gradient-to-br from-blue-900 to-purple-900 py-12">
    <div class="container mx-auto px-4 max-w-5xl">
      <h1 class="text-3xl font-bold text-white mb-8">Курсы</h1>

      <div v-if="pending" class="text-center py-12 text-white/60">Загрузка...</div>

      <div v-else-if="!courses.length" class="text-center text-white/60">
        Курсов пока нет.
      </div>

      <div v-else class="grid gap-6 sm:grid-cols-2">
        <NuxtLink
          v-for="course in courses"
          :key="course.id"
          :to="`/dashboard/courses/${course.slug}`"
          class="group rounded-2xl overflow-hidden bg-white/5 border border-white/10 hover:bg-white/10 transition"
        >
          <div class="h-40 bg-blue-900/40 overflow-hidden">
            <img
              v-if="course.thumbnail_url"
              :src="course.thumbnail_url"
              :alt="course.title"
              class="w-full h-full object-cover group-hover:scale-105 transition"
            />
          </div>
          <div class="p-5">
            <h2 class="text-white font-semibold text-lg">{{ course.title }}</h2>
            <p v-if="course.description" class="text-sm text-gray-400 mt-1 line-clamp-2">
              {{ course.description }}
            </p>
            <div class="mt-3 flex items-center gap-2 text-xs">
              <span class="px-2 py-0.5 rounded bg-white/10 text-white/70">
                {{ course.topics_count }} тем
              </span>
              <span
                v-if="isStaff"
                class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200"
              >
                Преподаватель
              </span>
              <span
                v-else-if="course.enrollment_status === 'approved'"
                class="px-2 py-0.5 rounded bg-blue-500/20 text-blue-200"
              >
                В процессе
              </span>
              <span
                v-else-if="course.enrollment_status === 'completed'"
                class="px-2 py-0.5 rounded bg-green-500/20 text-green-200"
              >
                Завершён
              </span>
            </div>
          </div>
        </NuxtLink>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Course } from "~/types/course";
import type { AuthUser } from "~/types/auth";

const client = useSanctumClient();
const { user } = useSanctumAuth<AuthUser>();

const { data, pending } = await useAsyncData("courses-index", () =>
  client<{ data: Course[] }>("/api/courses"),
);

const courses = computed<Course[]>(() => data.value?.data ?? []);

const isStaff = computed(() => {
  const roles = user.value?.roles?.map((r) => r.value) ?? [];
  return roles.some((r) =>
    ["super_admin", "teacher", "redactorCourse"].includes(r),
  );
});

definePageMeta({
  layout: "default",
  middleware: ["sanctum:auth", "verified"],
});

useHead({ title: "Курсы" });
</script>