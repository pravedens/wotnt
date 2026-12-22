<template>
  <div class="min-h-screen bg-gradient-to-br from-blue-900 to-purple-900 py-12">
    <div class="container mx-auto px-4 max-w-4xl">
      <h1 class="text-3xl font-bold text-white mb-8">Мои сертификаты</h1>

      <div v-if="pending" class="text-center py-12 text-white/60">Загрузка...</div>
      <div v-else-if="!certificates.length" class="text-center text-white/60">У вас пока нет сертификатов.</div>

      <div v-else class="space-y-4">
        <div
          v-for="cert in certificates"
          :key="cert.id"
          class="bg-white/5 border border-white/10 rounded-2xl p-6 flex items-center justify-between"
        >
          <div>
            <h3 class="text-white font-semibold text-lg">{{ cert.course?.title ?? 'Курс' }}</h3>
            <p class="text-white/60 text-sm">Выдан: {{ formatDate(cert.issued_at) }}</p>
            <p class="text-white/40 text-xs mt-1">UUID: {{ cert.certificate_uuid }}</p>
          </div>
          <a
            v-if="cert.pdf_url"
            :href="cert.pdf_url"
            target="_blank"
            class="px-5 py-2 rounded-lg font-semibold text-white bg-gradient-to-r from-blue-500 to-purple-500"
          >
            Скачать PDF
          </a>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const client = useSanctumClient()

const { data, pending } = await useAsyncData(
  'my-certificates',
  () => client<{ data: any[] }>('/api/my/certificates'),
)

const certificates = computed<any[]>(() => data.value?.data ?? [])

const formatDate = (iso: string) => new Date(iso).toLocaleDateString('ru-RU')

definePageMeta({
  layout: 'default',
  middleware: ['sanctum:auth', 'verified'],
})

useHead({ title: 'Мои сертификаты' })
</script>