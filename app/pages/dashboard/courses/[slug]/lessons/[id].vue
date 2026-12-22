<template>
  <div class="min-h-screen bg-gradient-to-br from-blue-900 to-purple-900 py-12">
    <div class="container mx-auto px-4 max-w-4xl">
      <div v-if="pending" class="text-center py-12 text-white/60">Загрузка урока...</div>

      <div v-else-if="error" class="bg-red-500/20 border border-red-500/50 rounded-2xl p-8 text-center">
        <p class="text-red-200 text-lg mb-4">{{ error }}</p>
        <NuxtLink :to="`/dashboard/courses/${slug}`" class="inline-block px-6 py-2 bg-red-500/30 text-red-200 rounded-lg">
          Назад к курсу
        </NuxtLink>
      </div>

      <article v-else-if="lesson">
        <h1 class="text-3xl font-bold text-white mb-2">{{ lesson.title }}</h1>
        <p v-if="lesson.teachers?.length" class="text-white/60 mb-6">
          Преподаватель: {{ lesson.teachers.map(t => t.name).join(', ') }}
        </p>

        <!-- 1. Призыв -->
        <section v-if="lesson.hook" class="bg-white/5 border border-white/10 rounded-2xl p-6 mb-6">
          <h2 class="text-lg font-semibold text-white mb-2">Призыв</h2>
          <p class="text-white/80 whitespace-pre-line">{{ lesson.hook }}</p>
        </section>

        <!-- 2. Писания -->
        <section v-if="lesson.scriptures?.length" class="bg-white/5 border border-white/10 rounded-2xl p-6 mb-6">
          <h2 class="text-lg font-semibold text-white mb-3">Писания</h2>
          <div class="space-y-3">
            <div v-for="s in lesson.scriptures" :key="s.id" class="border-l-4 border-blue-400 pl-4">
              <p class="text-white/80 whitespace-pre-line">{{ s.text }}</p>
              <p class="text-blue-300 text-sm mt-1">— {{ s.reference }}</p>
            </div>
          </div>
        </section>

        <!-- 3. Контент -->
        <section v-if="lesson.content" class="bg-white/5 border border-white/10 rounded-2xl p-6 mb-6">
          <h2 class="text-lg font-semibold text-white mb-3">Основной контент</h2>
          <div class="text-white/80 whitespace-pre-line">{{ stripHtml(lesson.content) }}</div>
        </section>

        <!-- 4. Видео -->
        <section v-if="lesson.video" class="bg-white/5 border border-white/10 rounded-2xl p-6 mb-6">
          <h2 class="text-lg font-semibold text-white mb-3">Видео</h2>
          <div class="aspect-video rounded-lg overflow-hidden">
            <iframe v-if="lesson.video.platform === 'rutube'" :src="rutubeUrl(lesson.video.url)" class="w-full h-full" frameborder="0" allowfullscreen></iframe>
            <iframe v-else-if="lesson.video.platform === 'vk'" :src="vkEmbedUrl(lesson.video.url)" class="w-full h-full" frameborder="0" allowfullscreen></iframe>
          </div>
        </section>

        <!-- 5. Практика -->
        <section v-if="lesson.practice" class="bg-white/5 border border-white/10 rounded-2xl p-6 mb-6">
          <h2 class="text-lg font-semibold text-white mb-2">Практика на неделю</h2>
          <p class="text-white/80 whitespace-pre-line">{{ lesson.practice }}</p>
        </section>

        <!-- 6. Тест -->
        <section v-if="lesson.has_test && lesson.test" class="bg-white/5 border border-white/10 rounded-2xl p-6 mb-6">
          <h2 class="text-lg font-semibold text-white mb-4">Тест</h2>
          <form @submit.prevent="submitTest">
            <div v-for="q in lesson.test.questions" :key="q.id" class="mb-4">
              <p class="text-white mb-2">{{ q.question }}</p>
              <div v-for="a in q.answers" :key="a.id" class="flex items-center gap-2 mb-1">
                <input
                  v-if="lesson.test.type === 'multiple'"
                  type="checkbox"
                  :value="a.id"
                  v-model="testAnswers[q.id]"
                  class="accent-blue-500"
                />
                <input
                  v-else
                  type="radio"
                  :value="a.id"
                  v-model="testAnswers[q.id]"
                  class="accent-blue-500"
                />
                <label class="text-white/80">{{ a.answer }}</label>
              </div>
            </div>
            <button
              type="submit"
              :disabled="isSubmittingTest"
              class="px-6 py-2 rounded-lg font-semibold text-white bg-gradient-to-r from-blue-500 to-purple-500 disabled:opacity-50"
            >
              {{ isSubmittingTest ? 'Проверка...' : 'Проверить тест' }}
            </button>
          </form>

          <p v-if="testResult" class="mt-4" :class="testResult.passed ? 'text-green-400' : 'text-red-400'">
            Результат: {{ testResult.score }}% — {{ testResult.passed ? 'Тест пройден' : 'Не пройден' }}
          </p>
        </section>

        <!-- 6. Эссе -->
        <section v-if="lesson.has_essay" class="bg-white/5 border border-white/10 rounded-2xl p-6 mb-6">
          <h2 class="text-lg font-semibold text-white mb-3">Эссе</h2>
          <textarea
            v-model="essayText"
            rows="6"
            class="w-full px-3 py-2 rounded bg-gray-50 text-gray-900"
            placeholder="Напишите эссе..."
          ></textarea>
          <button
            @click="submitEssay"
            :disabled="isSubmittingEssay || essayText.length < 10"
            class="mt-3 px-6 py-2 rounded-lg font-semibold text-white bg-gradient-to-r from-blue-500 to-purple-500 disabled:opacity-50"
          >
            {{ isSubmittingEssay ? 'Отправка...' : 'Отправить эссе' }}
          </button>
          <p v-if="essayStatus" class="mt-2 text-white/70">Статус: {{ essayStatus }}</p>
        </section>

        <div class="text-center mt-8">
          <NuxtLink :to="`/dashboard/courses/${slug}`" class="text-blue-300 hover:text-blue-200">
            ← Назад к курсу
          </NuxtLink>
        </div>
      </article>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { CourseLesson } from '~/types/course'

const route = useRoute()
const client = useSanctumClient()
const slug = route.params.slug as string
const lessonId = Number(route.params.id)

const lesson = ref<CourseLesson | null>(null)
const pending = ref(true)
const error = ref<string | null>(null)

const testAnswers = reactive<Record<number, number | number[]>>({})
const testResult = ref<{ score: number; passed: boolean } | null>(null)
const isSubmittingTest = ref(false)

const essayText = ref('')
const isSubmittingEssay = ref(false)
const essayStatus = ref<string | null>(null)

try {
  const res = await client<{ data: CourseLesson }>(`/api/lessons/${lessonId}`)
  lesson.value = res.data
} catch (e: any) {
  error.value = e?.data?.message ?? 'Не удалось загрузить урок.'
} finally {
  pending.value = false
}

const stripHtml = (html: string) => html.replace(/<[^>]*>/g, '')

const rutubeUrl = (idOrUrl: string) => {
  const id = idOrUrl.includes('/') ? idOrUrl.split('/').filter(Boolean).pop() : idOrUrl
  return `https://rutube.ru/play/embed/${id}`
}

const vkEmbedUrl = (url: string) => {
  const m = url.match(/video(-?\d+)_(\d+)/)
  if (!m) return url
  return `https://vk.com/video_ext.php?oid=${m[1]}&id=${m[2]}&hd=2`
}

const submitTest = async () => {
  if (!lesson.value) return
  isSubmittingTest.value = true
  try {
    const res = await client<{ score: number; passed: boolean }>(`/api/lessons/${lessonId}/test`, {
      method: 'POST',
      body: { answers: testAnswers },
    })
    testResult.value = res
  } catch (e: any) {
    error.value = e?.data?.message ?? 'Ошибка при проверке теста.'
  } finally {
    isSubmittingTest.value = false
  }
}

const submitEssay = async () => {
  if (!lesson.value) return
  isSubmittingEssay.value = true
  try {
    const res = await client<{ status: string }>(`/api/lessons/${lessonId}/essay`, {
      method: 'POST',
      body: { essay_text: essayText.value },
    })
    essayStatus.value = res.status
  } catch (e: any) {
    error.value = e?.data?.message ?? 'Ошибка при отправке эссе.'
  } finally {
    isSubmittingEssay.value = false
  }
}

definePageMeta({
  layout: 'default',
  middleware: ['sanctum:auth', 'verified'],
})

useHead({ title: lesson.value?.title ?? 'Урок' })
</script>