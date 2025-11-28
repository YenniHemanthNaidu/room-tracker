'use server'

import { revalidatePath } from 'next/cache'
import { ensureSchema, pool } from '@/lib/db'
import { HOUSEMATES } from '@/lib/housemates'
import { findTaskByCode } from '@/lib/tasks'

export async function recordTask(prevState, formData) {
  const name = formData.get('housemateName')?.trim()
  const taskSelectionRaw = formData.get('taskSelection')

  if (!name) {
    return { error: 'Please select your name from the list.' }
  }

  if (!HOUSEMATES.includes(name)) {
    return { error: 'Pick one of the listed roommates.' }
  }

  let selectedTasks = []
  try {
    selectedTasks = JSON.parse(taskSelectionRaw || '[]')
  } catch (error) {
    console.error('Failed to parse task selection', error)
    return { error: 'Could not read the selected tasks. Please try again.' }
  }

  const expandedTasks = []

  for (const item of selectedTasks) {
    const task = findTaskByCode(item.code)
    const count = Number(item.count)
    const rawBeneficiaries = Array.isArray(item.beneficiaries)
      ? item.beneficiaries
          .map((value) => value?.toString().trim())
          .filter(Boolean)
      : []
    const uniqueBeneficiaries = Array.from(
      new Set(rawBeneficiaries.filter((value) => HOUSEMATES.includes(value)))
    )

    if (
      !task ||
      !Number.isFinite(count) ||
      count <= 0 ||
      uniqueBeneficiaries.length === 0
    ) {
      return { error: 'Pick one of the listed tasks.' }
    }

    for (let i = 0; i < count; i += 1) {
      expandedTasks.push({
        task,
        beneficiaries: uniqueBeneficiaries,
      })
    }
  }

  if (expandedTasks.length === 0) {
    return { error: 'Add at least one task before saving.' }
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

      for (const entry of expandedTasks) {
        const { task, beneficiaries } = entry
        const { rows: taskRows } = await client.query(
          `
            INSERT INTO task_logs (housemate_id, task_code, points)
              VALUES ($1, $2, $3)
              RETURNING id
          `,
          [housemateId, task.code, task.points]
        )

        const logId = taskRows[0].id
        const share = Number((task.points / beneficiaries.length).toFixed(2))

        for (const beneficiary of beneficiaries) {
          await client.query(
            `
                INSERT INTO task_beneficiaries (task_log_id, name, share)
                VALUES ($1, $2, $3)
              `,
            [logId, beneficiary, share]
          )
        }
      }
    } finally {
      client.release()
    }
  } catch (error) {
    console.error('Failed to record task', error)
    return { error: 'Could not save the task. Check the server logs.' }
  }

  revalidatePath('/')
  const taskWord = expandedTasks.length === 1 ? 'task' : 'tasks'
  return { success: `${expandedTasks.length} ${taskWord} saved for ${name}.` }
}
