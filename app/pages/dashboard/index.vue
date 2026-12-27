<script setup lang="ts">
import type { AuthUser } from "~/types/auth";
import type { HomepageResponse } from "~/types/home";
import type { Course, CertificateListResponse } from "~/types/course";

definePageMeta({
  middleware: "sanctum:auth",
});

const { user, logout, refreshIdentity } = useSanctumAuth<AuthUser>();
const banners = useBanners();
const client = useSanctumClient();

const { data: dashboardData } = await useAsyncData(
  "dashboard-data",
  () => client<HomepageResponse>("/api/homepage"),
  { lazy: true },
);

const { data: myCourses } = await useAsyncData(
  "dashboard-my-courses",
  () => client<{ data: Course[] }>("/api/courses/my"),
  { lazy: true },
);

const { data: myCertificates } = await useAsyncData(
  "dashboard-my-certificates",
  () => client<CertificateListResponse>("/api/my/certificates"),
  { lazy: true },
);

const formatDate = (d: string) =>
  new Date(d).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

const refreshing = ref(false);
const EMAIL_UNVERIFIED_KEY = "email-unverified";

let lastHiddenTime = 0;

const refreshUser = async (showError = true) => {
  if (refreshing.value) return;
  refreshing.value = true;

  try {
    await refreshIdentity();
  } catch (error) {
    console.error("Не удалось обновить пользователя:", error);
    if (showError) {
      banners.error("Не удалось получить актуальный статус почты.");
    }
  } finally {
    refreshing.value = false;
  }
};

const syncEmailBanner = () => {
  if (!user.value) {
    banners.removeByKey(EMAIL_UNVERIFIED_KEY);
    return;
  }

  if (user.value.email_verified_at) {
    banners.removeByKey(EMAIL_UNVERIFIED_KEY);
    return;
  }

  banners.upsertByKey(EMAIL_UNVERIFIED_KEY, {
    type: "warning",
    title: "Email не подтверждён",
    message: "Подтвердите email, чтобы получить полный доступ к функциям.",
    persistent: true,
  });
};

const resendVerification = async () => {
  try {
    await client("/email/verification-notification", { method: "POST" });
    banners.success("Письмо отправлено. Проверьте почту.");
  } catch (error: any) {
    const msg =
      error.response?._data?.message ??
      "Не удалось отправить письмо. Попробуйте позже.";
    banners.error(msg);
  }
};

const handleVisibilityChange = () => {
  if (document.visibilityState === "hidden") {
    lastHiddenTime = Date.now();
  } else if (document.visibilityState === "visible") {
    if (Date.now() - lastHiddenTime > 2000) {
      refreshUser(false);
    }
  }
};

onMounted(async () => {
  await refreshUser();
  syncEmailBanner();
  document.addEventListener("visibilitychange", handleVisibilityChange);
});

onBeforeUnmount(() => {
  document.removeEventListener("visibilitychange", handleVisibilityChange);
});

watch(user, () => {
  syncEmailBanner();
});

const handleLogout = async () => {
  banners.clear();
  await logout();
  await navigateTo("/auth/login");
};
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
    <div class="mb-8">
      <h1 class="text-3xl sm:text-4xl font-bold text-white mb-2">Кабинет</h1>
      <p class="text-gray-300">Добро пожаловать в личный кабинет.</p>
    </div>

    <!-- Карточка профиля -->
    <div
      class="rounded-2xl bg-white/5 backdrop-blur-md border border-white/10 p-6 sm:p-8 mb-6"
    >
      <div class="flex items-start justify-between gap-4 flex-wrap">
        <div class="flex items-center gap-4">
          <div
            class="w-14 h-14 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-purple-500/30 shrink-0"
          >
            {{ (user?.name ?? "Г").charAt(0).toUpperCase() }}
          </div>
          <div>
            <p class="text-lg font-semibold text-white">
              Привет, {{ user?.name ?? "гость" }}
            </p>
            <div v-if="user?.roles?.length" class="flex flex-wrap gap-2 mt-2">
              <span
                v-for="role in user.roles"
                :key="role.value"
                class="inline-block px-2 py-0.5 text-xs font-medium rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30"
                :title="role.value"
              >
                {{ role.label }}
              </span>
            </div>
            <p v-if="user?.email" class="text-sm text-gray-300 mt-0.5">
              {{ user.email }}
            </p>
          </div>
        </div>

        <NuxtLink
          to="/sermons/favorites"
          class="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white bg-purple-500/20 border border-purple-500/30 hover:bg-purple-500/30 transition"
        >
          <svg
            class="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"
            />
          </svg>
          Избранное
        </NuxtLink>

        <button
          type="button"
          @click="handleLogout"
          class="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-gray-200 border border-white/20 hover:text-white hover:bg-white/10 transition"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="w-4 h-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
            />
          </svg>
          Выйти
        </button>
      </div>
    </div>

    <!-- Карточка статуса аккаунта -->
    <div
      class="rounded-2xl bg-white/5 backdrop-blur-md border border-white/10 p-6 sm:p-8 mb-6"
    >
      <h2 class="text-lg font-semibold text-white mb-4">Статус аккаунта</h2>

      <div v-if="refreshing" class="flex items-center gap-3 text-gray-300">
        <svg
          class="w-5 h-5 animate-spin text-blue-400"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            class="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            stroke-width="4"
          ></circle>
          <path
            class="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
          ></path>
        </svg>
        Проверяем статус почты…
      </div>

      <div
        v-else-if="user?.email_verified_at"
        class="flex items-center gap-3 p-3 bg-emerald-500/20 border border-emerald-500/50 rounded-lg text-emerald-200 text-sm"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="w-5 h-5 shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          stroke-width="2"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
        Email подтверждён
      </div>

      <div v-else-if="user" class="space-y-4">
        <div
          class="flex items-start gap-3 p-4 bg-amber-500/20 border border-amber-500/50 rounded-lg text-amber-200 text-sm"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="w-5 h-5 shrink-0 mt-0.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
          <div>
            <p class="font-semibold mb-1">Требуется подтверждение</p>
            <p class="opacity-90">
              Мы отправили письмо на
              <span class="font-medium text-white">{{ user.email }}</span
              >. Перейдите по ссылке в письме, чтобы активировать аккаунт.
            </p>
          </div>
        </div>

        <div class="pt-2">
          <p class="text-xs text-gray-400 mb-3">
            Не получили письмо или ссылка устарела? Проверьте папку «Спам» или
            запросите новое письмо.
          </p>
          <button
            type="button"
            @click="resendVerification"
            class="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-white/10 border border-white/20 hover:bg-white/20 transition"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="w-4 h-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              stroke-width="2"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
              />
            </svg>
            Отправить письмо повторно
          </button>
        </div>
      </div>
    </div>

    <!-- Мои курсы -->
    <div
      class="rounded-2xl bg-white/5 backdrop-blur-md border border-white/10 p-6 sm:p-8 mb-6"
    >
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-lg font-semibold text-white">Мои курсы</h2>
        <NuxtLink
          to="/dashboard/courses"
          class="text-sm text-blue-300 hover:text-blue-200"
        >
          Все курсы →
        </NuxtLink>
      </div>

      <div v-if="myCourses?.data?.length" class="grid gap-4 sm:grid-cols-2">
        <NuxtLink
          v-for="course in myCourses.data"
          :key="course.id"
          :to="`/dashboard/courses/${course.slug}`"
          class="group flex gap-4 p-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition"
        >
          <div
            class="w-24 h-16 rounded-lg overflow-hidden bg-blue-900/40 shrink-0"
          >
            <img
              v-if="course.thumbnail_url"
              :src="course.thumbnail_url"
              :alt="course.title"
              class="w-full h-full object-cover"
            />
          </div>
          <div class="min-w-0">
            <p
              class="text-white font-medium truncate group-hover:text-blue-200"
            >
              {{ course.title }}
            </p>
            <p class="text-xs text-gray-400 mt-1">
              {{
                course.enrollment_status === "completed"
                  ? "Курс завершён"
                  : "В процессе"
              }}
            </p>
          </div>
        </NuxtLink>
      </div>

      <p v-else class="text-sm text-gray-400">
        У вас пока нет назначенных курсов.
        <NuxtLink
          to="/dashboard/courses"
          class="text-blue-300 hover:text-blue-200"
        >
          Перейти в каталог
        </NuxtLink>
      </p>
    </div>

    <!-- Мои сертификаты -->
    <div
      class="rounded-2xl bg-white/5 backdrop-blur-md border border-white/10 p-6 sm:p-8 mb-6"
    >
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-lg font-semibold text-white">Мои сертификаты</h2>
        <NuxtLink
          to="/dashboard/certificates"
          class="text-sm text-blue-300 hover:text-blue-200"
        >
          Все сертификаты →
        </NuxtLink>
      </div>

      <div v-if="myCertificates?.data?.length" class="space-y-3">
        <div
          v-for="cert in myCertificates.data"
          :key="cert.id"
          class="flex items-center justify-between gap-4 p-4 rounded-xl bg-white/5 border border-white/10"
        >
          <div class="min-w-0">
            <p class="text-white font-medium truncate">
              {{ cert.course.title }}
            </p>
            <p class="text-xs text-gray-400 mt-1">
              Выдан: {{ cert.issued_at ? formatDate(cert.issued_at) : "—" }}
            </p>
          </div>
          <a
            v-if="cert.pdf_url"
            :href="cert.pdf_url"
            target="_blank"
            rel="noopener"
            class="text-sm text-blue-300 hover:text-blue-200 whitespace-nowrap"
          >
            Скачать
          </a>
        </div>
      </div>

      <p v-else class="text-sm text-gray-400">
        Сертификатов пока нет. Завершите курс, чтобы получить сертификат.
      </p>
    </div>

    <!-- Блоки дней рождения и ушедших -->
    <div
      v-if="dashboardData?.show_personal_blocks"
      class="grid grid-cols-1 md:grid-cols-2 gap-8 mb-6"
    >
      <HomeBirthdaysBlock
        :birthdays="dashboardData.birthdays"
        :settings="dashboardData.settings.birthdays"
      />
      <HomeDeceasedBlock
        :deceased="dashboardData.deceased"
        :settings="dashboardData.settings.deceased"
      />
    </div>
  </div>
</template>
