<template>
  <div v-if="shouldShowBell" class="relative" ref="dropdownRef">
    <!-- Иконка колокольчика -->
    <button
      @click="toggle"
      class="relative p-2 text-white/80 hover:text-white transition"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        class="w-6 h-6"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2"
          d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
        />
      </svg>

      <!-- Красный бейдж с количеством -->
      <span
        v-if="unreadCount > 0"
        class="absolute top-0 right-0 inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-red-100 transform translate-x-1/2 -translate-y-1/2 bg-red-600 rounded-full"
      >
        {{ unreadCount > 9 ? "9+" : unreadCount }}
      </span>
    </button>

    <!-- Выпадающий список -->
    <div
      v-if="isOpen"
      class="absolute right-0 mt-2 w-80 bg-[#1e1b4b] border border-white/10 rounded-xl shadow-2xl z-50 max-h-96 overflow-y-auto"
    >
      <div
        class="p-4 border-b border-white/10 flex justify-between items-center"
      >
        <h3 class="text-white font-semibold">Уведомления</h3>
        <div class="flex gap-3">
          <button
            v-if="unreadCount > 0"
            @click="markAllAsRead"
            class="text-xs text-blue-300 hover:text-blue-200"
          >
            Прочитать все
          </button>
          <button
            v-if="notifications.some((n) => n.read_at)"
            @click="clearRead"
            class="text-xs text-red-300 hover:text-red-200"
          >
            Очистить
          </button>
        </div>
      </div>

      <div
        v-if="notifications.length === 0"
        class="p-4 text-center text-gray-400 text-sm"
      >
        Нет уведомлений
      </div>

      <div v-else>
        <div
          v-for="notif in notifications"
          :key="notif.id"
          class="p-4 border-b border-white/5 hover:bg-white/5 transition cursor-pointer flex gap-3"
          :class="{ 'bg-white/5': !notif.read_at }"
          @click="handleClick(notif)"
        >
          <!-- 👇 Красная точка для непрочитанных -->
          <div
            v-if="!notif.read_at"
            class="mt-1.5 w-2 h-2 rounded-full bg-red-500 shrink-0"
          ></div>

          <div class="flex-1">
            <p
              class="text-sm mb-1"
              :class="
                !notif.read_at ? 'text-white font-medium' : 'text-gray-300'
              "
            >
              {{ notif.data.message || notif.data.title }}
            </p>
            <p class="text-gray-400 text-xs">
              {{ formatDate(notif.created_at) }}
            </p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from "vue";
import { useRouter } from "vue-router";
import type { AuthUser } from "~/types/auth";

const client = useSanctumClient();
const router = useRouter();
const { user } = useSanctumAuth<AuthUser>();

const isOpen = ref(false);
const dropdownRef = ref<HTMLElement | null>(null);
const notifications = ref<any[]>([]);

// Считаем непрочитанные
const unreadCount = computed(
  () => notifications.value.filter((n) => !n.read_at).length,
);

// Загрузка уведомлений (только если пользователь авторизован)
const fetchNotifications = async () => {
  if (!user.value) return; // Не грузим для гостей

  try {
    const res = await client<{ data: any[] }>("/api/user/notifications");
    notifications.value = res.data;
  } catch (e) {
    console.error("Ошибка загрузки уведомлений", e);
  }
};

// Переключение видимости
const toggle = () => {
  if (!user.value) {
    // Можно перенаправить на вход или показать сообщение
    router.push("/auth/login");
    return;
  }
  isOpen.value = !isOpen.value;
  if (isOpen.value) fetchNotifications();
};

// Отметить все как прочитанные
const markAllAsRead = async () => {
  try {
    await client("/api/user/notifications/read-all", { method: "POST" });
    notifications.value.forEach((n) => (n.read_at = new Date().toISOString()));
  } catch (e) {
    console.error(e);
  }
};

const clearRead = async () => {
  try {
    await client("/api/user/notifications/clear-read", { method: "DELETE" });
    // Убираем прочитанные из локального списка
    notifications.value = notifications.value.filter((n) => !n.read_at);
  } catch (e) {
    console.error("Ошибка очистки уведомлений", e);
  }
};

// Клик по уведомлению
const handleClick = async (notif: any) => {
  if (!notif.read_at) {
    await client(`/api/user/notifications/${notif.id}/read`, {
      method: "POST",
    });
    notif.read_at = new Date().toISOString();
  }

  // Переход по ссылке, если есть slug
  if (notif.data.slug) {
    router.push(`/events/${notif.data.slug}`);
  } else if (notif.data.event_id) {
    router.push("/events"); // Запасной вариант
  }

  isOpen.value = false;
};

// Показываем колокольчик, только если пользователь дал согласие хотя бы на один тип уведомлений
const shouldShowBell = computed(() => {
  return (
    !!user.value &&
    (user.value.notify_events_email || user.value.notify_events_push)
  );
});

// Форматирование даты
const formatDate = (iso: string) => {
  return new Date(iso).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

// Закрытие при клике вне компонента
const handleClickOutside = (event: MouseEvent) => {
  if (dropdownRef.value && !dropdownRef.value.contains(event.target as Node)) {
    isOpen.value = false;
  }
};

onMounted(() => {
  document.addEventListener("click", handleClickOutside);
  fetchNotifications(); // Первоначальная загрузка для бейджа
});

onBeforeUnmount(() => {
  document.removeEventListener("click", handleClickOutside);
});
</script>
