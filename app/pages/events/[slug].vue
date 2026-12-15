<template>
  <div class="min-h-screen bg-gradient-to-br from-blue-900 to-purple-900 py-12">
    <div class="container mx-auto px-4">
      <!-- Загрузка -->
      <div v-if="pending" class="text-center py-12">
        <div
          class="inline-block animate-spin rounded-full h-8 w-8 border-4 border-white border-t-transparent"
        ></div>
      </div>

      <!-- Ошибка -->
      <div
        v-else-if="error"
        class="bg-red-500/20 border border-red-500/50 rounded-2xl p-8 text-center max-w-2xl mx-auto"
      >
        <p class="text-red-200 text-lg mb-4">{{ error }}</p>
        <NuxtLink
          to="/events"
          class="inline-block px-6 py-2 bg-red-500/30 text-red-200 rounded-lg hover:bg-red-500/40 transition"
        >
          К календарю
        </NuxtLink>
      </div>

      <!-- Контент события -->
      <article v-else-if="event" class="max-w-4xl mx-auto">
        <header class="relative rounded-2xl overflow-hidden mb-8 h-96">
          <img
            v-if="event.image_url"
            :src="event.image_url"
            :alt="event.title"
            class="absolute inset-0 w-full h-full object-cover"
          />
          <div
            class="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-black/30"
          ></div>

          <div class="relative h-full flex flex-col justify-end p-8">
            <h1 class="text-3xl md:text-4xl font-bold text-white mb-2">
              {{ event.title }}
            </h1>
            <p class="text-white/80">
              {{ formatDate(event.start_time) }} в
              {{ formatTime(event.start_time) }}
            </p>
            <p v-if="event.location" class="text-white/70 mt-1">
              📍 {{ event.location }}
            </p>
          </div>
        </header>
        <!-- Сообщение об отмене -->
        <div
          v-if="event.status === 'cancelled'"
          class="bg-red-500/20 border border-red-500/50 text-red-200 p-4 rounded-xl mb-6 text-center font-medium"
        >
          ❌ Это событие было отменено.
        </div>
        <div
          v-if="event.is_past"
          class="bg-yellow-500/20 border border-yellow-500/50 text-yellow-200 p-4 rounded-xl mb-6 text-center font-medium"
        >
          Это событие уже прошло.
        </div>

        <!-- Описание -->
        <section
          v-if="event.description"
          class="bg-white/5 border border-white/10 rounded-2xl p-6 mb-6"
        >
          <p class="text-white/80 whitespace-pre-line">
            {{ event.description }}
          </p>
        </section>

        <!-- Полный текст (теперь как обычный текст) -->
        <section
          v-if="plainContent"
          class="bg-white/5 border border-white/10 rounded-2xl p-6 mb-6"
        >
          <div class="text-white/80 whitespace-pre-line">
            {{ plainContent }}
          </div>
        </section>

        <!-- Кнопка «Я буду» -->
        <EventsAttendButton
          v-if="!event.is_past && event.status !== 'cancelled'"
          :event-id="event.id"
          :initial-attending="event.is_attending"
          :initial-count="event.attendees_count"
        />
      </article>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import type { Event } from "~/types/event";

const route = useRoute();
const client = useSanctumClient();
const event = ref<Event | null>(null);
const pending = ref(true);
const error = ref<string | null>(null);

const slug = route.params.slug as string;

try {
  const res = await client<{ data: Event }>(`/api/events/${slug}`);
  event.value = res.data;
} catch (err: any) {
  if (err?.status === 403) {
    // 👇 Обрабатываем 403: событие закрыто
    error.value = err.data?.message || "У вас нет доступа к этому событию.";
  } else if (err?.status === 404) {
    throw createError({ statusCode: 404, statusMessage: "Событие не найдено" });
  } else {
    error.value = "Не удалось загрузить событие.";
  }
} finally {
  pending.value = false;
}

// 👇 Извлекаем чистый текст из HTML, сохраняя переносы строк
const plainContent = computed(() => {
  if (!event.value?.content) return "";

  // 👇 Если мы на сервере, DOMParser недоступен, возвращаем пустую строку
  if (import.meta.server) return "";

  // Создаем виртуальный DOM и парсим HTML (только в браузере)
  const doc = new DOMParser().parseFromString(event.value.content, "text/html");

  const elements = doc.body.querySelectorAll("p, div, li, br");
  elements.forEach((el) => {
    if (el.tagName === "BR") {
      el.replaceWith("\n");
    } else {
      el.append("\n");
    }
  });

  return doc.body.textContent?.trim() || "";
});

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });

useServerSeoMeta({
  title: () => event.value?.title ?? "Событие",
  description: () => event.value?.description?.slice(0, 160) ?? "",
  ogImage: () => event.value?.image_url ?? undefined,
});
</script>
