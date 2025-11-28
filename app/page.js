import TaskForm from '@/components/task-form'
import { ensureSchema, pool } from '@/lib/db'
import { TASKS, formatPoints, findTaskByCode } from '@/lib/tasks'

export const dynamic = 'force-dynamic'

async function getLeaderboard() {
  await ensureSchema()
  const result = await pool.query(`
    SELECT h.id,
           h.name,
           COALESCE(SUM(l.points), 0) AS total_points,
           COUNT(l.id) AS task_count
    FROM housemates h
    LEFT JOIN task_logs l ON l.housemate_id = h.id
    GROUP BY h.id
    ORDER BY total_points DESC, h.name ASC
  `)

  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    points: Number(row.total_points ?? 0),
    tasks: Number(row.task_count ?? 0),
  }))
}

async function getRecentLogs() {
  await ensureSchema()
  const result = await pool.query(
    `
      SELECT l.id,
             h.name,
             l.task_code,
             l.points,
             l.created_at
      FROM task_logs l
      JOIN housemates h ON h.id = l.housemate_id
      ORDER BY l.created_at DESC
      LIMIT 8
    `
  )

  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    taskCode: row.task_code,
    taskLabel: findTaskByCode(row.task_code)?.label ?? row.task_code,
    points: Number(row.points ?? 0),
    createdAt: row.created_at,
  }))
}

export default async function Home() {
  const [leaderboard, recentLogs] = await Promise.all([
    getLeaderboard(),
    getRecentLogs(),
  ])

  const existingNames = leaderboard.map((entry) => entry.name)

  return (
    <div className='min-h-screen bg-slate-50 py-12'>
      <div className='mx-auto flex w-full max-w-6xl flex-col gap-10 px-4'>
        <header className='space-y-3'>
          <p className='text-sm uppercase tracking-[0.3em] text-blue-600'>
            Room chore tracker
          </p>
          <h1 className='text-4xl font-semibold text-slate-900'>
            Keep the room tidy and reward every task.
          </h1>
          <p className='text-base text-slate-600'>
            Log chores, share the load, and see who is leading the scoreboard.
            All entries are stored in your local Postgres database — no logins
            or accounts required.
          </p>
        </header>

        <section className='grid gap-6 lg:grid-cols-[1fr_1fr]'>
          <TaskForm tasks={TASKS} existingNames={existingNames} />
          <div className='rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm shadow-zinc-200/60'>
            <h2 className='text-lg font-semibold text-zinc-900'>
              Task catalog
            </h2>
            <p className='text-sm text-zinc-500'>
              Tap a card to review the points.
            </p>
            <div className='mt-4 grid gap-4 sm:grid-cols-2'>
              {TASKS.map((task) => (
                <div
                  key={task.code}
                  className='rounded-2xl border border-zinc-100 bg-slate-50/80 p-4'>
                  <div className='flex items-baseline justify-between'>
                    <p className='text-base font-medium text-slate-900'>
                      {task.label}
                    </p>
                    <span className='text-sm font-semibold text-blue-600'>
                      +{formatPoints(task.points)} pts
                    </span>
                  </div>
                  <p className='mt-1 text-sm text-slate-500'>{task.details}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className='grid gap-6 md:grid-cols-[2fr_1fr]'>
          <div className='rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm shadow-zinc-200/60'>
            <div className='flex items-center justify-between'>
              <div>
                <h2 className='text-lg font-semibold text-slate-900'>
                  Leaderboard
                </h2>
                <p className='text-sm text-slate-500'>
                  Total points across every chore.
                </p>
              </div>
            </div>
            {leaderboard.length === 0 ? (
              <p className='mt-8 text-sm text-slate-500'>
                Nobody has logged a task yet. Be the first!
              </p>
            ) : (
              <div className='mt-6 overflow-x-auto'>
                <table className='min-w-full text-left text-sm'>
                  <thead>
                    <tr className='text-xs uppercase tracking-wide text-slate-500'>
                      <th className='pb-3'>Rank</th>
                      <th className='pb-3'>Name</th>
                      <th className='pb-3 text-right'>Points</th>
                      <th className='pb-3 text-right'>Tasks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leaderboard.map((entry, index) => (
                      <tr
                        key={entry.id}
                        className='border-t border-slate-100 text-slate-800'>
                        <td className='py-3 text-slate-500'>{index + 1}</td>
                        <td className='py-3 font-medium'>{entry.name}</td>
                        <td className='py-3 text-right font-semibold text-slate-900'>
                          {formatPoints(entry.points)}
                        </td>
                        <td className='py-3 text-right text-slate-500'>
                          {entry.tasks}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className='rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm shadow-zinc-200/60'>
            <div className='flex items-center justify-between'>
              <div>
                <h2 className='text-lg font-semibold text-slate-900'>
                  Recent activity
                </h2>
                <p className='text-sm text-slate-500'>Latest 8 submissions.</p>
              </div>
            </div>
            {recentLogs.length === 0 ? (
              <p className='mt-8 text-sm text-slate-500'>
                Task history will show up here.
              </p>
            ) : (
              <ul className='mt-6 space-y-4'>
                {recentLogs.map((log) => (
                  <li
                    key={log.id}
                    className='rounded-xl border border-slate-100 p-3'>
                    <div className='flex items-center justify-between text-sm'>
                      <p className='font-medium text-slate-900'>{log.name}</p>
                      <span className='text-xs text-slate-500'>
                        {formatTimestamp(log.createdAt)}
                      </span>
                    </div>
                    <div className='mt-1 flex items-center justify-between'>
                      <p className='text-sm text-slate-600'>{log.taskLabel}</p>
                      <span className='text-sm font-semibold text-blue-600'>
                        +{formatPoints(log.points)} pts
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

function formatTimestamp(value) {
  const date = new Date(value)
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}
