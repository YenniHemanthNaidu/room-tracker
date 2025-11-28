import TaskForm from '@/components/task-form'
import { ensureSchema, pool } from '@/lib/db'
import { HOUSEMATES } from '@/lib/housemates'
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

async function getServiceLeaderboard() {
  await ensureSchema()
  const result = await pool.query(`
    SELECT b.name,
           COUNT(b.id) AS benefit_count,
           COALESCE(SUM(b.share), 0) AS total_points
    FROM task_beneficiaries b
    GROUP BY b.name
    ORDER BY total_points DESC, b.name ASC
  `)

  return result.rows.map((row) => ({
    name: row.name,
    services: Number(row.benefit_count ?? 0),
    points: Number(row.total_points ?? 0),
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
  const [leaderboard, serviceBoard, recentLogs] = await Promise.all([
    getLeaderboard(),
    getServiceLeaderboard(),
    getRecentLogs(),
  ])
  const netService = computeNetServicePoints(leaderboard, serviceBoard)

  return (
    <div className='min-h-screen bg-slate-50 py-12'>
      <div className='mx-auto flex w-full max-w-6xl flex-col gap-10 px-4'>
        <header className='space-y-6'>
          <p className='text-sm uppercase tracking-[0.3em] text-blue-600'>
            Room chore tracker
          </p>
          <h1 className='text-4xl font-semibold text-slate-900'>
            Keep the room tidy and reward every task.
          </h1>
          <p className='text-base text-slate-600'>
            Use the dropdown to pick your name, log chores as soon as you finish
            them, and compare total points on the shared leaderboard.
          </p>
        </header>

        <div className='grid gap-6 lg:grid-cols-[2fr_1fr]'>
          <TaskForm tasks={TASKS} housemates={HOUSEMATES} />
          <div className='flex flex-col gap-6'>
            <div className='rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm shadow-zinc-200/60'>
              <div className='flex items-center justify-between'>
                <div>
                  <h2 className='text-lg font-semibold text-slate-900'>
                    Service provided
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
                        <th className='pb-3'>Roommate</th>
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
                    Service received
                  </h2>
                  <p className='text-sm text-slate-500'>
                    Who benefited from the most chores.
                  </p>
                </div>
              </div>
              {serviceBoard.length === 0 ? (
                <p className='mt-8 text-sm text-slate-500'>
                  Nobody has received a service yet.
                </p>
              ) : (
                <div className='mt-6 space-y-3 text-sm'>
                  {serviceBoard.map((entry, index) => (
                    <div
                      key={entry.name}
                      className='flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-slate-900'>
                      <div className='flex items-center gap-3'>
                        <span className='text-xs font-semibold text-slate-500'>
                          #{index + 1}
                        </span>
                        <span className='font-medium'>{entry.name}</span>
                      </div>
                      <div className='text-right'>
                        <p className='text-slate-900 font-semibold'>
                          {entry.services} service
                          {entry.services === 1 ? '' : 's'}
                        </p>
                        <p className='text-xs text-slate-500'>
                          {formatPoints(entry.points)} pts
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className='rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm shadow-zinc-200/60'>
              <div className='flex items-center justify-between'>
                <div>
                  <h2 className='text-lg font-semibold text-slate-900'>
                    Net service balance
                  </h2>
                  <p className='text-sm text-slate-500'>
                    Provided minus received points per roommate.
                  </p>
                </div>
              </div>
              {netService.length === 0 ? (
                <p className='mt-8 text-sm text-slate-500'>
                  Net balance will appear after services are logged.
                </p>
              ) : (
                <div className='mt-6 overflow-x-auto'>
                  <table className='min-w-full text-left text-sm'>
                    <thead>
                      <tr className='text-xs uppercase tracking-wide text-slate-500'>
                        <th className='pb-3'>Roommate</th>
                        <th className='pb-3 text-right'>Net points</th>
                      </tr>
                    </thead>
                    <tbody>
                      {netService.map((entry) => (
                        <tr
                          key={entry.name}
                          className='border-t border-slate-100 text-slate-800'>
                          <td className='py-3 font-medium'>{entry.name}</td>
                          <td
                            className={`py-3 text-right font-semibold ${
                              entry.netPoints > 0
                                ? 'text-green-600'
                                : entry.netPoints < 0
                                ? 'text-red-600'
                                : 'text-slate-500'
                            }`}>
                            {entry.netPoints > 0 ? '+' : ''}
                            {formatPoints(entry.netPoints)} pts
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>

        <section className='rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm shadow-zinc-200/60'>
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

function computeNetServicePoints(leaderboard, serviceBoard) {
  const balance = new Map()

  leaderboard.forEach((entry) => {
    balance.set(entry.name, {
      provided: entry.points,
      received: 0,
    })
  })

  serviceBoard.forEach((entry) => {
    const existing = balance.get(entry.name) ?? { provided: 0, received: 0 }
    balance.set(entry.name, {
      provided: existing.provided,
      received: entry.points,
    })
  })

  return Array.from(balance.entries())
    .map(([name, value]) => ({
      name,
      netPoints: Number(value.provided - value.received),
    }))
    .sort((a, b) => {
      if (b.netPoints === a.netPoints) {
        return a.name.localeCompare(b.name)
      }
      return b.netPoints - a.netPoints
    })
}
