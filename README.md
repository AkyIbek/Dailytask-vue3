# DailyTask

DailyTask is a web app for planning your day with:
- authentication
- tasks with start and end time
- subtasks
- progress tracking
- calendar view
- light and dark themes

This guide is written for beginners and shows how to run the project from scratch.

## 1. What you need

Install these tools first:
- Node.js 20+
- npm
- PostgreSQL 14+ with `psql`

Check that everything is installed:

```bash
node -v
npm -v
psql --version
```

## 2. Project structure

- `frontend` - Vue app
- `backend` - Express API
- `backend/db/database.sql` - schema for a clean database
- `backend/db/migrations/001_dailytask_migration.sql` - migration for an existing older database

## 3. Install dependencies

From the project root:

```bash
cd /Applications/vue3-todolist
npm install
cd backend && npm install
cd ../frontend && npm install
```

If `npm install` in the root is not needed on your machine, the important folders are still:
- `backend`
- `frontend`

## 4. Create the database

Open PostgreSQL and create a database:

```bash
psql -U postgres
```

Inside `psql`:

```sql
CREATE DATABASE dailytask;
\q
```

If your PostgreSQL user is not `postgres`, use your own username.

## 5. Fill the backend `.env`

Create a real `.env` file from the example:

```bash
cd /Applications/vue3-todolist/backend
cp .env.example .env
```

Open `backend/.env` and fill in your values:

```env
PORT=3000
SERVER_URL=http://localhost:3000

DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_postgres_password
DB_NAME=dailytask

JWT_SECRET=replace_with_your_long_random_secret

HF_TOKEN=your_huggingface_router_token
```

What each value means:
- `PORT` - backend port
- `SERVER_URL` - backend public URL used for avatar links
- `DB_HOST` - PostgreSQL host
- `DB_PORT` - PostgreSQL port
- `DB_USER` - PostgreSQL username
- `DB_PASSWORD` - PostgreSQL password
- `DB_NAME` - database name
- `JWT_SECRET` - secret for login tokens
- `HF_TOKEN` - optional, only needed if you want the AI route to work

## 6. Create tables

For a clean new database:

```bash
psql -U postgres -d dailytask -f /Applications/vue3-todolist/backend/db/database.sql
```

If your PostgreSQL user is different, replace `postgres` with your username.

If this project already has old data and you need to upgrade it instead of recreating tables, use:

```bash
psql -U postgres -d dailytask -f /Applications/vue3-todolist/backend/db/migrations/001_dailytask_migration.sql
```

Important:
- `database.sql` resets tables for a fresh setup
- the migration is for an old existing database
- do not run both unless you know why

## 7. Start the backend

In one terminal:

```bash
cd /Applications/vue3-todolist/backend
npm run dev
```

If everything is correct, the API should run on:

```text
http://localhost:3000
```

## 8. Start the frontend

In a second terminal:

```bash
cd /Applications/vue3-todolist/frontend
npm run dev
```

Vite will show the frontend URL in the terminal, usually:

```text
http://localhost:5173
```

Open that address in the browser.

## 9. First launch flow

After both parts are running:
1. Open the frontend in the browser
2. Create an account on the signup page
3. Log in
4. Create a task with time and subtasks
5. Open Calendar and Settings to make sure everything works

## 10. Useful commands

Backend:

```bash
cd /Applications/vue3-todolist/backend
npm run dev
npm run start
```

Frontend:

```bash
cd /Applications/vue3-todolist/frontend
npm run dev
npm run build
```

## 11. If something does not work

### Database connection error

Check:
- PostgreSQL is running
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` are correct
- the database really exists

### Frontend opens but API does not work

Check:
- backend is running on `http://localhost:3000`
- frontend uses `frontend/src/services/api.js`
- no other app is already using port `3000`

### Login or signup fails

Check:
- tables were created successfully
- `JWT_SECRET` exists in `backend/.env`
- backend terminal does not show SQL or auth errors

## 12. Quick start version

If you already have PostgreSQL installed, the shortest path is:

```bash
cd /Applications/vue3-todolist/backend
cp .env.example .env
```

Fill `.env`, then:

```bash
psql -U postgres -d dailytask -f /Applications/vue3-todolist/backend/db/database.sql
cd /Applications/vue3-todolist/backend && npm install && npm run dev
cd /Applications/vue3-todolist/frontend && npm install && npm run dev
```

## 13. Files you will edit most often

- [README.md](/Applications/vue3-todolist/README.md:1)
- [backend/.env.example](/Applications/vue3-todolist/backend/.env.example:1)
- [backend/db/database.sql](/Applications/vue3-todolist/backend/db/database.sql:1)
- [backend/db/migrations/001_dailytask_migration.sql](/Applications/vue3-todolist/backend/db/migrations/001_dailytask_migration.sql:1)
- [frontend/src/services/api.js](/Applications/vue3-todolist/frontend/src/services/api.js:1)
