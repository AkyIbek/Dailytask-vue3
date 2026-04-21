<template>
  <div class="calendar-page">
      <Sidebar />

    <div class="calendar-page__content">
      <h2 class="calendar-page__title">Календарь задач</h2>

      <!-- Навигация по месяцу -->
      <div class="calendar-page__nav">
        <button class="calendar-page__nav-btn" @click="prevMonth">‹</button>
        <div class="calendar-page__nav-title">{{ monthName }} {{ currentYear }}</div>
        <button class="calendar-page__nav-btn" @click="nextMonth">›</button>
      </div>

      <!-- Календарь -->
      <div class="calendar-page__calendar">
        <div class="calendar-page__weekdays">
          <div v-for="day in fullWeekdays" :key="day" class="calendar-page__weekday">{{ day }}</div>
        </div>

        <div class="calendar-page__days">
          <div
            v-for="day in calendarDays"
            :key="day.date || Math.random()"
            class="calendar-page__day"
            :class="{
              'calendar-page__day--today': isToday(day.date),
              'calendar-page__day--selected': selectedDate === day.date,
              'calendar-page__day--empty': !day.date,
              'calendar-page__day--weekend': isWeekend(day.date),
              'calendar-page__day--has-task': hasTask(day.date)
            }"
            @click="day.date && selectDay(day.date)"
          >
            <div v-if="day.date" class="calendar-page__day-inner">
              <div class="calendar-page__day-number">{{ day.day }}</div>
              <div class="calendar-page__day-label">{{ dayLabel(day.date) }}</div>
              <div v-if="hasTask(day.date)" class="calendar-page__task-indicator"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Задачи на выбранный день -->
      <div class="calendar-page__tasks">
        <h3 class="calendar-page__tasks-title">Задачи на {{ selectedDate }}</h3>
        <div v-if="tasksForSelectedDay.length === 0" class="calendar-page__tasks-empty">
          Нет задач
        </div>
        <ul v-else class="calendar-page__tasks-list">
          <li v-for="task in tasksForSelectedDay" :key="task.id" class="calendar-page__task">
            <h4 class="calendar-page__task-title">{{ task.title }}</h4>
            <p class="calendar-page__task-desc">{{ task.description }}</p>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import Sidebar from '@/components/Sidebar.vue'
import { useTasksStore } from '@/stores/tasks'

const tasksStore = useTasksStore()

const months = [
  'Январь','Февраль','Март','Апрель','Май','Июнь',
  'Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'
]
const fullWeekdays = ['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье']

const today = new Date()
const currentMonth = ref(today.getMonth())
const currentYear = ref(today.getFullYear())
const selectedDate = ref(today.toISOString().split('T')[0])

const formatDate = (date) => {
  const d = new Date(date)
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth()+1).padStart(2,'0')
  const dd = String(d.getDate()).padStart(2,'0')
  return `${yyyy}-${mm}-${dd}`
}

// Календарь с пустыми ячейками
const calendarDays = computed(() => {
  const year = currentYear.value
  const month = currentMonth.value
  const start = new Date(year, month, 1)
  const end = new Date(year, month + 1, 0)
  const days = []

  let emptyDays = (start.getDay() + 6) % 7
  for (let i=0;i<emptyDays;i++) days.push({ day:'', date:null })

  for (let d=1; d<=end.getDate(); d++) {
    const date = new Date(year, month, d)
    days.push({ day:d, date: formatDate(date) })
  }
  return days
})

const monthName = computed(() => months[currentMonth.value])
const selectDay = (date) => selectedDate.value = date
const isToday = (date) => date === formatDate(today)
const dayLabel = (date) => {
  const d = new Date(date)
  return `${d.getDate()} ${months[d.getMonth()].toLowerCase()}`
}
const tasksForSelectedDay = computed(() =>
  tasksStore.tasks.filter(task => task.due_date && formatDate(task.due_date) === selectedDate.value)
)

// Дополнительно: проверить есть ли задачи на день
const hasTask = (date) => tasksStore.tasks.some(task => task.due_date && formatDate(task.due_date) === date)

// Проверка выходных
const isWeekend = (date) => {
  if(!date) return false
  const d = new Date(date)
  const day = d.getDay()
  return day === 0 || day === 6 // воскресенье или суббота
}

// Переключение месяцев
const prevMonth = () => {
  if(currentMonth.value===0){ currentMonth.value=11; currentYear.value-- }
  else currentMonth.value--
}
const nextMonth = () => {
  if(currentMonth.value===11){ currentMonth.value=0; currentYear.value++ }
  else currentMonth.value++
}

// Загрузка задач
onMounted(()=>{
  if(!tasksStore.loaded) tasksStore.fetchTasks()
})
</script>

<style>
html,body{height:100%;margin:0;}
.calendar-page{
  display:flex;
  min-height:100vh;
  background:#f4f5f7;
}

.calendar-page__sidebar{
  width:260px;
  background:#1f1a33;
  color:white;
  display:flex;
  flex-direction:column;
  height:100%;
}

.calendar-page__content{
  flex:1;
  padding:40px;
  display:flex;
  flex-direction:column;
  gap:30px;
  min-height:100vh;
}

.calendar-page__title{font-size:28px;font-weight:600;}

.calendar-page__nav{
  display:flex;
  justify-content:center;
  align-items:center;
  gap:20px;
  margin-bottom:15px;
}
.calendar-page__nav-btn{
  font-size:24px;
  background:none;
  border:none;
  cursor:pointer;
  padding:5px 10px;
  transition:.2s;
}
.calendar-page__nav-btn:hover{
  background:#e0e0e0;
  border-radius:5px;
}
.calendar-page__nav-title{
  font-size:20px;
  font-weight:600;
}

.calendar-page__calendar{
  display:flex;
  flex-direction:column;
  gap:10px;
}
.calendar-page__weekdays{
  display:grid;
  grid-template-columns:repeat(7,1fr);
  font-weight:600;
  text-align:center;
  margin-bottom:5px;
}
.calendar-page__days{
  display:grid;
  grid-template-columns:repeat(7,1fr);
  gap:5px;
}

.calendar-page__day{
  padding:15px 5px;
  background:#fff;
  border-radius:10px;
  text-align:center;
  cursor:pointer;
  transition:.2s all;
  display:flex;
  flex-direction:column;
  align-items:center;
  position:relative;
}
.calendar-page__day-inner{
  display:flex;
  flex-direction:column;
  align-items:center;
  width:100%;
}
.calendar-page__day:hover{background:#e0e0e0;}
.calendar-page__day--today{border:2px solid #1f1a33;}
.calendar-page__day--selected{background:#1f1a33;color:#fff;}
.calendar-page__day--empty{background:transparent;cursor:default;}
.calendar-page__day--weekend{color:#d33;}
.calendar-page__day--has-task{box-shadow:inset 0 -4px 0 #1f1a33;border-radius:10px;}

.calendar-page__day-number{font-weight:600;margin-bottom:2px;}
.calendar-page__day-label{font-size:12px;color:#777;}
.calendar-page__task-indicator{
  width:6px;
  height:6px;
  border-radius:50%;
  background:#1f1a33;
  margin-top:4px;
}

.calendar-page__tasks{margin-top:20px;}
.calendar-page__tasks-title{font-size:22px;margin-bottom:10px;}
.calendar-page__tasks-empty{font-style:italic;color:#777;}
.calendar-page__tasks-list{list-style:none;padding:0;}
.calendar-page__task{
  background:#fff;
  padding:12px 15px;
  border-radius:10px;
  margin-bottom:8px;
  box-shadow:0 1px 3px rgba(0,0,0,0.1);
}
.calendar-page__task-title{font-weight:600;margin-bottom:4px;}
.calendar-page__task-desc{font-size:14px;color:#555;}
</style>