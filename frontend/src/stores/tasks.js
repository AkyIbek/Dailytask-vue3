import { defineStore } from 'pinia'
import API from '@/services/api'

export const useTasksStore = defineStore('tasks', {
  state: () => ({
    tasks: [],
    loaded: false,
    currentDate: null
  }),

  actions: {
    async fetchTasks(date) {
      const res = await API.get('/todos', {
        params: date ? { date } : {}
      })

      this.tasks = res.data
      this.loaded = true
      this.currentDate = date || null
    },

    removeTask(id) {
      this.tasks = this.tasks.filter(t => t.id !== id)
    },

    upsertTask(updated) {
      const index = this.tasks.findIndex(task => task.id === updated.id)

      if (index === -1) {
        this.tasks.push(updated)
      } else {
        this.tasks[index] = updated
      }

      this.tasks.sort((a, b) => {
        if (a.planned_date !== b.planned_date) {
          return a.planned_date.localeCompare(b.planned_date)
        }

        if (a.start_time !== b.start_time) {
          return a.start_time.localeCompare(b.start_time)
        }

        return a.id - b.id
      })
    }
  }
})
