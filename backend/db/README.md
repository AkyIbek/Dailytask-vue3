# Database Notes

`database.sql` describes the fresh DailyTask schema for a clean database.

If you already have data, use the migration below instead of recreating tables:

```sql
\i backend/db/migrations/001_dailytask_migration.sql
```

What the migration does:
- adds `username` and `avatar` to `users` when needed
- expands `todos` to the DailyTask shape
- maps old `completed` values into `status`
- backfills date and time defaults for older tasks
- creates the `subtasks` table
- creates one default subtask for every existing task that has none
