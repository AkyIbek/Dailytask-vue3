import express from 'express';
import { pool } from '../db/index.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = express.Router();

const ACTIVE_STATUSES = new Set(['To Do', 'In Progress']);
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/;

function sanitizeText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeSubtasks(subtasks) {
  if (!Array.isArray(subtasks)) return [];

  return subtasks
    .map((subtask) => sanitizeText(typeof subtask === 'string' ? subtask : subtask?.title))
    .filter(Boolean);
}

function validateTaskPayload({ title, plannedDate, startTime, endTime, subtasks }, { requireSubtasks }) {
  const errors = [];

  if (!sanitizeText(title)) {
    errors.push('Название задачи обязательно');
  }

  if (!DATE_PATTERN.test(plannedDate || '')) {
    errors.push('Нужна корректная дата задачи');
  }

  if (!TIME_PATTERN.test(startTime || '') || !TIME_PATTERN.test(endTime || '')) {
    errors.push('Укажите корректное время начала и окончания');
  } else if (startTime >= endTime) {
    errors.push('Время окончания должно быть позже времени начала');
  }

  if (requireSubtasks && normalizeSubtasks(subtasks).length === 0) {
    errors.push('Добавьте хотя бы одну подзадачу');
  }

  return errors;
}

async function getTaskRow(client, taskId, userId) {
  const result = await client.query(
    `SELECT id, user_id, title, description, planned_date, start_time, end_time, status, created_at
     FROM todos
     WHERE id = $1 AND user_id = $2`,
    [taskId, userId]
  );

  return result.rows[0] || null;
}

async function getSubtaskSummary(client, taskId) {
  const result = await client.query(
    `SELECT COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE completed = TRUE)::int AS completed
     FROM subtasks
     WHERE todo_id = $1`,
    [taskId]
  );

  return result.rows[0];
}

async function syncTaskStatus(client, taskId, userId, fallbackStatus = 'To Do') {
  const task = await getTaskRow(client, taskId, userId);
  if (!task) return null;

  const summary = await getSubtaskSummary(client, taskId);
  const total = summary?.total ?? 0;
  const completed = summary?.completed ?? 0;

  let nextStatus = ACTIVE_STATUSES.has(fallbackStatus) ? fallbackStatus : 'To Do';

  if (total > 0 && completed === total) {
    nextStatus = 'Done';
  } else if (task.status === 'Done' && nextStatus === 'To Do' && total > 0) {
    nextStatus = 'In Progress';
  }

  if (task.status !== nextStatus) {
    await client.query('UPDATE todos SET status = $1 WHERE id = $2 AND user_id = $3', [nextStatus, taskId, userId]);
  }

  return nextStatus;
}

async function fetchTaskById(client, taskId, userId) {
  const task = await getTaskRow(client, taskId, userId);
  if (!task) return null;

  const subtasksResult = await client.query(
    `SELECT id, todo_id, title, completed, created_at
     FROM subtasks
     WHERE todo_id = $1
     ORDER BY created_at ASC, id ASC`,
    [taskId]
  );

  return {
    ...task,
    subtasks: subtasksResult.rows,
  };
}

async function fetchTasksForUser(client, userId, plannedDate) {
  const params = [userId];
  let dateFilter = '';

  if (plannedDate) {
    params.push(plannedDate);
    dateFilter = 'AND planned_date = $2';
  }

  const tasksResult = await client.query(
    `SELECT id, user_id, title, description, planned_date, start_time, end_time, status, created_at
     FROM todos
     WHERE user_id = $1 ${dateFilter}
     ORDER BY planned_date ASC, start_time ASC, created_at ASC`,
    params
  );

  const tasks = tasksResult.rows;

  if (tasks.length === 0) return [];

  const taskIds = tasks.map((task) => task.id);
  const subtasksResult = await client.query(
    `SELECT id, todo_id, title, completed, created_at
     FROM subtasks
     WHERE todo_id = ANY($1::int[])
     ORDER BY created_at ASC, id ASC`,
    [taskIds]
  );

  const subtasksByTaskId = subtasksResult.rows.reduce((acc, subtask) => {
    if (!acc[subtask.todo_id]) acc[subtask.todo_id] = [];
    acc[subtask.todo_id].push(subtask);
    return acc;
  }, {});

  return tasks.map((task) => ({
    ...task,
    subtasks: subtasksByTaskId[task.id] || [],
  }));
}

router.get('/', authMiddleware, async (req, res) => {
  try {
    const plannedDate = req.query.date ? String(req.query.date) : '';

    if (plannedDate && !DATE_PATTERN.test(plannedDate)) {
      return res.status(400).json({ error: 'Неверный формат даты' });
    }

    const tasks = await fetchTasksForUser(pool, req.user.id, plannedDate);
    return res.json(tasks);
  } catch (error) {
    console.error('GET TODOS ERROR:', error);
    return res.status(500).json({ error: 'Ошибка сервера' });
  }
});

router.post('/', authMiddleware, async (req, res) => {
  const { title, description, plannedDate, startTime, endTime, subtasks } = req.body;
  const errors = validateTaskPayload(
    { title, plannedDate, startTime, endTime, subtasks },
    { requireSubtasks: true }
  );

  if (errors.length > 0) {
    return res.status(400).json({ error: errors[0], details: errors });
  }

  const normalizedSubtasks = normalizeSubtasks(subtasks);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const taskResult = await client.query(
      `INSERT INTO todos (user_id, title, description, planned_date, start_time, end_time, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'To Do')
       RETURNING id`,
      [
        req.user.id,
        sanitizeText(title),
        sanitizeText(description) || null,
        plannedDate,
        startTime,
        endTime,
      ]
    );

    const taskId = taskResult.rows[0].id;

    for (const subtaskTitle of normalizedSubtasks) {
      await client.query(
        'INSERT INTO subtasks (todo_id, title, completed) VALUES ($1, $2, FALSE)',
        [taskId, subtaskTitle]
      );
    }

    await syncTaskStatus(client, taskId, req.user.id, 'To Do');
    const task = await fetchTaskById(client, taskId, req.user.id);

    await client.query('COMMIT');
    return res.status(201).json(task);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('CREATE TODO ERROR:', error);
    return res.status(500).json({ error: 'Ошибка сервера' });
  } finally {
    client.release();
  }
});

router.patch('/:id', authMiddleware, async (req, res) => {
  const taskId = Number(req.params.id);

  if (!Number.isInteger(taskId)) {
    return res.status(400).json({ error: 'Неверный идентификатор задачи' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const currentTask = await getTaskRow(client, taskId, req.user.id);
    if (!currentTask) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Задача не найдена' });
    }

    const nextTitle = req.body.title === undefined ? currentTask.title : sanitizeText(req.body.title);
    const nextDescription =
      req.body.description === undefined ? currentTask.description : sanitizeText(req.body.description) || null;
    const nextPlannedDate = req.body.plannedDate === undefined ? currentTask.planned_date : req.body.plannedDate;
    const nextStartTime = req.body.startTime === undefined ? currentTask.start_time : req.body.startTime;
    const nextEndTime = req.body.endTime === undefined ? currentTask.end_time : req.body.endTime;
    const requestedStatus =
      req.body.status === undefined ? currentTask.status : sanitizeText(req.body.status);

    const errors = validateTaskPayload(
      {
        title: nextTitle,
        plannedDate: nextPlannedDate,
        startTime: nextStartTime,
        endTime: nextEndTime,
      },
      { requireSubtasks: false }
    );

    if (requestedStatus && !ACTIVE_STATUSES.has(requestedStatus) && requestedStatus !== 'Done') {
      errors.push('Недопустимый статус задачи');
    }

    if (errors.length > 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: errors[0], details: errors });
    }

    await client.query(
      `UPDATE todos
       SET title = $1,
           description = $2,
           planned_date = $3,
           start_time = $4,
           end_time = $5
       WHERE id = $6 AND user_id = $7`,
      [nextTitle, nextDescription, nextPlannedDate, nextStartTime, nextEndTime, taskId, req.user.id]
    );

    const fallbackStatus = ACTIVE_STATUSES.has(requestedStatus) ? requestedStatus : 'In Progress';
    await syncTaskStatus(client, taskId, req.user.id, fallbackStatus);

    const task = await fetchTaskById(client, taskId, req.user.id);
    await client.query('COMMIT');
    return res.json(task);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('UPDATE TODO ERROR:', error);
    return res.status(500).json({ error: 'Ошибка сервера' });
  } finally {
    client.release();
  }
});

router.delete('/:id', authMiddleware, async (req, res) => {
  const taskId = Number(req.params.id);

  if (!Number.isInteger(taskId)) {
    return res.status(400).json({ error: 'Неверный идентификатор задачи' });
  }

  try {
    const result = await pool.query('DELETE FROM todos WHERE id = $1 AND user_id = $2 RETURNING id', [
      taskId,
      req.user.id,
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Задача не найдена' });
    }

    return res.json({ message: 'Задача удалена' });
  } catch (error) {
    console.error('DELETE TODO ERROR:', error);
    return res.status(500).json({ error: 'Ошибка сервера' });
  }
});

router.post('/:id/subtasks', authMiddleware, async (req, res) => {
  const taskId = Number(req.params.id);
  const title = sanitizeText(req.body.title);

  if (!Number.isInteger(taskId)) {
    return res.status(400).json({ error: 'Неверный идентификатор задачи' });
  }

  if (!title) {
    return res.status(400).json({ error: 'Название подзадачи обязательно' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const task = await getTaskRow(client, taskId, req.user.id);
    if (!task) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Задача не найдена' });
    }

    await client.query('INSERT INTO subtasks (todo_id, title, completed) VALUES ($1, $2, FALSE)', [taskId, title]);

    const fallbackStatus = task.status === 'To Do' ? 'To Do' : 'In Progress';
    await syncTaskStatus(client, taskId, req.user.id, fallbackStatus);

    const updatedTask = await fetchTaskById(client, taskId, req.user.id);
    await client.query('COMMIT');
    return res.status(201).json(updatedTask);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('CREATE SUBTASK ERROR:', error);
    return res.status(500).json({ error: 'Ошибка сервера' });
  } finally {
    client.release();
  }
});

router.patch('/:taskId/subtasks/:subtaskId', authMiddleware, async (req, res) => {
  const taskId = Number(req.params.taskId);
  const subtaskId = Number(req.params.subtaskId);

  if (!Number.isInteger(taskId) || !Number.isInteger(subtaskId)) {
    return res.status(400).json({ error: 'Неверный идентификатор подзадачи' });
  }

  const title = req.body.title === undefined ? undefined : sanitizeText(req.body.title);
  const completed = req.body.completed;

  if (title !== undefined && !title) {
    return res.status(400).json({ error: 'Название подзадачи обязательно' });
  }

  if (completed !== undefined && typeof completed !== 'boolean') {
    return res.status(400).json({ error: 'completed должен быть булевым значением' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const task = await getTaskRow(client, taskId, req.user.id);
    if (!task) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Задача не найдена' });
    }

    const subtaskResult = await client.query(
      `SELECT s.id
       FROM subtasks s
       JOIN todos t ON t.id = s.todo_id
       WHERE s.id = $1 AND s.todo_id = $2 AND t.user_id = $3`,
      [subtaskId, taskId, req.user.id]
    );

    if (subtaskResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Подзадача не найдена' });
    }

    const fields = [];
    const values = [];
    let index = 1;

    if (title !== undefined) {
      fields.push(`title = $${index++}`);
      values.push(title);
    }

    if (completed !== undefined) {
      fields.push(`completed = $${index++}`);
      values.push(completed);
    }

    if (fields.length > 0) {
      values.push(subtaskId);
      await client.query(`UPDATE subtasks SET ${fields.join(', ')} WHERE id = $${index}`, values);
    }

    const fallbackStatus = task.status === 'To Do' ? 'To Do' : 'In Progress';
    await syncTaskStatus(client, taskId, req.user.id, fallbackStatus);

    const updatedTask = await fetchTaskById(client, taskId, req.user.id);
    await client.query('COMMIT');
    return res.json(updatedTask);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('UPDATE SUBTASK ERROR:', error);
    return res.status(500).json({ error: 'Ошибка сервера' });
  } finally {
    client.release();
  }
});

router.delete('/:taskId/subtasks/:subtaskId', authMiddleware, async (req, res) => {
  const taskId = Number(req.params.taskId);
  const subtaskId = Number(req.params.subtaskId);

  if (!Number.isInteger(taskId) || !Number.isInteger(subtaskId)) {
    return res.status(400).json({ error: 'Неверный идентификатор подзадачи' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const task = await getTaskRow(client, taskId, req.user.id);
    if (!task) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Задача не найдена' });
    }

    const subtaskCountResult = await client.query('SELECT COUNT(*)::int AS count FROM subtasks WHERE todo_id = $1', [
      taskId,
    ]);

    if (subtaskCountResult.rows[0].count <= 1) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'У задачи должна остаться хотя бы одна подзадача' });
    }

    const deleteResult = await client.query(
      `DELETE FROM subtasks s
       USING todos t
       WHERE s.id = $1 AND s.todo_id = $2 AND t.id = s.todo_id AND t.user_id = $3
       RETURNING s.id`,
      [subtaskId, taskId, req.user.id]
    );

    if (deleteResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Подзадача не найдена' });
    }

    const fallbackStatus = task.status === 'To Do' ? 'To Do' : 'In Progress';
    await syncTaskStatus(client, taskId, req.user.id, fallbackStatus);

    const updatedTask = await fetchTaskById(client, taskId, req.user.id);
    await client.query('COMMIT');
    return res.json(updatedTask);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('DELETE SUBTASK ERROR:', error);
    return res.status(500).json({ error: 'Ошибка сервера' });
  } finally {
    client.release();
  }
});

export default router;
