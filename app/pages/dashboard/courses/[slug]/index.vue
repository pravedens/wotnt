<template>
  <div class="min-h-screen bg-gradient-to-br from-blue-900 to-purple-900 py-12">
    <div class="container mx-auto px-4 max-w-4xl">
      <div v-if="pending" class="text-center py-12 text-white/60">
        Загрузка...
      </div>

      <div
        v-else-if="error"
        class="bg-red-500/20 border border-red-500/50 rounded-2xl p-8 text-center"
      >
        <p class="text-red-200 text-lg mb-4">{{ error }}</p>
        <NuxtLink
          to="/dashboard/courses"
          class="inline-block px-6 py-2 bg-red-500/30 text-red-200 rounded-lg"
        >
          Назад к курсам
        </NuxtLink>
      </div>

      <article v-else-if="course">
        <!-- Обложка и описание -->
        <div class="rounded-2xl overflow-hidden mb-6 h-64 relative">
          <img
            v-if="course.thumbnail_url"
            :src="course.thumbnail_url"
            :alt="course.title"
            class="absolute inset-0 w-full h-full object-cover"
          />
          <div class="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent"></div>
          <div class="absolute bottom-6 left-6 right-6">
            <h1 class="text-3xl font-bold text-white">{{ course.title }}</h1>
          </div>
        </div>

        <p v-if="course.description" class="text-white/70 mb-8">
          {{ course.description }}
        </p>

        <h2 class="text-xl font-semibold text-white mb-4">Программа курса</h2>

        <div class="space-y-6">
          <div
            v-for="topic in course.topics"
            :key="topic.id"
            class="bg-white/5 border border-white/10 rounded-2xl p-6"
          >
            <h3 class="text-lg font-semibold text-white mb-4">
              {{ topic.position + 1 }}. {{ topic.title }}
            </h3>
            <ul class="space-y-2">
              <li v-for="lesson in topic.lessons" :key="lesson.id">
                <NuxtLink
                  v-if="lesson.is_available || isStaff"
                  :to="`/dashboard/courses/${course.slug}/lessons/${lesson.id}`"
                  class="flex items-center justify-between p-3 rounded-lg hover:bg-white/10 transition"
                >
                  <span class="text-white/90">
                    {{ lesson.title }}
                    <span
                      v-if="lesson.is_completed && !isStaff"
                      class="ml-2 text-green-400 text-xs"
                    >✓ Пройден</span>
                  </span>
                  <span class="text-white/50">
                    <span
                      v-if="lesson.has_test"
                      class="ml-2 px-2 py-0.5 rounded bg-blue-500/30 text-blue-200 text-xs"
                    >Тест</span>
                    <span
                      v-if="lesson.has_essay"
                      class="ml-2 px-2 py-0.5 rounded bg-purple-500/30 text-purple-200 text-xs"
                    >Эссе</span>
                  </span>
                </NuxtLink>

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

        <!-- Кнопка записи / плашка для staff -->
        <div class="text-center mt-10">
          <button
            v-if="canEnroll"
            @click="enroll"
            :disabled="isEnrolling"
            class="px-8 py-3 rounded-xl font-semibold text-white bg-gradient-to-r from-blue-500 to-purple-500 disabled:opacity-50"
          >
            {{ isEnrolling ? "Отправка..." : "Хочу учиться" }}
          </button>

          <p
            v-else-if="enrollStatus === 'pending'"
            class="text-yellow-300"
          >
            Ваша заявка на рассмотрении.
          </p>

          <p
            v-else-if="enrollStatus === 'rejected'"
            class="text-red-300"
          >
            Заявка отклонена. Свяжитесь с преподавателем.
          </p>

          <p v-else-if="isStaff" class="text-sm text-white/60">
            Вы преподаватель курса. Редактирование — в админке.
          </p>
        </div>
      </article>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Course } from "~/types/course";
import type { AuthUser } from "~/types/auth";

const route = useRoute();
const client = useSanctumClient();
const slug = route.params.slug as string;

const { user } = useSanctumAuth<AuthUser>();

const { data, pending, error, refresh } = await useAsyncData(`course-${slug}`, () =>
  client<{ data: Course }>(`/api/courses/${slug}`),
);

const course = computed<Course | null>(() => data.value?.data ?? null);
const enrollStatus = computed(() => course.value?.enrollment_status ?? null);

const isStaff = computed(() => {
  const roles = user.value?.roles?.map((r) => r.value) ?? [];
  return roles.some((r) =>
    ["super_admin", "teacher", "redactorCourse"].includes(r),
  );
});

const canEnroll = computed(() => {
  if (!course.value) return false;
  if (isStaff.value) return false;
  if (enrollStatus.value) return false;
  return true;
});

const isEnrolling = ref(false);

const enroll = async () => {
  if (!course.value) return;
  isEnrolling.value = true;
  try {
    await client(`/api/courses/${course.value.id}/enroll`, { method: "POST" });
    await refresh();
  } catch (e: any) {
    console.error(e);
  } finally {
    isEnrolling.value = false;
  }
};

definePageMeta({
  layout: "default",
  middleware: ["sanctum:auth", "verified"],
});

useHead({ title: computed(() => course.value?.title ?? "Курс") });
</script>