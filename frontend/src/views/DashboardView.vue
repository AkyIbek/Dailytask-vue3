<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Draggable from 'vuedraggable'
import API from '@/services/api'
import { useTasksStore } from '@/stores/tasks'

const route = useRoute()
const tasksStore = useTasksStore()

const formatToday = () => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const parseTimeToMinutes = (value) => {
  if (!value) return 0
  const [hours = '0', minutes = '0'] = value.split(':')
  return Number(hours) * 60 + Number(minutes)
}

const addDays = (dateString, delta) => {
  const date = new Date(`${dateString}T00:00:00`)
  date.setDate(date.getDate() + delta)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const minutesToTime = (minutes) => {
  const safeMinutes = Math.max(0, Math.min(minutes, 23 * 60 + 59))
  const hours = String(Math.floor(safeMinutes / 60)).padStart(2, '0')
  const mins = String(safeMinutes % 60).padStart(2, '0')
  return `${hours}:${mins}`
}

const formatDuration = (minutes) => {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60

  if (hours === 0) return `${mins} min`
  if (mins === 0) return `${hours} h`
  return `${hours} h ${mins} min`
}

const selectedDate = ref(formatToday())
const profileName = ref('')
const loading = ref(false)
const saving = ref(false)
const reordering = ref(false)
const message = ref('')
const messageType = ref('info')
const editingTaskId = ref(null)
const selectedTaskId = ref(null)
const subtaskDrafts = reactive({})
const sidebarTasks = ref([])
const plannerPanel = ref(null)
const sidebarCollapsed = ref(false)
const isCalendarOpen = ref(false)
const calendarMonthCursor = ref(formatToday().slice(0, 7))
const openTimeMenu = ref(null)

const form = reactive({
  title: '',
  description: '',
  startTime: '08:00',
  endTime: '09:00',
  status: 'To Do',
  subtasks: ['']
})

const tasks = computed(() => tasksStore.tasks)
const completedTasks = computed(() => tasks.value.filter((task) => task.status === 'Done').length)
const inProgressTasks = computed(() => tasks.value.filter((task) => task.status === 'In Progress').length)

const subtaskStats = computed(() => {
  const total = tasks.value.reduce((sum, task) => sum + task.subtasks.length, 0)
  const completed = tasks.value.reduce(
    (sum, task) => sum + task.subtasks.filter((subtask) => subtask.completed).length,
    0
  )

  return { total, completed }
})

const dayProgress = computed(() => {
  if (subtaskStats.value.total === 0) return 0
  return Math.round((subtaskStats.value.completed / subtaskStats.value.total) * 100)
})

const totalPlannedMinutes = computed(() =>
  tasks.value.reduce((sum, task) => {
    return sum + Math.max(0, parseTimeToMinutes(task.end_time) - parseTimeToMinutes(task.start_time))
  }, 0)
)

const selectedDayLabel = computed(() => {
  const date = new Date(`${selectedDate.value}T00:00:00`)

  if (Number.isNaN(date.getTime())) {
    return 'Invalid date'
  }

  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  }).format(date)
})

const calendarMonthLabel = computed(() => {
  const [year, month] = calendarMonthCursor.value.split('-').map(Number)
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric'
  }).format(new Date(year, month - 1, 1))
})

const calendarDays = computed(() => {
  const [year, month] = calendarMonthCursor.value.split('-').map(Number)
  const firstDay = new Date(year, month - 1, 1)
  const daysInMonth = new Date(year, month, 0).getDate()
  const offset = (firstDay.getDay() + 6) % 7
  const result = []

  for (let index = 0; index < offset; index += 1) {
    result.push({ key: `empty-${index}`, empty: true })
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const isoDate = `${calendarMonthCursor.value}-${String(day).padStart(2, '0')}`
    result.push({
      key: isoDate,
      isoDate,
      label: day,
      isToday: isoDate === formatToday(),
      isSelected: isoDate === selectedDate.value,
      taskCount: tasks.value.filter((task) => task.planned_date === isoDate).length,
    })
  }

  return result
})

const timeOptions = computed(() => {
  const options = []

  for (let minutes = 6 * 60; minutes <= 23 * 60; minutes += 30) {
    options.push(minutesToTime(minutes))
  }

  return options
})

const activeTasks = computed(() =>
  tasks.value
    .filter((task) => task.status !== 'Done')
    .slice()
    .sort((a, b) => a.start_time.localeCompare(b.start_time))
)

const focusTask = computed(() => {
  if (activeTasks.value.length === 0) {
    return tasks.value[0] || null
  }

  const today = formatToday()

  if (selectedDate.value !== today) {
    return activeTasks.value[0]
  }

  const now = new Date()
  const nowMinutes = now.getHours() * 60 + now.getMinutes()

  const inProgress = activeTasks.value.find((task) => task.status === 'In Progress')
  if (inProgress) {
    return inProgress
  }

  const nearestUpcoming = activeTasks.value.find((task) => parseTimeToMinutes(task.start_time) >= nowMinutes)
  return nearestUpcoming || activeTasks.value[0]
})

const dayLoadLabel = computed(() => formatDuration(totalPlannedMinutes.value))
const currentTaskIndex = computed(() => {
  if (!tasks.value.length) return -1
  if (selectedTaskId.value == null) return 0

  const taskIndex = tasks.value.findIndex(
    (task) => String(task.id) === String(selectedTaskId.value)
  )

  return taskIndex === -1 ? 0 : taskIndex
})

const activeScheduleTask = computed(() => {
  if (currentTaskIndex.value === -1) return null
  return tasks.value[currentTaskIndex.value] || null
})

const schedulePositionLabel = computed(() => {
  if (tasks.value.length === 0) return '0 / 0'
  return `${currentTaskIndex.value + 1} / ${tasks.value.length}`
})
const scheduleTaskDayLabel = computed(() => {
  const plannedDate = activeScheduleTask.value?.planned_date

  if (!plannedDate) return selectedDayLabel.value

  const parsedDate = new Date(`${plannedDate}T00:00:00`)

  if (Number.isNaN(parsedDate.getTime())) {
    return selectedDayLabel.value
  }

  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  }).format(parsedDate)
})

watch(
  tasks,
  (list) => {
    sidebarTasks.value = list.map((task) => ({ ...task }))
  },
  { immediate: true, deep: true }
)

const resetForm = () => {
  editingTaskId.value = null
  form.title = ''
  form.description = ''
  form.startTime = '08:00'
  form.endTime = '09:00'
  form.status = 'To Do'
  form.subtasks = ['']
}

const setMessage = (text, type = 'info') => {
  message.value = text
  messageType.value = type
}

const toggleSidebar = () => {
  sidebarCollapsed.value = !sidebarCollapsed.value
  localStorage.setItem('dailytask-sidebar-collapsed', String(sidebarCollapsed.value))
  window.dispatchEvent(new CustomEvent('dailytask:sidebar-layout', {
    detail: { collapsed: sidebarCollapsed.value }
  }))
}

const toggleCalendar = () => {
  calendarMonthCursor.value = selectedDate.value.slice(0, 7)
  isCalendarOpen.value = !isCalendarOpen.value
}

const shiftCalendarMonth = (delta) => {
  const [year, month] = calendarMonthCursor.value.split('-').map(Number)
  const nextDate = new Date(year, month - 1 + delta, 1)
  calendarMonthCursor.value = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}`
}

const selectCalendarDate = (isoDate) => {
  selectedDate.value = isoDate
  isCalendarOpen.value = false
}

const toggleTimeMenu = (field) => {
  openTimeMenu.value = openTimeMenu.value === field ? null : field
}

const selectTime = (field, value) => {
  form[field] = value
  openTimeMenu.value = null
}

const scrollToPlanner = async () => {
  await nextTick()
  plannerPanel.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const loadTasks = async () => {
  loading.value = true

  try {
    await tasksStore.fetchTasks(selectedDate.value)
  } catch (error) {
    setMessage(error.response?.data?.error || 'Failed to load tasks', 'error')
  } finally {
    loading.value = false
  }
}

const loadProfile = async () => {
  try {
    const profile = await API.get('/auth/me')
    profileName.value = profile.data.username
  } catch (error) {
    profileName.value = ''
  }
}

const submitTask = async () => {
  const trimmedTitle = form.title.trim()
  const trimmedSubtasks = form.subtasks
    .map((subtask) => subtask.trim())
    .filter(Boolean)

  if (!trimmedTitle) {
    setMessage('Enter a task title', 'error')
    return
  }

  if (parseTimeToMinutes(form.endTime) <= parseTimeToMinutes(form.startTime)) {
    setMessage('End time must be later than start time', 'error')
    return
  }

  if (!editingTaskId.value && trimmedSubtasks.length === 0) {
    setMessage('Add at least one subtask', 'error')
    return
  }

  saving.value = true
  setMessage('')

  const payload = {
    title: trimmedTitle,
    description: form.description.trim(),
    plannedDate: selectedDate.value,
    startTime: form.startTime,
    endTime: form.endTime,
    status: form.status,
  }

  if (!editingTaskId.value) {
    payload.subtasks = trimmedSubtasks
  }

  try {
    if (editingTaskId.value) {
      const response = await API.patch(`/todos/${editingTaskId.value}`, payload)
      tasksStore.upsertTask(response.data)
      setMessage('Task updated', 'success')
    } else {
      const response = await API.post('/todos', payload)
      tasksStore.upsertTask(response.data)
      setMessage('Task created', 'success')
    }

    resetForm()
  } catch (error) {
    setMessage(error.response?.data?.error || 'Failed to save task', 'error')
  } finally {
    saving.value = false
  }
}

const selectScheduleTask = (taskId) => {
  const taskExists = tasks.value.some((task) => String(task.id) === String(taskId))
  if (!taskExists) return
  selectedTaskId.value = taskId
}

const startEdit = (task) => {
  selectScheduleTask(task.id)
  editingTaskId.value = task.id
  form.title = task.title
  form.description = task.description || ''
  form.startTime = task.start_time.slice(0, 5)
  form.endTime = task.end_time.slice(0, 5)
  form.status = task.status
  form.subtasks = task.subtasks.map((subtask) => subtask.title)
  scrollToPlanner()
}

const cancelEdit = () => {
  resetForm()
  setMessage('')
}

const openCreateMode = async () => {
  resetForm()
  setMessage('')
  await scrollToPlanner()
}

const shiftSelectedDate = (delta) => {
  selectedDate.value = addDays(selectedDate.value, delta)
}

const goToPreviousTask = () => {
  if (tasks.value.length === 0) return
  const nextIndex = currentTaskIndex.value <= 0 ? tasks.value.length - 1 : currentTaskIndex.value - 1
  selectedTaskId.value = tasks.value[nextIndex]?.id || null
}

const goToNextTask = () => {
  if (tasks.value.length === 0) return
  const nextIndex = currentTaskIndex.value >= tasks.value.length - 1 ? 0 : currentTaskIndex.value + 1
  selectedTaskId.value = tasks.value[nextIndex]?.id || null
}

const removeTask = async (taskId) => {
  const removedIndex = tasks.value.findIndex((task) => task.id === taskId)

  try {
    await API.delete(`/todos/${taskId}`)
    tasksStore.removeTask(taskId)

    if (editingTaskId.value === taskId) {
      resetForm()
    }

    if (String(selectedTaskId.value) === String(taskId)) {
      if (tasksStore.tasks.length === 0) {
        selectedTaskId.value = null
      } else {
        const fallbackIndex = Math.max(0, Math.min(removedIndex, tasksStore.tasks.length - 1))
        selectedTaskId.value = tasksStore.tasks[fallbackIndex]?.id || tasksStore.tasks[0]?.id || null
      }
    }

    setMessage('Task deleted', 'success')
  } catch (error) {
    setMessage(error.response?.data?.error || 'Failed to delete task', 'error')
  }
}

const updateTaskStatus = async (task, status) => {
  try {
    const response = await API.patch(`/todos/${task.id}`, { status })
    tasksStore.upsertTask(response.data)
  } catch (error) {
    setMessage(error.response?.data?.error || 'Failed to update status', 'error')
  }
}

const addSubtaskField = () => {
  form.subtasks.push('')
}

const removeSubtaskField = (index) => {
  if (form.subtasks.length === 1) return
  form.subtasks.splice(index, 1)
}

const addSubtaskToTask = async (taskId) => {
  const title = (subtaskDrafts[taskId] || '').trim()
  if (!title) return

  try {
    const response = await API.post(`/todos/${taskId}/subtasks`, { title })
    tasksStore.upsertTask(response.data)
    subtaskDrafts[taskId] = ''
  } catch (error) {
    setMessage(error.response?.data?.error || 'Failed to add subtask', 'error')
  }
}

const toggleSubtask = async (taskId, subtask) => {
  try {
    const response = await API.patch(`/todos/${taskId}/subtasks/${subtask.id}`, {
      completed: !subtask.completed
    })
    tasksStore.upsertTask(response.data)
  } catch (error) {
    setMessage(error.response?.data?.error || 'Failed to update subtask', 'error')
  }
}

const removeSubtask = async (taskId, subtaskId) => {
  try {
    const response = await API.delete(`/todos/${taskId}/subtasks/${subtaskId}`)
    tasksStore.upsertTask(response.data)
  } catch (error) {
    setMessage(error.response?.data?.error || 'Failed to delete subtask', 'error')
  }
}

const taskPercent = (task) => {
  if (!task.subtasks.length) return 0
  const completed = task.subtasks.filter((subtask) => subtask.completed).length
  return Math.round((completed / task.subtasks.length) * 100)
}

const handleSidebarReorder = async () => {
  if (sidebarTasks.value.length < 2) return

  reordering.value = true
  setMessage('')

  try {
    const baseStart = Math.min(...tasks.value.map((task) => parseTimeToMinutes(task.start_time)))
    let cursor = Number.isFinite(baseStart) ? baseStart : 8 * 60

    const reorderedPayloads = sidebarTasks.value.map((task) => {
      const duration = Math.max(30, parseTimeToMinutes(task.end_time) - parseTimeToMinutes(task.start_time))
      const startTime = minutesToTime(cursor)
      const endTime = minutesToTime(cursor + duration)
      cursor += duration

      return {
        id: task.id,
        title: task.title,
        description: task.description,
        startTime,
        endTime,
        status: task.status === 'Done' ? 'Done' : task.status,
      }
    })

    const responses = await Promise.all(
      reorderedPayloads.map((task) =>
        API.patch(`/todos/${task.id}`, {
          title: task.title,
          description: task.description,
          plannedDate: selectedDate.value,
          startTime: task.startTime,
          endTime: task.endTime,
          status: task.status,
        })
      )
    )

    responses.forEach((response) => {
      tasksStore.upsertTask(response.data)
    })

    setMessage('Task order updated and times were recalculated automatically', 'success')
  } catch (error) {
    await loadTasks()
    setMessage(error.response?.data?.error || 'Failed to reorder tasks', 'error')
  } finally {
    reordering.value = false
  }
}

const statusLabelClass = (status) => {
  if (status === 'Done') return 'task-badge task-badge--done'
  if (status === 'In Progress') return 'task-badge task-badge--progress'
  return 'task-badge task-badge--todo'
}

watch(selectedDate, async () => {
  selectedTaskId.value = null
  calendarMonthCursor.value = selectedDate.value.slice(0, 7)
  isCalendarOpen.value = false

  if (editingTaskId.value) {
    resetForm()
  } else {
    setMessage('')
  }

  await loadTasks()
})

watch(
  tasks,
  (list) => {
    if (list.length === 0) {
      selectedTaskId.value = null
      return
    }

    if (!list.some((task) => String(task.id) === String(selectedTaskId.value))) {
      selectedTaskId.value = list[0].id
    }
  },
  { deep: true }
)

onMounted(async () => {
  if (typeof route.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(route.query.date)) {
    selectedDate.value = route.query.date
  }

  sidebarCollapsed.value = localStorage.getItem('dailytask-sidebar-collapsed') === 'true'
  window.dispatchEvent(new CustomEvent('dailytask:sidebar-layout', {
    detail: { collapsed: sidebarCollapsed.value }
  }))
  await Promise.all([loadProfile(), loadTasks()])
})
</script>

<template>
  <div class="dashboard-shell" :class="{ 'dashboard-shell--collapsed': sidebarCollapsed }">
    <aside class="sidebar" :class="{ 'sidebar--collapsed': sidebarCollapsed }">
      <div class="sidebar__top">
        <div class="sidebar__brand-row">
          <div class="sidebar__brand">
            <span class="sidebar__brand-mark"></span>
            <div v-if="!sidebarCollapsed">
              <strong>DailyTask</strong>
              <small>{{ selectedDayLabel }}</small>
            </div>
          </div>

          <button class="sidebar__toggle" @click="toggleSidebar">
            {{ sidebarCollapsed ? '→' : '←' }}
          </button>
        </div>

        <button class="button button--primary sidebar__new-button" @click="openCreateMode">
          <span v-if="sidebarCollapsed">+</span>
          <span v-else>New task</span>
        </button>

        <div v-if="sidebarCollapsed" class="sidebar__collapsed-stats">
          <div class="sidebar__collapsed-stat">
            <strong>{{ tasks.length }}</strong>
            <small>All</small>
          </div>
          <div class="sidebar__collapsed-stat">
            <strong>{{ dayProgress }}%</strong>
            <small>Done</small>
          </div>
        </div>

        <div v-if="!sidebarCollapsed" class="sidebar__summary">
          <div class="sidebar__summary-item">
            <span>Total tasks</span>
            <strong>{{ tasks.length }}</strong>
          </div>
          <div class="sidebar__summary-item">
            <span>Progress</span>
            <strong>{{ dayProgress }}%</strong>
          </div>
        </div>
      </div>

      <div class="sidebar__tasks-head">
        <div v-if="!sidebarCollapsed">
          <p class="sidebar__eyebrow">Tasks</p>
          <h2>Task list</h2>
        </div>
        <small v-if="!sidebarCollapsed" class="sidebar__hint">Drag to reorder the day</small>
        <span v-else class="sidebar__mini-title">Day</span>
      </div>

      <div class="sidebar__tasks">
        <div v-if="sidebarTasks.length === 0" class="empty-small">
          No tasks yet for the selected day.
        </div>

        <Draggable
          v-else
          v-model="sidebarTasks"
          item-key="id"
          handle=".sidebar-task__drag"
          ghost-class="sidebar-task--ghost"
          @change="handleSidebarReorder"
        >
          <template #item="{ element }">
            <button
              type="button"
              class="sidebar-task"
              :class="{ 'sidebar-task--active': selectedTaskId === element.id }"
              @click="selectScheduleTask(element.id)"
            >
              <span class="sidebar-task__drag">⋮⋮</span>
              <div class="sidebar-task__content">
                <strong v-if="!sidebarCollapsed">{{ element.title }}</strong>
                <strong v-else>{{ element.start_time.slice(0, 5) }}</strong>
                <small v-if="!sidebarCollapsed">{{ element.start_time.slice(0, 5) }} - {{ element.end_time.slice(0, 5) }}</small>
                <small v-else>{{ element.title }}</small>
              </div>
              <span v-if="sidebarCollapsed" class="sidebar-task__dot" :class="`sidebar-task__dot--${element.status === 'Done' ? 'done' : element.status === 'In Progress' ? 'progress' : 'todo'}`"></span>
              <span v-if="!sidebarCollapsed" :class="statusLabelClass(element.status)">{{ element.status }}</span>
            </button>
          </template>
        </Draggable>
      </div>

      <div v-if="!sidebarCollapsed" class="sidebar__bottom">
        <div v-if="focusTask" class="focus-card">
          <p class="focus-card__eyebrow">Next focus</p>
          <strong>{{ focusTask.title }}</strong>
          <small>{{ focusTask.start_time.slice(0, 5) }} - {{ focusTask.end_time.slice(0, 5) }}</small>
        </div>

        <p v-if="reordering" class="sidebar__reordering">
          Recalculating task timing...
        </p>
      </div>

      <div v-else class="sidebar__bottom sidebar__bottom--collapsed">
        <div v-if="focusTask" class="sidebar__focus-mini">
          <strong>{{ focusTask.start_time.slice(0, 5) }}</strong>
          <small>Focus</small>
        </div>
      </div>
    </aside>

    <main class="workspace">
      <section class="workspace-hero">
        <div>
          <span class="workspace-hero__badge">Planner</span>
          <h1>{{ profileName ? `${profileName}, your plan for today` : 'Plan your day' }}</h1>
          <p class="workspace-hero__lead">
            Keep the day clear: choose a date, review the schedule, and build tasks with subtasks.
          </p>
        </div>

        <div class="workspace-toolbar">
          <div class="toolbar-date-card">
            <span>Date</span>
            <strong>{{ selectedDayLabel }}</strong>
            <div class="toolbar-date-card__actions">
              <button type="button" class="button button--soft" @click="shiftSelectedDate(-1)">
                ←
              </button>
              <button type="button" class="button button--soft-orange" @click="selectedDate = formatToday()">
                Today
              </button>
              <button type="button" class="button button--soft" @click="shiftSelectedDate(1)">
                →
              </button>
              <button type="button" class="button button--soft toolbar-date-card__calendar-button" @click="toggleCalendar">
                Calendar
              </button>
            </div>

            <div v-if="isCalendarOpen" class="mini-calendar">
              <div class="mini-calendar__head">
                <button type="button" class="button button--soft mini-calendar__arrow" @click="shiftCalendarMonth(-1)">
                  ←
                </button>
                <strong>{{ calendarMonthLabel }}</strong>
                <button type="button" class="button button--soft mini-calendar__arrow" @click="shiftCalendarMonth(1)">
                  →
                </button>
              </div>

              <div class="mini-calendar__weekdays">
                <span v-for="weekday in ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']" :key="weekday">
                  {{ weekday }}
                </span>
              </div>

              <div class="mini-calendar__grid">
                <button
                  v-for="day in calendarDays"
                  :key="day.key"
                  class="mini-calendar__day"
                  :class="{
                    'mini-calendar__day--empty': day.empty,
                    'mini-calendar__day--selected': day.isSelected,
                    'mini-calendar__day--today': day.isToday,
                    'mini-calendar__day--busy': day.taskCount > 0
                  }"
                  :disabled="day.empty"
                  @click="!day.empty && selectCalendarDate(day.isoDate)"
                >
                  <span v-if="!day.empty">{{ day.label }}</span>
                  <small v-if="!day.empty && day.taskCount > 0">{{ day.taskCount }}</small>
                </button>
              </div>
            </div>
          </div>

          <div class="toolbar-stat">
            <span>Day load</span>
            <strong>{{ dayLoadLabel }}</strong>
          </div>

          <div class="toolbar-stat">
            <span>Subtasks</span>
            <strong>{{ subtaskStats.completed }} / {{ subtaskStats.total }}</strong>
          </div>
        </div>
      </section>

      <section class="panel panel--schedule">
        <div class="panel__head">
          <div>
            <p class="panel__eyebrow">Schedule</p>
            <h2>Day schedule</h2>
          </div>
          <div class="schedule-panel__meta">
            <small v-if="loading" class="panel__loading">Loading...</small>
            <span v-else class="schedule-panel__counter">{{ schedulePositionLabel }}</span>
          </div>
        </div>

        <div v-if="!loading && tasks.length === 0" class="empty-box">
          <strong>No schedule yet for this day</strong>
          <p>Create your first task and it will appear in the sidebar and in the schedule.</p>
        </div>

        <div v-else class="schedule-frame">
          <div class="schedule-frame__nav">
            <button type="button" class="button button--soft" @click="goToPreviousTask">
              ← Previous
            </button>
            <button type="button" class="button button--soft" @click="goToNextTask">
              Next →
            </button>
          </div>

          <article v-if="activeScheduleTask" :key="activeScheduleTask.id" class="task-card">
            <div class="task-card__time">
              <strong>{{ activeScheduleTask.start_time.slice(0, 5) }}</strong>
              <span>{{ activeScheduleTask.end_time.slice(0, 5) }}</span>
            </div>

            <div class="task-card__body">
              <div class="task-card__top">
                <div class="task-card__info">
                  <span :class="statusLabelClass(activeScheduleTask.status)">{{ activeScheduleTask.status }}</span>
                  <small class="task-card__day">{{ scheduleTaskDayLabel }}</small>
                  <h3>{{ activeScheduleTask.title }}</h3>
                  <p v-if="activeScheduleTask.description">{{ activeScheduleTask.description }}</p>
                </div>

                <div class="task-card__actions">
                  <div class="status-switch">
                    <button
                      type="button"
                      class="status-switch__button"
                      :class="{ 'status-switch__button--active': activeScheduleTask.status === 'To Do' }"
                      @click="updateTaskStatus(activeScheduleTask, 'To Do')"
                    >
                      To Do
                    </button>
                    <button
                      type="button"
                      class="status-switch__button"
                      :class="{ 'status-switch__button--active': activeScheduleTask.status === 'In Progress' }"
                      @click="updateTaskStatus(activeScheduleTask, 'In Progress')"
                    >
                      In Progress
                    </button>
                    <button
                      type="button"
                      class="status-switch__button"
                      :class="{ 'status-switch__button--active': activeScheduleTask.status === 'Done' }"
                      @click="updateTaskStatus(activeScheduleTask, 'Done')"
                    >
                      Done
                    </button>
                  </div>
                  <button type="button" class="button button--soft" @click="startEdit(activeScheduleTask)">
                    Edit
                  </button>
                  <button type="button" class="button button--danger" @click="removeTask(activeScheduleTask.id)">
                    Delete
                  </button>
                </div>
              </div>

              <div class="task-card__progress">
                <div class="task-card__progress-bar">
                  <span :style="{ width: `${taskPercent(activeScheduleTask)}%` }"></span>
                </div>
                <small>{{ taskPercent(activeScheduleTask) }}% complete</small>
              </div>

              <ul class="subtasks">
                <li v-for="subtask in activeScheduleTask.subtasks" :key="subtask.id" class="subtasks__item">
                  <label class="subtasks__label">
                    <input
                      :checked="subtask.completed"
                      type="checkbox"
                      @change="toggleSubtask(activeScheduleTask.id, subtask)"
                    />
                    <span :class="{ 'subtasks__title--done': subtask.completed }">
                      {{ subtask.title }}
                    </span>
                  </label>

                  <button type="button" class="button button--danger" @click="removeSubtask(activeScheduleTask.id, subtask.id)">
                    Delete
                  </button>
                </li>
              </ul>

              <div class="subtasks__create">
                <input
                  v-model="subtaskDrafts[activeScheduleTask.id]"
                  type="text"
                  placeholder="New subtask"
                  @keydown.enter.prevent="addSubtaskToTask(activeScheduleTask.id)"
                />
                <button type="button" class="button button--soft-orange" @click="addSubtaskToTask(activeScheduleTask.id)">
                  Add
                </button>
              </div>
            </div>
          </article>
        </div>
      </section>

      <section ref="plannerPanel" class="panel panel--form">
        <div class="panel__head">
          <div>
            <p class="panel__eyebrow">{{ editingTaskId ? 'Editing' : 'Planning' }}</p>
            <h2>{{ editingTaskId ? 'Edit task' : 'Create task' }}</h2>
          </div>

          <button v-if="editingTaskId" type="button" class="button button--soft" @click="cancelEdit">
            Cancel
          </button>
        </div>

        <form class="task-form" @submit.prevent="submitTask">
          <label>
            <span>Title</span>
            <input v-model="form.title" type="text" placeholder="For example, Exam preparation" />
          </label>

          <label>
            <span>Description</span>
            <textarea
              v-model="form.description"
              rows="4"
              placeholder="Add a short note about what needs to be done"
            ></textarea>
          </label>

          <div class="task-form__row">
            <label>
              <span>Start</span>
              <div class="time-picker">
                <button type="button" class="time-picker__trigger" @click="toggleTimeMenu('startTime')">
                  {{ form.startTime }}
                </button>
                <div v-if="openTimeMenu === 'startTime'" class="time-picker__menu">
                  <button
                    v-for="time in timeOptions"
                    :key="`start-${time}`"
                    type="button"
                    class="time-picker__option"
                    :class="{ 'time-picker__option--active': form.startTime === time }"
                    @click="selectTime('startTime', time)"
                  >
                    {{ time }}
                  </button>
                </div>
              </div>
            </label>

            <label>
              <span>End</span>
              <div class="time-picker">
                <button type="button" class="time-picker__trigger" @click="toggleTimeMenu('endTime')">
                  {{ form.endTime }}
                </button>
                <div v-if="openTimeMenu === 'endTime'" class="time-picker__menu">
                  <button
                    v-for="time in timeOptions"
                    :key="`end-${time}`"
                    type="button"
                    class="time-picker__option"
                    :class="{ 'time-picker__option--active': form.endTime === time }"
                    @click="selectTime('endTime', time)"
                  >
                    {{ time }}
                  </button>
                </div>
              </div>
            </label>
          </div>

          <label>
            <span>Status</span>
            <div class="status-switch status-switch--form">
              <button
                type="button"
                class="status-switch__button"
                :class="{ 'status-switch__button--active': form.status === 'To Do' }"
                @click="form.status = 'To Do'"
              >
                To Do
              </button>
              <button
                type="button"
                class="status-switch__button"
                :class="{ 'status-switch__button--active': form.status === 'In Progress' }"
                @click="form.status = 'In Progress'"
              >
                In Progress
              </button>
              <button
                type="button"
                class="status-switch__button"
                :class="{ 'status-switch__button--active': form.status === 'Done' }"
                @click="form.status = 'Done'"
              >
                Done
              </button>
            </div>
          </label>

          <div v-if="!editingTaskId" class="subtask-builder">
            <div class="subtask-builder__head">
              <h3>Subtasks</h3>
              <button type="button" class="button button--soft-orange" @click="addSubtaskField">
                Add
              </button>
            </div>

            <div v-for="(subtask, index) in form.subtasks" :key="index" class="subtask-builder__row">
              <input v-model="form.subtasks[index]" type="text" placeholder="One step inside the task" />
              <button type="button" class="button button--danger" @click="removeSubtaskField(index)">
                Delete
              </button>
            </div>
          </div>

          <p v-else class="task-form__hint">
            You can manage subtasks for the current task directly inside the schedule card.
          </p>

          <button class="button button--primary" type="submit" :disabled="saving">
            {{ saving ? 'Saving...' : editingTaskId ? 'Save changes' : 'Create task' }}
          </button>
        </form>

        <p v-if="message" class="form-message" :class="`form-message--${messageType}`">
          {{ message }}
        </p>
      </section>
    </main>
  </div>
</template>

<style scoped>
.dashboard-shell {
  min-height: 100vh;
  display: block;
  padding: 96px 20px 32px 0;
  padding-left: 324px;
  transition: padding-left 0.24s ease;
}

.dashboard-shell--collapsed {
  padding-left: 120px;
}

.sidebar,
.panel,
.workspace-hero {
  background: var(--surface);
}

.panel,
.workspace-hero {
  border: 1px solid var(--line);
  border-radius: 28px;
  box-shadow: var(--shadow-md);
}

.sidebar__eyebrow,
.panel__eyebrow,
.focus-card__eyebrow,
.workspace-hero__badge {
  display: inline-flex;
  color: var(--accent-strong);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.workspace-hero__badge {
  padding: 8px 14px;
  border-radius: 999px;
  background: var(--accent-soft);
}

.sidebar {
  position: fixed;
  top: 0;
  left: 0;
  width: 300px;
  height: 100vh;
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 24px 18px 18px;
  overflow: hidden;
  transition: width 0.24s ease, padding 0.24s ease;
  background:
    radial-gradient(circle at top left, var(--hero-glow), transparent 28%),
    var(--surface);
  border-top: 1px solid var(--line);
  border-right: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  border-left: none;
  border-radius: 0 28px 28px 0;
  box-shadow: var(--shadow-md);
}

.sidebar--collapsed {
  width: 96px;
  padding: 14px 12px;
}

.sidebar__top,
.sidebar__bottom {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.sidebar__brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.sidebar__brand-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.sidebar__brand-mark {
  width: 14px;
  height: 14px;
  border-radius: 999px;
  background: linear-gradient(135deg, var(--accent) 0%, var(--accent-strong) 100%);
  box-shadow: 0 0 0 8px var(--brand-ring);
}

.sidebar__brand strong {
  display: block;
}

.sidebar__brand small {
  color: var(--muted);
}

.sidebar__toggle {
  width: 36px;
  height: 36px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface-muted);
  color: var(--text);
  font: inherit;
  cursor: pointer;
  flex: 0 0 auto;
}

.sidebar__new-button {
  width: 100%;
  min-height: 46px;
}

.sidebar__summary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.sidebar__collapsed-stats {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sidebar__collapsed-stat {
  display: grid;
  place-items: center;
  min-height: 60px;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: var(--surface-muted);
  text-align: center;
}

.sidebar__collapsed-stat strong {
  font-size: 18px;
  line-height: 1;
}

.sidebar__collapsed-stat small {
  color: var(--muted);
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.sidebar__summary-item {
  padding: 14px;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: var(--surface-muted);
}

.sidebar__summary-item span {
  display: block;
  color: var(--muted);
  font-size: 13px;
}

.sidebar__summary-item strong {
  display: block;
  margin-top: 8px;
  font-size: 24px;
}

.sidebar__tasks-head h2 {
  margin-top: 8px;
  font-size: 24px;
}

.sidebar__hint {
  display: block;
  margin-top: 8px;
  color: var(--muted);
}

.sidebar__mini-title {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 32px;
  border-radius: 999px;
  background: var(--surface-muted);
  color: var(--muted);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.sidebar__tasks {
  flex: 1;
  overflow-y: auto;
  margin-right: -6px;
  padding-right: 6px;
}

.empty-small {
  padding: 16px;
  border-radius: 18px;
  background: var(--surface-muted);
  color: var(--muted);
}

.focus-card {
  padding: 16px;
  border: 1px solid var(--accent-border);
  border-radius: 22px;
  background: var(--surface-soft);
}

.focus-card strong {
  display: block;
  margin-top: 8px;
  font-size: 22px;
}

.focus-card small {
  display: block;
  margin-top: 6px;
  color: var(--muted);
}

.sidebar-task {
  display: grid;
  grid-template-columns: 22px 1fr auto;
  align-items: center;
  gap: 12px;
  width: 100%;
  margin-bottom: 10px;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: var(--surface);
  padding: 14px;
  text-align: left;
  cursor: pointer;
}

.sidebar-task--active {
  border-color: var(--accent-border);
  background: var(--surface-soft);
}

.sidebar-task--ghost {
  opacity: 0.55;
}

.sidebar-task__drag {
  color: var(--muted);
  cursor: grab;
}

.sidebar-task__content strong {
  display: block;
  margin-bottom: 3px;
  font-size: 15px;
}

.sidebar-task__content small {
  color: var(--muted);
  font-size: 12px;
}

.sidebar-task__dot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
}

.sidebar-task__dot--todo {
  background: #c7c7cc;
}

.sidebar-task__dot--progress {
  background: var(--accent);
}

.sidebar-task__dot--done {
  background: #111111;
}

.sidebar__reordering {
  color: var(--accent-strong);
  font-size: 14px;
}

.sidebar--collapsed .sidebar__tasks-head {
  text-align: center;
}

.sidebar--collapsed .sidebar-task {
  grid-template-columns: 1fr;
  justify-items: center;
  gap: 8px;
  padding: 12px 8px;
}

.sidebar--collapsed .sidebar-task__drag {
  font-size: 12px;
}

.sidebar--collapsed .sidebar-task__content {
  text-align: center;
  width: 100%;
}

.sidebar--collapsed .sidebar-task__content strong {
  margin-bottom: 2px;
  font-size: 13px;
}

.sidebar--collapsed .sidebar-task__content small {
  display: block;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.sidebar__bottom--collapsed {
  margin-top: auto;
}

.sidebar__focus-mini {
  display: grid;
  place-items: center;
  min-height: 68px;
  border: 1px solid var(--accent-border);
  border-radius: 18px;
  background: var(--surface-soft);
  text-align: center;
}

.sidebar__focus-mini strong {
  font-size: 16px;
}

.sidebar__focus-mini small {
  color: var(--muted);
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.workspace {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
  width: min(1180px, 100%);
  margin: 0 auto;
}

.workspace-hero {
  padding: 28px;
  background:
    radial-gradient(circle at top right, var(--hero-glow), transparent 24%),
    var(--surface);
}

.workspace-hero h1 {
  margin-top: 16px;
  font-size: clamp(2rem, 4vw, 3.5rem);
  line-height: 0.95;
}

.workspace-hero__lead {
  margin-top: 12px;
  max-width: 60ch;
  color: var(--muted);
  font-size: 17px;
}

.workspace-toolbar {
  margin-top: 22px;
  display: grid;
  grid-template-columns: minmax(260px, 1.1fr) repeat(2, minmax(140px, 180px));
  gap: 12px;
  align-items: end;
}

.toolbar-field,
.task-form label {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.toolbar-field span,
.task-form label span {
  font-size: 14px;
  font-weight: 600;
}

.toolbar-field input,
.task-form input,
.task-form textarea,
.task-form select,
.subtask-builder__row input,
.subtasks__create input,
.task-card__select {
  width: 100%;
  border: 1px solid var(--line-strong);
  border-radius: 16px;
  background: var(--surface-card);
  color: var(--text);
  padding: 14px 16px;
}

.toolbar-field input:focus,
.task-form input:focus,
.task-form textarea:focus,
.task-form select:focus,
.subtask-builder__row input:focus,
.subtasks__create input:focus,
.task-card__select:focus {
  outline: none;
  border-color: var(--accent);
  box-shadow: 0 0 0 4px var(--focus-ring);
}

.toolbar-stat {
  padding: 14px 16px;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: var(--surface-muted);
}

.toolbar-date-card {
  position: relative;
  padding: 14px 16px;
  border: 1px solid var(--accent-border);
  border-radius: 20px;
  background: var(--surface-soft);
}

.toolbar-date-card span {
  display: block;
  color: var(--muted);
  font-size: 13px;
}

.toolbar-date-card strong {
  display: block;
  margin-top: 8px;
  font-size: 20px;
  line-height: 1.2;
}

.toolbar-date-card__actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}

.toolbar-date-card__calendar-button {
  margin-left: auto;
}

.mini-calendar {
  position: absolute;
  top: calc(100% + 12px);
  left: 0;
  z-index: 20;
  width: min(340px, calc(100vw - 48px));
  padding: 14px;
  border: 1px solid var(--line);
  border-radius: 22px;
  background: var(--surface-overlay);
  box-shadow: var(--shadow-lg);
  backdrop-filter: blur(10px);
}

.mini-calendar__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.mini-calendar__head strong {
  font-size: 16px;
  text-transform: capitalize;
}

.mini-calendar__arrow {
  min-width: 42px;
}

.mini-calendar__weekdays,
.mini-calendar__grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 8px;
}

.mini-calendar__weekdays {
  margin-top: 14px;
}

.mini-calendar__weekdays span {
  text-align: center;
  color: var(--muted);
  font-size: 12px;
  font-weight: 700;
}

.mini-calendar__grid {
  margin-top: 10px;
}

.mini-calendar__day {
  min-height: 42px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--surface-card);
  color: var(--text);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  font: inherit;
  cursor: pointer;
}

.mini-calendar__day small {
  font-size: 10px;
  color: var(--muted);
}

.mini-calendar__day--busy {
  border-color: var(--accent-border);
  background: var(--surface-tint);
}

.mini-calendar__day--today {
  box-shadow: inset 0 0 0 1px var(--accent);
}

.mini-calendar__day--selected {
  background: linear-gradient(135deg, var(--accent) 0%, var(--accent-strong) 100%);
  color: #fff;
  border-color: transparent;
}

.mini-calendar__day--selected small {
  color: rgba(255, 255, 255, 0.86);
}

.mini-calendar__day--empty {
  opacity: 0;
  pointer-events: none;
}

.toolbar-stat span {
  display: block;
  color: var(--muted);
  font-size: 13px;
}

.toolbar-stat strong {
  display: block;
  margin-top: 8px;
  font-size: 22px;
}

.panel {
  padding: 24px;
}

.panel--schedule {
  background:
    var(--panel-soft),
    var(--surface);
}

.panel--form {
  background:
    var(--panel-muted),
    var(--surface);
}

.schedule-panel__meta {
  display: flex;
  align-items: center;
  gap: 10px;
}

.schedule-panel__counter {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 64px;
  padding: 8px 12px;
  border-radius: 999px;
  background: var(--surface-muted);
  color: var(--muted);
  font-size: 12px;
  font-weight: 700;
}

.panel__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.panel__head h2 {
  margin-top: 8px;
  font-size: 28px;
}

.panel__loading {
  color: var(--muted);
}

.status-switch {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 6px;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: var(--surface-muted);
}

.time-picker {
  position: relative;
}

.time-picker__trigger {
  width: 100%;
  border: 1px solid var(--line-strong);
  border-radius: 16px;
  background: var(--surface-card);
  color: var(--text);
  padding: 14px 16px;
  text-align: left;
  font: inherit;
  cursor: pointer;
}

.time-picker__menu {
  position: absolute;
  top: calc(100% + 10px);
  left: 0;
  z-index: 18;
  width: 100%;
  max-height: 240px;
  overflow-y: auto;
  padding: 8px;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: var(--surface-overlay);
  box-shadow: var(--shadow-md);
}

.time-picker__option {
  width: 100%;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--text);
  padding: 10px 12px;
  text-align: left;
  font: inherit;
  cursor: pointer;
}

.time-picker__option:hover,
.time-picker__option--active {
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.status-switch--form {
  width: fit-content;
}

.status-switch__button {
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--muted);
  padding: 9px 12px;
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.status-switch__button--active {
  background: var(--surface-card);
  color: var(--text);
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.14);
}

.button {
  border: 0;
  border-radius: 16px;
  padding: 12px 14px;
  font: inherit;
  cursor: pointer;
}

.button--primary {
  background: linear-gradient(135deg, var(--accent) 0%, var(--accent-strong) 100%);
  color: #fff;
  font-weight: 800;
}

.button--soft {
  background: var(--surface-muted);
  color: var(--text);
}

.button--soft-orange {
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.button--danger {
  background: var(--danger-soft);
  color: var(--danger);
}

.button:disabled {
  cursor: wait;
  opacity: 0.7;
}

.task-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.task-form textarea {
  min-height: 110px;
  resize: vertical;
}

.task-form__row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.subtask-builder {
  padding: 16px;
  border: 1px solid var(--accent-border);
  border-radius: 22px;
  background: var(--surface-soft);
}

.subtask-builder__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

.subtask-builder__head h3 {
  font-size: 22px;
}

.subtask-builder__row {
  display: flex;
  gap: 10px;
  margin-top: 10px;
}

.task-form__hint {
  padding: 14px 16px;
  border-radius: 18px;
  background: var(--surface-muted);
  color: var(--muted);
}

.form-message {
  margin-top: 16px;
  padding: 12px 14px;
  border-radius: 16px;
}

.form-message--success {
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.form-message--error {
  background: var(--danger-soft);
  color: var(--danger);
}

.empty-box {
  padding: 22px;
  border: 1px dashed var(--accent-border);
  border-radius: 22px;
  background: var(--surface-soft);
}

.empty-box strong {
  display: block;
  margin-bottom: 8px;
  font-size: 24px;
}

.empty-box p {
  color: var(--muted);
}

.schedule-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.schedule-frame {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.schedule-frame__nav {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.task-card {
  display: grid;
  grid-template-columns: 116px 1fr;
  gap: 16px;
  padding: 18px;
  border: 1px solid var(--line);
  border-radius: 24px;
  background: var(--surface);
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}

.task-card:hover {
  transform: translateY(-1px);
  border-color: var(--accent-border);
  box-shadow: 0 14px 24px rgba(17, 17, 17, 0.05);
}

.task-card__time {
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: var(--muted);
}

.task-card__time strong {
  font-size: 30px;
  line-height: 1;
  color: var(--text);
}

.task-card__body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.task-card__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
}

.task-card__info h3 {
  margin-top: 10px;
  font-size: 28px;
}

.task-card__info p {
  margin-top: 8px;
  color: var(--muted);
}

.task-card__day {
  display: block;
  margin-top: 10px;
  color: var(--muted);
  font-size: 13px;
}

.task-card__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}

.task-card__select {
  min-width: 136px;
}

.task-badge {
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  padding: 7px 12px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.task-badge--todo {
  background: var(--surface-muted);
  color: var(--muted);
}

.task-badge--progress {
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.task-badge--done {
  background: #111111;
  color: #ffffff;
}

.task-card__progress {
  display: flex;
  align-items: center;
  gap: 12px;
}

.task-card__progress small {
  color: var(--muted);
}

.task-card__progress-bar {
  flex: 1;
  height: 10px;
  border-radius: 999px;
  overflow: hidden;
  background: #f1f1f3;
}

.task-card__progress-bar span {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, var(--accent) 0%, var(--accent-strong) 100%);
}

.subtasks {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.subtasks__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: var(--surface-muted);
}

.subtasks__label {
  display: flex;
  align-items: center;
  gap: 10px;
}

.subtasks__label input {
  width: 18px;
  height: 18px;
  accent-color: var(--accent);
}

.subtasks__title--done {
  color: var(--muted);
  text-decoration: line-through;
}

.subtasks__create {
  display: flex;
  gap: 10px;
}

@media (max-width: 1180px) {
  .dashboard-shell {
    padding-left: 12px;
  }

  .dashboard-shell--collapsed {
    padding-left: 12px;
  }

  .sidebar {
    position: static;
    width: auto;
    height: auto;
  }

  .workspace-toolbar {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 860px) {
  .dashboard-shell {
    padding: 92px 12px 24px 0;
  }

  .workspace-toolbar,
  .sidebar__summary,
  .task-form__row {
    grid-template-columns: 1fr;
  }

  .task-card,
  .task-card__top,
  .subtasks__create,
  .subtask-builder__row {
    grid-template-columns: 1fr;
    flex-direction: column;
  }

  .task-card__actions {
    justify-content: flex-start;
  }

  .task-card__progress {
    align-items: flex-start;
    flex-direction: column;
  }

  .schedule-frame__nav {
    flex-direction: column;
  }

  .toolbar-date-card__actions,
  .status-switch {
    flex-wrap: wrap;
  }

  .mini-calendar {
    width: min(100%, 340px);
  }
}

@media (max-width: 620px) {
  .workspace-hero,
  .panel {
    padding: 18px;
  }

  .sidebar {
    padding: 18px 14px 18px 12px;
    border-radius: 0 24px 24px 0;
  }
}
</style>
