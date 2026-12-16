<template>
  <div class="swiper-wrapper">
    <div class="swiper-wrapper__inner">
      <ClientOnly>
        <swiper-container
          ref="swiperCreativeRef"
          class="swiper-creative"
          :loop="true"
          :init="false"
        >
          <swiper-slide
            v-for="event in events"
            :key="event.id"
            class="relative overflow-hidden rounded-xl group"
          >
            <NuxtLink :to="`/events/${event.slug}`" class="block w-full h-full">
              <img
                v-if="event.image_url"
                :src="event.image_url"
                :alt="event.title"
                class="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                loading="lazy"
              />

              <div class="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent"></div>

              <div class="absolute bottom-0 left-0 right-0 p-6 text-white">
                <div class="flex items-center gap-2 text-white/80 text-sm mb-2">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                  <span>{{ formatEventDate(event) }}</span>
                </div>

                <h3 class="text-2xl font-bold">{{ event.title }}</h3>

                <p v-if="event.description" class="text-white/80 mt-2 line-clamp-2">
                  {{ stripHtml(event.description) }}
                </p>
              </div>
            </NuxtLink>
          </swiper-slide>
        </swiper-container>
      </ClientOnly>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Event } from '~/types/event'
import { ref, computed, onMounted } from 'vue'

const client = useSanctumClient()

const { data: eventsData } = await useAsyncData(
  'upcoming-events',
  () => client<{ data: Event[] }>('/api/events/upcoming?limit=10'),
)

const events = computed<Event[]>(() => eventsData.value?.data ?? [])

const swiperCreativeRef = ref(null)

const swiper = useSwiper(swiperCreativeRef, {
  effect: 'creative',
  autoplay: {
    delay: 6000,
    disableOnInteraction: true,
  },
  creativeEffect: {
    prev: {
      translate: ['-125%', 0, -800],
      rotate: [0, 0, -90],
    },
    next: {
      translate: ['125%', 0, -800],
      rotate: [0, 0, 90],
    },
  },
})

onMounted(() => {
  // Веб-компонент инициализируется вручную, т.к. init="false"
  swiper.instance.value?.init?.()
})

const formatEventDate = (event: Event) => {
  if (!event.start_time) return 'Дата уточняется'

  const date = new Date(event.start_time)

  const dateStr = date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  const timeStr = date.toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  })

  return `${dateStr} • ${timeStr}`
}

const stripHtml = (html: string): string => {
  if (!html) return ''
  return html.replace(/<[^>]*>/g, '')
}
</script>

<style scoped>
.swiper-wrapper {
  display: flex;
  flex-direction: column;
  max-width: 1278px;
  margin: 0 auto;
  width: 100%;
}

.swiper-wrapper__inner {
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.05);
  padding: 1rem;
  border-radius: 12px;
  backdrop-filter: blur(10px);
  width: 100%;
}

swiper-slide {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 40vh;
  min-height: 300px;
  border-radius: 12px;
  overflow: hidden;
  background: linear-gradient(135deg, #1a1a2e, #16213e);
}

@media (max-width: 1278px) {
  .swiper-wrapper {
    max-width: 100%;
    padding: 0 16px;
  }
}

.line-clamp-2 {
  display: -webkit-box;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>