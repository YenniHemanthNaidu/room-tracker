'use client'

import { useActionState, useEffect, useMemo, useRef, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { recordTask } from '@/app/actions'
import { formatPoints } from '@/lib/tasks'

const initialState = { error: '', success: '' }

export default function TaskForm({ tasks, housemates }) {
  const formRef = useRef(null)
  const [state, formAction] = useActionState(recordTask, initialState)

  const initialCounts = useMemo(
    () => Object.fromEntries(tasks.map((task) => [task.code, 0])),
    [tasks]
  )
  const [taskCounts, setTaskCounts] = useState(initialCounts)
  const [beneficiaries, setBeneficiaries] = useState([...housemates])
  const [selectedName, setSelectedName] = useState('')

  useEffect(() => {
    setTaskCounts(initialCounts)
  }, [initialCounts])

  useEffect(() => {
    setBeneficiaries([...housemates])
  }, [housemates])

  useEffect(() => {
    if (state?.success && formRef.current) {
      formRef.current.reset()
      setTaskCounts(initialCounts)
      setBeneficiaries([...housemates])
      setSelectedName('')
    }
  }, [state?.success, initialCounts, housemates])

  const selectionPayload = useMemo(
    () =>
      JSON.stringify(
        Object.entries(taskCounts)
          .filter(([, count]) => count > 0)
          .map(([code, count]) => ({
            code,
            count,
            beneficiaries: beneficiaries.length ? beneficiaries : housemates,
          }))
      ),
    [taskCounts, beneficiaries, housemates]
  )

  const totalTasks = useMemo(
    () =>
      Object.values(taskCounts).reduce(
        (sum, count) => sum + Number(count ?? 0),
        0
      ),
    [taskCounts]
  )

  const totalPoints = useMemo(() => {
    return tasks.reduce(
      (sum, task) => sum + task.points * (taskCounts[task.code] ?? 0),
      0
    )
  }, [taskCounts, tasks])

  function adjustTask(code, delta) {
    setTaskCounts((prev) => {
      const nextValue = Math.max(0, (prev[code] ?? 0) + delta)
      return { ...prev, [code]: nextValue }
    })
  }

  function toggleBeneficiary(roommate) {
    setBeneficiaries((prev) => {
      const hasRoommate = prev.includes(roommate)
      if (hasRoommate && prev.length === 1) {
        return prev
      }
      if (hasRoommate) {
        return prev.filter((name) => name !== roommate)
      }
      return [...prev, roommate]
    })
  }

  return (
    <form
      ref={formRef}
      action={formAction}
      className='rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm shadow-zinc-200/60'>
      <input type='hidden' name='taskSelection' value={selectionPayload} />
      <div className='space-y-6'>
        <div>
          <h2 className='text-lg font-semibold text-zinc-900'>
            Log multiple chores
          </h2>
          <p className='text-sm text-zinc-500'>
            Choose your name, tap + on every task you finished, and save once to
            add everything at the same time.
          </p>
          {housemates.length === 0 && (
            <p className='mt-2 text-sm text-amber-700'>
              Add at least one roommate before logging chores.
            </p>
          )}
        </div>

        <div className='space-y-2'>
          <label
            className='text-sm font-medium text-zinc-800'
            htmlFor='housemateName'>
            Roommate
          </label>
          <select
            id='housemateName'
            name='housemateName'
            required
            disabled={housemates.length === 0}
            value={selectedName}
            onChange={(event) => setSelectedName(event.target.value)}
            className={`w-full rounded-xl border border-zinc-200 px-3 py-2 text-base outline-none ring-2 ring-transparent transition focus:border-blue-500 focus:ring-blue-100 ${
              selectedName ? 'text-slate-900' : 'text-slate-400'
            }`}>
            <option value='' disabled>
              {housemates.length === 0
                ? 'No roommates available'
                : 'Choose your name'}
            </option>
            {housemates.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className='space-y-2'>
          <label className='text-sm font-medium text-zinc-800' htmlFor='remarks'>
            Remarks (optional)
          </label>
          <textarea
            id='remarks'
            name='remarks'
            maxLength={300}
            rows={2}
            placeholder='Add a short note for this task session'
            className='w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm text-slate-900 outline-none ring-2 ring-transparent transition focus:border-blue-500 focus:ring-blue-100'
          />
        </div>

        <div className='space-y-3'>
          <p className='text-sm font-medium text-zinc-800'>Tasks</p>
          <div className='grid gap-4 sm:grid-cols-2'>
            {tasks.map((task) => (
              <div
                key={task.code}
                className='rounded-2xl border border-zinc-200 bg-slate-50/80 p-4'>
                <div className='flex items-center justify-between gap-4'>
                  <div className='min-w-0'>
                    <p className='text-base font-semibold text-slate-900'>
                      {task.label}
                    </p>
                    <p className='text-xs text-slate-500'>{task.details}</p>
                  </div>
                  <div className='flex items-center gap-2 shrink-0'>
                    <CounterButton
                      label='Decrease'
                      onClick={() => adjustTask(task.code, -1)}
                      disabled={
                        housemates.length === 0 || taskCounts[task.code] === 0
                      }
                      symbol='−'
                    />
                    <span className='w-6 text-center text-lg font-semibold text-slate-900'>
                      {taskCounts[task.code] ?? 0}
                    </span>
                    <CounterButton
                      label='Increase'
                      onClick={() => adjustTask(task.code, 1)}
                      disabled={housemates.length === 0}
                      symbol='+'
                    />
                  </div>
                </div>
                <span className='mt-3 inline-flex text-sm font-semibold text-blue-600'>
                  +{formatPoints(task.points)} pts
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className='space-y-2'>
          <p className='text-sm font-medium text-zinc-800'>
            Who gets the service?
          </p>
          <div className='flex flex-wrap gap-2 rounded-2xl border border-zinc-200 bg-white/80 px-4 py-3'>
            {housemates.length === 0 ? (
              <p className='text-xs text-slate-500'>No beneficiaries available.</p>
            ) : (
              housemates.map((roommate) => {
                const active = beneficiaries.includes(roommate)
                const disableRemoval = active && beneficiaries.length === 1

                return (
                  <button
                    key={roommate}
                    type='button'
                    aria-pressed={active}
                    disabled={disableRemoval}
                    onClick={() =>
                      active && disableRemoval
                        ? undefined
                        : toggleBeneficiary(roommate)
                    }
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      active
                        ? 'border-blue-200 bg-blue-100 text-blue-800'
                        : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
                    } ${disableRemoval ? 'opacity-50' : ''}`}>
                    {roommate}
                  </button>
                )
              })
            )}
          </div>
          <p className='text-xs text-slate-500'>
            We’ll split the points evenly across everyone selected above for
            each task you log.
          </p>
        </div>

        <div className='rounded-2xl border border-blue-100 bg-blue-50/80 px-4 py-3 text-sm text-blue-900'>
          <p className='font-medium'>
            Summary: {totalTasks} task{totalTasks === 1 ? '' : 's'} /
            {` ${formatPoints(totalPoints)} pts`}
          </p>
          <p className='text-xs text-blue-700'>
            Use the + button to add each completion. You can record multiple
            chores at once before saving.
          </p>
        </div>

        <div className='flex flex-wrap items-center gap-3'>
          <SubmitButton disabled={totalTasks === 0 || housemates.length === 0} />
          {state?.error && (
            <p className='text-sm text-red-500'>{state.error}</p>
          )}
          {!state?.error && state?.success && (
            <p className='text-sm text-emerald-600'>{state.success}</p>
          )}
        </div>
      </div>
    </form>
  )
}

function SubmitButton({ disabled }) {
  const { pending } = useFormStatus()

  return (
    <button
      type='submit'
      disabled={disabled || pending}
      className='inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-blue-300'>
      {pending ? 'Saving...' : 'Save tasks'}
    </button>
  )
}

function CounterButton({ label, onClick, disabled = false, symbol }) {
  return (
    <button
      type='button'
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className='h-9 w-9 rounded-full border border-slate-300 text-lg font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40'>
      {symbol}
    </button>
  )
}
