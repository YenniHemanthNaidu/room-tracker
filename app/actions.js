'use server'

import { revalidatePath } from 'next/cache'
import { ensureSchema, pool } from '@/lib/db'
import { findTaskByCode } from '@/lib/tasks'

export async function recordTask(prevState, formData) {
  const name = formData.get('housemateName')?.trim()
  const taskCode = formData.get('taskCode')

  if (!name) {
    return { error: 'Please enter a name.' }
  }

  const task = findTaskByCode(taskCode)

  if (!task) {
    return { error: 'Pick one of the listed tasks.' }
  }

  try {
    await ensureSchema()
    const client = await pool.connect()

    try {
      const { rows } = await client.query(
        `
          INSERT INTO housemates (name)
          VALUES ($1)
          ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
          RETURNING id
        `,
        [name]
      )

      const housemateId = rows[0].id

      await client.query(
        `
          INSERT INTO task_logs (housemate_id, task_code, points)
          VALUES ($1, $2, $3)
        `,
        [housemateId, task.code, task.points]
      )
    } finally {
      client.release()
    }
  } catch (error) {
    console.error('Failed to record task', error)
    return { error: 'Could not save the task. Check the server logs.' }
  }

  revalidatePath('/')
  return { success: `${task.label} saved for ${name}.` }
}
