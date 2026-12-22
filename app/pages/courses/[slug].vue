<template>
  <div class="min-h-screen bg-gradient-to-br from-blue-900 to-purple-900 py-12">
    <div class="container mx-auto px-4 max-w-4xl">
      <div v-if="pending" class="text-center py-12">
        <div
          class="inline-block animate-spin rounded-full h-8 w-8 border-4 border-white border-t-transparent"
        ></div>
      </div>

      <div
        v-else-if="error"
        class="bg-red-500/20 border border-red-500/50 rounded-2xl p-8 text-center"
      >
        <p class="text-red-200 text-lg mb-4">{{ error }}</p>
        <NuxtLink
          to="/discipleship"
          class="inline-block px-6 py-2 bg-red-500/30 text-red-200 rounded-lg"
        >
          К списку курсов
        </NuxtLink>
      </div>

      <article v-else-if="course">
        <header class="relative rounded-2xl overflow-hidden mb-8 h-72">
          <img
            v-if="course.thumbnail_url"
            :src="course.thumbnail_url"
            :alt="course.title"
            class="absolute inset-0 w-full h-full object-cover"
          />
          <div
            class="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-black/30"
          ></div>
          <div class="relative h-full flex flex-col justify-end p-8">
            <h1 class="text-3xl md:text-4xl font-bold text-white mb-2">
              {{ course.title }}
            </h1>
          </div>
        </header>

        <p
          v-if="course.description"
          class="text-white/80 whitespace-pre-line mb-8"
        >
          {{ course.description }}
        </p>

        <section v-if="course.topics?.length" class="mb-8">
          <h2 class="text-2xl font-semibold text-white mb-4">
            Программа курса
          </h2>
          <div class="space-y-4">
            <div
              v-for="topic in course.topics"
              :key="topic.id"
              class="bg-white/5 border border-white/10 rounded-2xl p-5"
            >
              <h3 class="text-white font-semibold text-lg mb-3">
                {{ topic.position + 1 }}. {{ topic.title }}
              </h3>
              <ul class="space-y-2">
                <li
                  v-for="lesson in topic.lessons"
                  :key="lesson.id"
                  class="flex items-center justify-between text-sm"
                >
                  <span class="text-white/80">{{ lesson.title }}</span>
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
                </li>
              </ul>
            </div>
          </div>
        </section>

        <div class="text-center">
          <template
            v-if="
              course.enrollment_status === 'approved' ||
              course.enrollment_status === 'completed'
            "
          >
            <NuxtLink
              :to="`/dashboard/courses/${course.slug}`"
              class="inline-block px-8 py-3 rounded-xl font-semibold text-white bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 shadow-lg transition"
            >
              Перейти к урокам
            </NuxtLink>
          </template>
          <template v-else-if="course.enrollment_status === 'pending'">
            <p class="text-yellow-300">
              Ваша заявка на рассмотрении у преподавателя.
            </p>
          </template>
          <template v-else-if="course.enrollment_status === 'rejected'">
            <p class="text-red-300 mb-3">
              Заявка отклонена. Свяжитесь с преподавателем или попробуйте позже.
            </p>
            <button
              @click="enroll"
              :disabled="isEnrolling"
              class="px-8 py-3 rounded-xl font-semibold text-white bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 shadow-lg disabled:opacity-50 transition"
            >
              {{ isEnrolling ? "Отправка..." : "Подать заново" }}
            </button>
          </template>
          <template v-else>
            <button
              @click="enroll"
              :disabled="isEnrolling"
              class="px-8 py-3 rounded-xl font-semibold text-white bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 shadow-lg disabled:opacity-50 transition"
            >
              {{ isEnrolling ? "Отправка..." : "Хочу учиться" }}
            </button>
          </template>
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
const router = useRouter();
const banners = useBanners();
const { user } = useSanctumAuth<AuthUser>();

const course = ref<Course | null>(null);
const pending = ref(true);
const error = ref<string | null>(null);
const isEnrolling = ref(false);

const slug = route.params.slug as string;

try {
  const res = await client<{ data: Course }>(`/api/courses/${slug}`);
  course.value = res.data;
} catch (e: any) {
  if (e?.status === 404) {
    throw createError({ statusCode: 404, statusMessage: "Курс не найден" });
  }
  error.value = "Не удалось загрузить курс.";
} finally {
  pending.value = false;
}

const isProfileComplete = computed(() => {
  const u = user.value;
  if (!u) return false;

  return Boolean(
    u.consent_pd &&
    u.last_name &&
    u.phone &&
    u.avatar_path &&
    u.city &&
    u.church_name &&
    u.birth_date &&
    u.gender &&
    u.marital_status,
  );
});

const enroll = async () => {
  // 1. Неавторизован → регистрация с enroll
  if (!user.value) {
    router.push({ path: "/auth/register", query: { enroll: slug } });
    return;
  }

  // 2. Профиль не заполнен → профиль с enroll
  if (!isProfileComplete.value) {
    router.push({ path: "/auth/profile", query: { enroll: slug } });
    return;
  }

  // 3. Отправляем заявку
  isEnrolling.value = true;
  try {
    const res = await client<{ status: string; message: string }>(
      `/api/courses/${slug}/enroll`,
      { method: "POST" },
    );

    if (course.value) {
      course.value.enrollment_status = res.status as any;
    }

    if (res.message) {
      if (res.status === "rejected") {
        banners.warning(res.message);
      } else {
        banners.success(res.message);
      }
    }
  } catch (e: any) {
    banners.error(e?.data?.message ?? "Не удалось отправить заявку.");
  } finally {
    isEnrolling.value = false;
  }
};

useHead({ title: course.value?.title ?? "Курс" });
</script>