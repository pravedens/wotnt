<template>
  <div class="bg-white/5 rounded-2xl p-6 border border-white/10">
    <!-- Управление месяцем -->
    <div class="flex items-center justify-between mb-4">
      <button class="text-white/70 hover:text-white" @click="changeMonth(-1)">
        ‹
      </button>
      <h2 class="text-white text-lg font-semibold">{{ monthLabel }}</h2>
      <button class="text-white/70 hover:text-white" @click="changeMonth(1)">
        ›
      </button>
    </div>

    <!-- Дни недели -->
    <div class="grid grid-cols-7 text-white/50 text-sm text-center mb-2">
      <span v-for="d in weekDays" :key="d">{{ d }}</span>
    </div>

    <!-- Сетка -->
    <div class="grid grid-cols-7 gap-1">
      <div
        v-for="(day, idx) in days"
        :key="idx"
        class="aspect-square rounded-lg p-1 flex flex-col items-start text-sm relative cursor-pointer"
        :class="[
          day.isCurrentMonth ? 'text-white' : 'text-white/20',
          day.isToday ? 'ring-1 ring-blue-400' : '',
          day.events.length ? 'hover:bg-white/10' : 'bg-white/5',
          day.events.length && day.events.every((e) => e.is_past)
            ? 'past-day'
            : '', 
        ]"
        :style="
          day.events.length
            ? { backgroundColor: (day.events[0]?.color ?? '#3b82f6') + '30' }
            : {}
        "
        @click="openDay(day)"
      >
        <span class="font-medium">{{ day.date.getDate() }}</span>

        <!-- Точки-индикаторы событий -->
        <div class="flex gap-0.5 mt-auto flex-wrap">
          <span
            v-for="e in day.events.slice(0, 3)"
            :key="e.id"
            class="w-1.5 h-1.5 rounded-full"
            :style="{ backgroundColor: e.color || '#3b82f6' }"
          />
          <span v-if="day.events.length > 3" class="text-xs text-white/50">
            +{{ day.events.length - 3 }}
          </span>
        </div>
      </div>
    </div>

    <!-- Модалка со списком событий дня -->
    <Teleport to="body">
      <div
        v-if="selectedDay && selectedDay.events.length"
        class="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
        @click.self="selectedDay = null"
      >
        <div
          class="bg-slate-900 border border-white/10 rounded-2xl max-w-lg w-full p-6 max-h-[80vh] overflow-auto"
        >
          <div class="flex justify-between items-center mb-4">
            <h3 class="text-white text-lg font-semibold">
              {{ formatDay(selectedDay.date) }}
            </h3>
            <button
              class="text-white/60 hover:text-white"
              @click="selectedDay = null"
            >
              ✕
            </button>
          </div>

          <div class="space-y-3">
            <EventsEventCard
              v-for="e in selectedDay.events"
              :key="e.id"
              :event="e"
              :class="{ 'line-through opacity-50': e.status === 'cancelled' }"
            />
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from "vue";
import type { Event } from "~/types/event";

const client = useSanctumClient();

const today = new Date();
const currentYear = ref(today.getFullYear());
const currentMonth = ref(today.getMonth());

const weekDays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

function getLocalIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Диапазон для запроса
const fetchRange = computed(() => {
  const start = new Date(currentYear.value, currentMonth.value - 1, 1);
  const end = new Date(currentYear.value, currentMonth.value + 2, 0);
  return { start: getLocalIso(start), end: getLocalIso(end) };
});

// Состояние для событий
const events = ref<Event[]>([]);
const loading = ref(false);

// Функция загрузки событий
const fetchEvents = async () => {
  loading.value = true;
  try {
    const res = await client<{ data: Event[] }>(
      `/api/events?start=${fetchRange.value.start}&end=${fetchRange.value.end}`,
    );
    events.value = res.data;
    console.log("Загружены события:", events.value);
  } catch (err) {
    console.error("Ошибка загрузки событий:", err);
    events.value = [];
  } finally {
    loading.value = false;
  }
};

// Загружаем при монтировании и при смене месяца
onMounted(() => {
  fetchEvents();
});

watch(fetchRange, () => {
  fetchEvents();
});

// Построение сетки
const days = computed(() => {
  const year = currentYear.value;
  const month = currentMonth.value;
  const first = new Date(year, month, 1);
  const firstWeekDay = (first.getDay() + 6) % 7; // Пн = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevDays = firstWeekDay;
  const prevMonthDays = new Date(year, month, 0).getDate();

  const result: {
    date: Date;
    isCurrentMonth: boolean;
    isToday: boolean;
    events: Event[];
  }[] = [];

  // Предыдущий месяц
  for (let i = prevDays - 1; i >= 0; i--) {
    result.push(buildDay(new Date(year, month - 1, prevMonthDays - i), false));
  }

  // Текущий месяц
  for (let d = 1; d <= daysInMonth; d++) {
    result.push(buildDay(new Date(year, month, d), true));
  }

  // Следующий месяц
  while (result.length % 7 !== 0) {
    const nextDate = new Date(
      year,
      month + 1,
      result.length - (prevDays + daysInMonth) + 1,
    );
    result.push(buildDay(nextDate, false));
  }

  return result;

  function buildDay(date: Date, isCurrentMonth: boolean) {
    const iso = getLocalIso(date);
    const dayEvents = events.value.filter((e) => {
      const eDate = e.start_time.slice(0, 10);
      return eDate === iso;
    });
    return {
      date,
      isCurrentMonth,
      isToday: iso === getLocalIso(new Date()),
      events: dayEvents,
    };
  }
});

const monthLabel = computed(() => {
  const date = new Date(currentYear.value, currentMonth.value, 1);
  return date.toLocaleDateString("ru-RU", { month: "long", year: "numeric" });
});

const selectedDay = ref<{ date: Date; events: Event[] } | null>(null);

const changeMonth = (delta: number) => {
  const d = new Date(currentYear.value, currentMonth.value + delta, 1);
  currentYear.value = d.getFullYear();
  currentMonth.value = d.getMonth();
};

const openDay = (day: { date: Date; events: Event[] }) => {
  if (day.events.length) {
    selectedDay.value = day;
  }
};

const formatDay = (d: Date) =>
  d.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
</script>

<style scoped>
/* Диагональная линия для прошедших событий */
.past-day {
  position: relative;
  overflow: hidden; /* Чтобы линия не выходила за края */
}

.past-day::after {
  content: "";
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  /* Рисуем диагональную линию */
  background: linear-gradient(
    to top right,
    transparent calc(50% - 1px),
    rgba(255, 255, 255, 0.4) 50%,
    transparent calc(50% + 1px)
  );
  pointer-events: none; /* Чтобы клик проходил сквозь линию */
}
</style>
