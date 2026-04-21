BEGIN;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS username VARCHAR(100),
  ADD COLUMN IF NOT EXISTS avatar VARCHAR(255);

UPDATE users
SET username = CONCAT(
  SPLIT_PART(email, '@', 1),
  '_',
  id
)
WHERE username IS NULL OR BTRIM(username) = '';

ALTER TABLE users
  ALTER COLUMN username SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'users_username_key'
  ) THEN
    ALTER TABLE users
      ADD CONSTRAINT users_username_key UNIQUE (username);
  END IF;
END $$;

ALTER TABLE todos
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS planned_date DATE,
  ADD COLUMN IF NOT EXISTS start_time TIME,
  ADD COLUMN IF NOT EXISTS end_time TIME,
  ADD COLUMN IF NOT EXISTS status VARCHAR(20),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT NOW();

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'todos' AND column_name = 'due_date'
  ) THEN
    EXECUTE '
      UPDATE todos
      SET planned_date = COALESCE(planned_date, due_date::date)
      WHERE planned_date IS NULL
    ';
  END IF;
END $$;

UPDATE todos
SET planned_date = COALESCE(planned_date, created_at::date, CURRENT_DATE)
WHERE planned_date IS NULL;

UPDATE todos
SET start_time = COALESCE(start_time, TIME '09:00')
WHERE start_time IS NULL;

UPDATE todos
SET end_time = COALESCE(end_time, TIME '10:00')
WHERE end_time IS NULL;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'todos' AND column_name = 'completed'
  ) THEN
    EXECUTE '
      UPDATE todos
      SET status = CASE
        WHEN completed = TRUE THEN ''Done''
        ELSE ''To Do''
      END
      WHERE status IS NULL
    ';
  END IF;
END $$;

UPDATE todos
SET status = COALESCE(status, 'To Do')
WHERE status IS NULL;

ALTER TABLE todos
  ALTER COLUMN planned_date SET NOT NULL,
  ALTER COLUMN start_time SET NOT NULL,
  ALTER COLUMN end_time SET NOT NULL,
  ALTER COLUMN status SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'todos_status_check'
  ) THEN
    ALTER TABLE todos
      ADD CONSTRAINT todos_status_check
      CHECK (status IN ('To Do', 'In Progress', 'Done'));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'todos_time_order_check'
  ) THEN
    ALTER TABLE todos
      ADD CONSTRAINT todos_time_order_check
      CHECK (start_time < end_time);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS subtasks (
  id SERIAL PRIMARY KEY,
  todo_id INTEGER NOT NULL REFERENCES todos(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

INSERT INTO subtasks (todo_id, title, completed)
SELECT t.id,
       'Основная подзадача',
       CASE WHEN t.status = 'Done' THEN TRUE ELSE FALSE END
FROM todos t
WHERE NOT EXISTS (
  SELECT 1
  FROM subtasks s
  WHERE s.todo_id = t.id
);

CREATE INDEX IF NOT EXISTS idx_todos_user_date_time ON todos(user_id, planned_date, start_time);
CREATE INDEX IF NOT EXISTS idx_subtasks_todo_id ON subtasks(todo_id);

COMMIT;
