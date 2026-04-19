'use client'

import { useActionState, useEffect, useRef } from 'react'
import { useFormStatus } from 'react-dom'
import { addHousemate, removeHousemate } from '@/app/actions'

const initialState = { error: '', success: '' }

export default function HousemateManager({ housemates }) {
  const addFormRef = useRef(null)
  const [addState, addAction] = useActionState(addHousemate, initialState)
  const [removeState, removeAction] = useActionState(removeHousemate, initialState)

  useEffect(() => {
    if (addState?.success && addFormRef.current) {
      addFormRef.current.reset()
    }
  }, [addState?.success])

  return (
    <section className='rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm shadow-zinc-200/60'>
      <div className='space-y-1'>
        <h2 className='text-lg font-semibold text-zinc-900'>Manage roommates</h2>
        <p className='text-sm text-zinc-500'>
          Add new roommates or remove people who moved out.
        </p>
      </div>

      <form ref={addFormRef} action={addAction} className='mt-4 flex gap-2'>
        <input
          type='text'
          name='housemateName'
          placeholder='Enter roommate name'
          className='w-full rounded-xl border border-zinc-200 px-3 py-2 text-base text-slate-900 outline-none ring-2 ring-transparent transition focus:border-blue-500 focus:ring-blue-100'
        />
        <AddButton />
      </form>

      {addState?.error && <p className='mt-2 text-sm text-red-500'>{addState.error}</p>}
      {!addState?.error && addState?.success && (
        <p className='mt-2 text-sm text-emerald-600'>{addState.success}</p>
      )}

      <div className='mt-5 space-y-2'>
        {housemates.length === 0 ? (
          <p className='text-sm text-slate-500'>No active roommates yet.</p>
        ) : (
          housemates.map((name) => (
            <form
              key={name}
              action={removeAction}
              className='flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2'>
              <input type='hidden' name='housemateName' value={name} />
              <span className='text-sm font-medium text-slate-900'>{name}</span>
              <RemoveButton disabled={housemates.length <= 1} />
            </form>
          ))
        )}
      </div>

      {removeState?.error && (
        <p className='mt-3 text-sm text-red-500'>{removeState.error}</p>
      )}
      {!removeState?.error && removeState?.success && (
        <p className='mt-3 text-sm text-emerald-600'>{removeState.success}</p>
      )}
    </section>
  )
}

function AddButton() {
  const { pending } = useFormStatus()

  return (
    <button
      type='submit'
      disabled={pending}
      className='inline-flex shrink-0 items-center justify-center rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-blue-300'>
      {pending ? 'Adding...' : 'Add'}
    </button>
  )
}

function RemoveButton({ disabled }) {
  const { pending } = useFormStatus()

  return (
    <button
      type='submit'
      disabled={disabled || pending}
      className='inline-flex items-center justify-center rounded-lg border border-red-200 px-3 py-1 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50'>
      {pending ? 'Removing...' : 'Remove'}
    </button>
  )
}
