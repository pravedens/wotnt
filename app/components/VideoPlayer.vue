<template>
  <div v-if="video">
    <div
      v-if="video.can_view === false"
      class="bg-red-500/20 border border-red-500/50 rounded-2xl p-8 text-center"
    >
      <p class="text-red-200">{{ video.message }}</p>
    </div>

    <div v-else class="aspect-video rounded-lg overflow-hidden">
      <iframe
        v-if="rutubeEmbedUrl"
        width="100%"
        height="100%"
        :src="rutubeEmbedUrl"
        frameborder="0"
        allow="clipboard-write; autoplay"
        allowfullscreen
        loading="lazy"
        referrerpolicy="origin"
      ></iframe>
      <div v-else class="flex items-center justify-center h-full text-white/60">
        Не удалось определить ID видео
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";

interface VideoData {
  platform: 'rutube' | 'vk'
  url: string | null
  can_view?: boolean
  message?: string | null
}

const props = defineProps<{ video: VideoData | null }>()

const rutubeEmbedUrl = computed(() => {
  if (!props.video || props.video.platform !== "rutube") return "";
  const url = props.video.url;
  if (!url) return "";

  // Уже embed-URL
  if (url.includes("/play/embed/")) return url;

  // Приватная ссылка: /video/private/{id}/?p={key}
  const privateMatch = url.match(/\/video\/private\/([^/?#]+)/);
  if (privateMatch) {
    try {
      const u = new URL(url);
      const key = u.searchParams.get("p");
      if (key) {
        return `https://rutube.ru/play/embed/${privateMatch[1]}/?p=${key}`;
      }
    } catch {}
  }

  // Публичная ссылка: /video/{id}
  const publicMatch = url.match(/\/video\/([^/?#]+)/);
  if (publicMatch) {
    return `https://rutube.ru/play/embed/${publicMatch[1]}`;
  }

  // Просто ID
  if (/^[a-f0-9]{32}$/i.test(url)) {
    return `https://rutube.ru/play/embed/${url}`;
  }

  return "";
});
</script>
