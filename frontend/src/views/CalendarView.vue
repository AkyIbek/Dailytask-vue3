<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import API from '@/services/api'

const router = useRouter()
const loading = ref(false)
const tasks = ref([])
const now = new Date()
const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
const selectedMonth = ref(currentMonth)
const selectedDate = ref(`${currentMonth}-${String(now.getDate()).padStart(2, '0')}`)

const normalizeTaskDate = (value) => String(value || '').slice(0, 10)

const monthLabel = computed(() => {
  const [year, month] = selectedMonth.value.split('-').map(Number)
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric'
  }).format(new Date(year, month - 1, 1))
})

const monthDays = computed(() => {
  const [year, month] = selectedMonth.value.split('-').map(Number)
  const daysInMonth = new Date(year, month, 0).getDate()

  return Array.from({ length: daysInMonth }, (_, index) => {
    const day = String(index + 1).padStart(2, '0')
    const isoDate = `${selectedMonth.value}-${day}`
    const dayTasks = tasks.value.filter((task) => normalizeTaskDate(task.planned_date) === isoDate)

    return {
      isoDate,
      dayNumber: index + 1,
      tasks: dayTasks,
      doneCount: dayTasks.filter((task) => task.status === 'Done').length,
    }
  })
})

const monthStats = computed(() => {
  const monthTasks = tasks.value.filter((task) => normalizeTaskDate(task.planned_date).startsWith(selectedMonth.value))
  return {
    total: monthTasks.length,
    done: monthTasks.filter((task) => task.status === 'Done').length,
    activeDays: new Set(monthTasks.map((task) => normalizeTaskDate(task.planned_date))).size,
  }
})

const selectedDayTasks = computed(() => {
  return tasks.value
    .filter((task) => normalizeTaskDate(task.planned_date) === selectedDate.value)
    .slice()
    .sort((a, b) => a.start_time.localeCompare(b.start_time))
})

const selectedDaySummary = computed(() => {
  const total = selectedDayTasks.value.length
  const done = selectedDayTasks.value.filter((task) => task.status === 'Done').length

  return { total, done }
})

const loadTasks = async () => {
  loading.value = true

  try {
    const { data } = await API.get('/todos')
    tasks.value = data.map((task) => ({
      ...task,
      planned_date: normalizeTaskDate(task.planned_date),
    }))
  } finally {
    loading.value = false
  }
}

const shiftMonth = (delta) => {
  const [year, month] = selectedMonth.value.split('-').map(Number)
  const nextDate = new Date(year, month - 1 + delta, 1)
  selectedMonth.value = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}`
}

const selectDate = (isoDate) => {
  selectedDate.value = isoDate
}

const openDayInPlanner = () => {
  router.push(`/dashboard?date=${selectedDate.value}`)
}

watch(selectedMonth, (value) => {
  if (!selectedDate.value.startsWith(value)) {
    selectedDate.value = `${value}-01`
  }
})

onMounted(loadTasks)
</script>

<template>
  <div class="calendar-page">
    <section class="calendar-hero">
      <div>
        <span class="calendar-hero__badge">Calendar</span>
        <h1>Tasks across the month</h1>
        <p>See daily workload across the whole month, not just one selected day.</p>
      </div>

      <div class="calendar-toolbar">
        <button class="button button--soft" @click="shiftMonth(-1)">Previous</button>
        <div class="calendar-toolbar__month-chip">
          <span>Month</span>
          <strong>{{ monthLabel }}</strong>
        </div>
        <button class="button button--soft-orange" @click="shiftMonth(1)">Next</button>
      </div>
    </section>

    <section class="calendar-stats">
      <article class="calendar-stat">
        <span>Tasks this month</span>
        <strong>{{ monthStats.total }}</strong>
      </article>
      <article class="calendar-stat">
        <span>Completed</span>
        <strong>{{ monthStats.done }}</strong>
      </article>
      <article class="calendar-stat">
        <span>Active days</span>
        <strong>{{ monthStats.activeDays }}</strong>
      </article>
    </section>

    <section class="calendar-panel">
      <div class="calendar-panel__head">
        <div>
          <p class="calendar-panel__eyebrow">Month view</p>
          <h2>{{ monthLabel }}</h2>
        </div>
        <small v-if="loading">Loading...</small>
      </div>

      <div class="calendar-grid">
        <article
          v-for="day in monthDays"
          :key="day.isoDate"
          class="calendar-day"
          :class="{
            'calendar-day--busy': day.tasks.length > 0,
            'calendar-day--selected': selectedDate === day.isoDate
          }"
          @click="selectDate(day.isoDate)"
        >
          <div class="calendar-day__head">
            <strong>{{ day.dayNumber }}</strong>
            <span v-if="day.tasks.length">{{ day.doneCount }}/{{ day.tasks.length }}</span>
          </div>

          <div v-if="day.tasks.length === 0" class="calendar-day__empty">
            Free
          </div>

          <ul v-else class="calendar-day__tasks">
            <li v-for="task in day.tasks.slice(0, 4)" :key="task.id" class="calendar-task">
              <span class="calendar-task__time">{{ task.start_time.slice(0, 5) }}</span>
              <span class="calendar-task__title">{{ task.title }}</span>
            </li>
            <li v-if="day.tasks.length > 4" class="calendar-task calendar-task--more">
              +{{ day.tasks.length - 4 }} more
            </li>
          </ul>
        </article>
      </div>
    </section>

    <section class="calendar-panel">
      <div class="calendar-panel__head">
        <div>
          <p class="calendar-panel__eyebrow">Day view</p>
          <h2>{{ selectedDate }}</h2>
        </div>
        <button class="button button--soft-orange" @click="openDayInPlanner">
          Open in planner
        </button>
      </div>

      <div class="calendar-day-summary">
        <div class="calendar-day-summary__stat">
          <span>Tasks on this day</span>
          <strong>{{ selectedDaySummary.total }}</strong>
        </div>
        <div class="calendar-day-summary__stat">
          <span>Completed</span>
          <strong>{{ selectedDaySummary.done }}</strong>
        </div>
      </div>

      <div v-if="selectedDayTasks.length === 0" class="calendar-day-detail-empty">
        No tasks are planned for the selected date yet.
      </div>

      <ul v-else class="calendar-day-detail">
        <li v-for="task in selectedDayTasks" :key="task.id" class="calendar-day-detail__item">
          <div class="calendar-day-detail__time">
            <strong>{{ task.start_time.slice(0, 5) }}</strong>
            <span>{{ task.end_time.slice(0, 5) }}</span>
          </div>
          <div class="calendar-day-detail__body">
            <span class="calendar-day-detail__status">{{ task.status }}</span>
            <strong>{{ task.title }}</strong>
            <small v-if="task.description">{{ task.description }}</small>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.calendar-page {
  min-height: 100vh;
  padding: 96px 20px 32px;
}

.calendar-hero,
.calendar-panel,
.calendar-stat {
  max-width: 1180px;
  margin-left: auto;
  margin-right: auto;
  border: 1px solid var(--line);
  border-radius: 28px;
  background: var(--surface);
  box-shadow: var(--shadow-md);
}

.calendar-hero {
  padding: 28px;
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 18px;
  background:
    radial-gradient(circle at top right, var(--hero-glow), transparent 28%),
    var(--surface);
}

.calendar-hero__badge,
.calendar-panel__eyebrow {
  display: inline-flex;
  color: var(--accent-strong);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.calendar-hero__badge {
  padding: 8px 14px;
  border-radius: 999px;
  background: var(--accent-soft);
}

.calendar-hero h1 {
  margin-top: 14px;
  font-size: clamp(2rem, 4vw, 3.4rem);
  line-height: 0.96;
}

.calendar-hero p {
  margin-top: 12px;
  max-width: 54ch;
  color: var(--muted);
}

.calendar-toolbar {
  display: flex;
  align-items: end;
  gap: 12px;
}

.calendar-toolbar__month-chip {
  min-width: 240px;
  padding: 12px 16px;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: var(--surface-muted);
}

.calendar-toolbar__month-chip span {
  display: block;
  color: var(--muted);
  font-size: 13px;
}

.calendar-toolbar__month-chip strong {
  display: block;
  margin-top: 6px;
  font-size: 18px;
}

.calendar-stats {
  max-width: 1180px;
  margin: 18px auto;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.calendar-stat {
  padding: 22px;
}

.calendar-stat span {
  display: block;
  color: var(--muted);
  font-size: 14px;
}

.calendar-stat strong {
  display: block;
  margin-top: 10px;
  font-size: 34px;
  line-height: 1;
}

.calendar-panel {
  padding: 24px;
}

.calendar-panel__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.calendar-panel__head h2 {
  margin-top: 8px;
  font-size: 28px;
}

.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 12px;
}

.calendar-day {
  height: 160px;
  border: 1px solid var(--line);
  border-radius: 22px;
  background: var(--surface);
  padding: 14px;
  cursor: pointer;
  transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
  overflow: hidden;
}

.calendar-day--busy {
  background:
    var(--panel-soft),
    var(--surface);
  border-color: var(--accent-border);
}

.calendar-day--selected {
  border-color: var(--accent);
  box-shadow: 0 14px 22px var(--brand-ring);
  transform: translateY(-1px);
}

.calendar-day__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.calendar-day__head strong {
  font-size: 22px;
}

.calendar-day__head span,
.calendar-day__empty {
  color: var(--muted);
  font-size: 12px;
}

.calendar-day__empty {
  margin-top: 18px;
}

.calendar-day__tasks {
  list-style: none;
  margin: 14px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 92px;
  overflow: hidden;
}

.calendar-task {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px;
  border-radius: 16px;
  background: var(--surface-overlay);
}

.calendar-task__time {
  color: var(--accent-strong);
  font-size: 12px;
  font-weight: 700;
}

.calendar-task__title {
  font-size: 13px;
}

.calendar-task--more {
  color: var(--muted);
}

.calendar-day-summary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 18px;
}

.calendar-day-summary__stat {
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: var(--surface-muted);
}

.calendar-day-summary__stat span {
  display: block;
  color: var(--muted);
  font-size: 13px;
}

.calendar-day-summary__stat strong {
  display: block;
  margin-top: 8px;
  font-size: 24px;
}

.calendar-day-detail,
.calendar-day-detail-empty {
  margin: 0;
  padding: 0;
}

.calendar-day-detail {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.calendar-day-detail__item {
  display: grid;
  grid-template-columns: 110px 1fr;
  gap: 14px;
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: 20px;
  background: var(--surface);
}

.calendar-day-detail__time strong {
  display: block;
  font-size: 24px;
}

.calendar-day-detail__time span {
  color: var(--muted);
  font-size: 13px;
}

.calendar-day-detail__body {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.calendar-day-detail__status {
  display: inline-flex;
  width: fit-content;
  padding: 6px 10px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 12px;
  font-weight: 700;
}

.calendar-day-detail__body small,
.calendar-day-detail-empty {
  color: var(--muted);
}

.button {
  border: 0;
  border-radius: 16px;
  padding: 12px 14px;
  font: inherit;
  cursor: pointer;
}

.button--soft {
  background: var(--surface-muted);
  color: var(--text);
}

.button--soft-orange {
  background: var(--accent-soft);
  color: var(--accent-strong);
}

@media (max-width: 1100px) {
  .calendar-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@media (max-width: 860px) {
  .calendar-page {
    padding: 92px 12px 24px;
  }

  .calendar-hero,
  .calendar-stats {
    grid-template-columns: 1fr;
  }

  .calendar-toolbar,
  .calendar-grid {
    grid-template-columns: 1fr;
    flex-direction: column;
    align-items: stretch;
  }

  .calendar-day-summary,
  .calendar-day-detail__item {
    grid-template-columns: 1fr;
  }
}
</style>
