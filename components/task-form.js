'use client'

import { useActionState, useEffect, useRef } from 'react'
import { useFormStatus } from 'react-dom'
import { recordTask } from '@/app/actions'
import { formatPoints } from '@/lib/tasks'

const initialState = { error: '', success: '' }

export default function TaskForm({ tasks, existingNames }) {
  const formRef = useRef(null)
  const [state, formAction] = useActionState(recordTask, initialState)

  useEffect(() => {
    if (state?.success && formRef.current) {
      formRef.current.reset()
    }
  }, [state?.success])

  return (
    <form
      ref={formRef}
      action={formAction}
      className='rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm shadow-zinc-200/60'>
      <div className='space-y-6'>
        <div>
          <h2 className='text-lg font-semibold text-zinc-900'>Log a task</h2>
          <p className='text-sm text-zinc-500'>
            Enter a name, pick a task, and save it to the shared ledger.
          </p>
        </div>

        <div className='space-y-2'>
          <label
            className='text-sm font-medium text-zinc-800'
            htmlFor='housemateName'>
            Roommate name
          </label>
          <input
            id='housemateName'
            name='housemateName'
            required
            list='roommate-suggestions'
            placeholder='e.g. Harish'
            className='w-full rounded-xl border border-zinc-200 px-3 py-2 text-base outline-none ring-2 ring-transparent transition focus:border-blue-500 focus:ring-blue-100'
          />
          <datalist id='roommate-suggestions'>
            {existingNames.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </div>

        <div className='space-y-2'>
          <label
            className='text-sm font-medium text-zinc-800'
            htmlFor='taskCode'>
            Task
          </label>
          <select
            id='taskCode'
            name='taskCode'
            required
            className='w-full rounded-xl border border-zinc-200 px-3 py-2 text-base outline-none ring-2 ring-transparent transition focus:border-blue-500 focus:ring-blue-100'
            defaultValue=''>
            <option value='' disabled>
              Choose a task
            </option>
            {tasks.map((task) => (
              <option key={task.code} value={task.code}>
                {task.label} (+{formatPoints(task.points)} pts)
              </option>
            ))}
          </select>
        </div>

        <div className='flex items-center gap-3'>
          <SubmitButton />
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

function SubmitButton() {
  const { pending } = useFormStatus()

  return (
    <button
      type='submit'
      disabled={pending}
      className='inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-blue-400'>
      {pending ? 'Saving...' : 'Save task'}
    </button>
  )
}
