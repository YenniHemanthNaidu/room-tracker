## Room Task Tracker

Log each shared chore, award the right amount of points, and view a running
leaderboard for every roommate. The UI is built with the Next.js App Router,
Tailwind CSS (v4), and server actions that write directly to a local Postgres
database.

### Features

- Predefined list of kitchen and cleaning tasks with fractional point values
- Roommate management: add new roommates or remove inactive ones from the UI
- Live leaderboard that aggregates total points and completion counts
- Recent activity feed for auditing the last eight submissions
- Automatic Postgres schema creation (tables are created on first run)

### Requirements

- Node.js 18+
- Local Postgres instance (tested with Postgres 15)

### Setup

1. Copy the environment template and set your database string:

   ```bash
   cp .env.example .env
   # Update DATABASE_URL, e.g.
   # postgresql://postgres:postgres@localhost:5432/roomtracker
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Start the dev server:

   ```bash
   npm run dev
   ```

4. Open http://localhost:3000 and start logging tasks.

> The first run will automatically create three tables:
> `housemates` (roommate roster with active/inactive status),
> `task_logs` (individual chore entries with timestamps and points), and
> `task_beneficiaries` (service recipients and split point shares).

### Database Notes

- All queries use the `pg` driver with pooled connections.
- Schema creation happens via `ensureSchema()` before any read/write.
- To inspect the data manually:

  ```sql
  SELECT * FROM housemates;
  SELECT * FROM task_logs ORDER BY created_at DESC;
  ```

### Production

- Set `DATABASE_URL` to a managed Postgres instance.
- Tailwind is already configured; run `npm run build` then `npm start`.
