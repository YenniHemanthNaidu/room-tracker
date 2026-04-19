import Link from 'next/link'
import { ensureSchema, pool } from '@/lib/db'
import { formatPoints, findTaskByCode } from '@/lib/tasks'

export const dynamic = 'force-dynamic'
const LEDGER_PAGE_SIZE = 50

async function getActiveHousemates() {
  await ensureSchema()
  const result = await pool.query(
    `
      SELECT name
      FROM housemates
      WHERE active = TRUE
      ORDER BY name ASC
    `
  )

  return result.rows.map((row) => row.name)
}

async function getInvolvementLedger(name, page) {
  if (!name) {
    return {
      entries: [],
      totalCount: 0,
      totalPages: 0,
      page: 1,
    }
  }

  await ensureSchema()
  const safePage = Number.isFinite(page) && page > 0 ? page : 1

  const baseCte = `
    WITH involvement AS (
      SELECT l.id AS task_log_id,
             l.task_code,
             l.remarks,
             l.created_at,
             h.name AS added_by,
             'provided'::TEXT AS entry_type,
             l.points::NUMERIC AS amount
      FROM task_logs l
      JOIN housemates h ON h.id = l.housemate_id
      WHERE h.name = $1

      UNION ALL

      SELECT l.id AS task_log_id,
             l.task_code,
             l.remarks,
             l.created_at,
             h.name AS added_by,
             'received'::TEXT AS entry_type,
             (b.share * -1)::NUMERIC AS amount
      FROM task_beneficiaries b
      JOIN task_logs l ON l.id = b.task_log_id
      JOIN housemates h ON h.id = l.housemate_id
      WHERE b.name = $1
    )
  `

  const totalResult = await pool.query(
    `
      ${baseCte}
      SELECT COUNT(*) AS total_count
      FROM involvement
    `,
    [name]
  )
  const totalCount = Number(totalResult.rows[0]?.total_count ?? 0)
  const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / LEDGER_PAGE_SIZE)

  const boundedPage = totalPages > 0 ? Math.min(safePage, totalPages) : 1
  const boundedOffset = (boundedPage - 1) * LEDGER_PAGE_SIZE

  const result = await pool.query(
    `
      ${baseCte}
      SELECT task_log_id,
             task_code,
             remarks,
             created_at,
             added_by,
             entry_type,
             amount
      FROM involvement
      ORDER BY created_at DESC, task_log_id DESC, entry_type ASC
      LIMIT $2
      OFFSET $3
    `,
    [name, LEDGER_PAGE_SIZE, boundedOffset]
  )

  return {
    entries: result.rows.map((row) => ({
      id: `${row.task_log_id}-${row.entry_type}`,
      taskCode: row.task_code,
      taskLabel: findTaskByCode(row.task_code)?.label ?? row.task_code,
      remarks: row.remarks ?? '',
      createdAt: row.created_at,
      addedBy: row.added_by,
      entryType: row.entry_type,
      amount: Number(row.amount ?? 0),
    })),
    totalCount,
    totalPages,
    page: boundedPage,
  }
}

function getQueryValue(value) {
  if (Array.isArray(value)) {
    return value[0] ?? ''
  }
  return value ?? ''
}

function buildLedgerHref(name, page) {
  const params = new URLSearchParams()
  if (name) {
    params.set('involved', name)
    params.set('ledgerPage', String(page))
  }
  const query = params.toString()
  return query ? `/involvement?${query}` : '/involvement'
}

export default async function InvolvementPage({ searchParams }) {
  const params = (await searchParams) ?? {}
  const selectedRoommateRaw = getQueryValue(params.involved)
  const requestedPage = Number.parseInt(getQueryValue(params.ledgerPage), 10)

  const housemates = await getActiveHousemates()
  const selectedRoommate = housemates.includes(selectedRoommateRaw)
    ? selectedRoommateRaw
    : (housemates[0] ?? '')
  const currentLedgerPage = Number.isFinite(requestedPage) && requestedPage > 0
    ? requestedPage
    : 1
  const ledger = await getInvolvementLedger(selectedRoommate, currentLedgerPage)

  return (
    <div className='min-h-screen bg-slate-50 py-12'>
      <div className='mx-auto flex w-full max-w-6xl flex-col gap-8 px-4'>
        <div className='flex items-center justify-between'>
          <div>
            <p className='text-sm uppercase tracking-[0.3em] text-blue-600'>
              Room chore tracker
            </p>
            <h1 className='mt-2 text-3xl font-semibold text-slate-900'>
              Involvement ledger
            </h1>
          </div>
          <Link
            href='/'
            className='rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50'>
            Back to dashboard
          </Link>
        </div>

        <section className='rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm shadow-zinc-200/60'>
          <div className='flex flex-wrap items-end justify-between gap-3'>
            <div>
              <p className='text-sm text-slate-500'>
                All related tasks with + / - points and who added each task.
              </p>
            </div>
            <form className='flex items-center gap-2' method='get'>
              <label htmlFor='involved' className='text-sm text-slate-600'>
                Roommate
              </label>
              <select
                id='involved'
                name='involved'
                defaultValue={selectedRoommate}
                className='rounded-xl border border-zinc-200 px-3 py-2 text-sm text-slate-900 outline-none ring-2 ring-transparent transition focus:border-blue-500 focus:ring-blue-100'>
                {housemates.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
              <input type='hidden' name='ledgerPage' value='1' />
              <button
                type='submit'
                className='rounded-xl bg-blue-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-blue-500'>
                View
              </button>
            </form>
          </div>

          {ledger.entries.length === 0 ? (
            <p className='mt-6 text-sm text-slate-500'>
              No related tasks found for {selectedRoommate || 'this roommate'}.
            </p>
          ) : (
            <>
              <div className='mt-6 overflow-x-auto'>
                <table className='min-w-full text-left text-sm'>
                  <thead>
                    <tr className='text-xs uppercase tracking-wide text-slate-500'>
                      <th className='pb-3'>Time</th>
                      <th className='pb-3'>Task</th>
                      <th className='pb-3'>Added by</th>
                      <th className='pb-3'>Type</th>
                      <th className='pb-3 text-right'>Points</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledger.entries.map((entry) => (
                      <tr key={entry.id} className='border-t border-slate-100'>
                        <td className='py-3 text-slate-500'>
                          {formatTimestamp(entry.createdAt)}
                        </td>
                        <td className='py-3 text-slate-700'>
                          <p className='font-medium text-slate-900'>{entry.taskLabel}</p>
                          {entry.remarks && (
                            <p className='text-xs text-slate-500'>Note: {entry.remarks}</p>
                          )}
                        </td>
                        <td className='py-3 text-slate-700'>{entry.addedBy}</td>
                        <td className='py-3 text-slate-500'>
                          {entry.entryType === 'provided' ? 'Provided' : 'Received'}
                        </td>
                        <td
                          className={`py-3 text-right font-semibold ${
                            entry.amount >= 0 ? 'text-green-600' : 'text-red-600'
                          }`}>
                          {entry.amount >= 0 ? '+' : ''}
                          {formatPoints(entry.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className='mt-4 flex items-center justify-between text-sm'>
                <p className='text-slate-500'>
                  Showing page {ledger.page} of {ledger.totalPages || 1} (
                  {ledger.totalCount} entries)
                </p>
                <div className='flex items-center gap-2'>
                  {ledger.page > 1 ? (
                    <Link
                      href={buildLedgerHref(selectedRoommate, ledger.page - 1)}
                      className='rounded-lg border border-slate-200 px-3 py-1.5 text-slate-700 hover:bg-slate-50'>
                      Previous
                    </Link>
                  ) : (
                    <span className='rounded-lg border border-slate-100 px-3 py-1.5 text-slate-300'>
                      Previous
                    </span>
                  )}
                  {ledger.page < ledger.totalPages ? (
                    <Link
                      href={buildLedgerHref(selectedRoommate, ledger.page + 1)}
                      className='rounded-lg border border-slate-200 px-3 py-1.5 text-slate-700 hover:bg-slate-50'>
                      Next
                    </Link>
                  ) : (
                    <span className='rounded-lg border border-slate-100 px-3 py-1.5 text-slate-300'>
                      Next
                    </span>
                  )}
                </div>
              </div>
            </>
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
