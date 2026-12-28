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
        v-if="video.platform === 'rutube' && rutubeEmbedUrl"
        width="100%"
        height="100%"
        :src="rutubeEmbedUrl"
        frameborder="0"
        allow="clipboard-write; autoplay"
        allowfullscreen
        loading="lazy"
        referrerpolicy="origin"
      ></iframe>

      <iframe
        v-else-if="video.platform === 'vk' && vkEmbedUrl"
        width="100%"
        height="100%"
        :src="vkEmbedUrl"
        frameborder="0"
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        allowfullscreen
        loading="lazy"
      ></iframe>

      <div v-else class="flex items-center justify-center h-full text-white/60">
        Не удалось определить ID видео
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

interface VideoData {
  platform: 'rutube' | 'vk'
  url: string | null
  can_view?: boolean
  message?: string | null
}

const props = defineProps<{ video: VideoData | null }>()

const rutubeEmbedUrl = computed(() => {
  if (!props.video || props.video.platform !== 'rutube') return ''
  const url = props.video.url
  if (!url) return ''

  if (url.includes('/play/embed/')) return url

  const privateMatch = url.match(/\/video\/private\/([^/?#]+)/)
  if (privateMatch) {
    try {
      const u = new URL(url)
      const key = u.searchParams.get('p')
      if (key) return `https://rutube.ru/play/embed/${privateMatch[1]}/?p=${key}`
    } catch {}
  }

  const publicMatch = url.match(/\/video\/([^/?#]+)/)
  if (publicMatch) return `https://rutube.ru/play/embed/${publicMatch[1]}`

  if (/^[a-f0-9]{32}$/i.test(url)) return `https://rutube.ru/play/embed/${url}`

  return ''
})

const vkEmbedUrl = computed(() => {
  if (!props.video || props.video.platform !== 'vk') return ''
  const url = props.video.url
  if (!url) return ''

  if (url.includes('video_ext.php') || url.includes('/app/embed/')) return url

  const liveMatch = url.match(/live-(-?\d+)_(\d+)/)
  if (liveMatch) {
    const [, ownerId, recordId] = liveMatch
    return `https://live.vkvideo.ru/app/embed/${ownerId}/${recordId}`
  }

  const videoMatch = url.match(/video(-?\d+)_(\d+)/)
  if (!videoMatch) return ''
  const [, oid, id] = videoMatch
  return `https://vk.com/video_ext.php?oid=${oid}&id=${id}&hd=2`
})
</script>