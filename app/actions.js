'use server'

import { revalidatePath } from 'next/cache'
import { ensureSchema, pool } from '@/lib/db'
import { findTaskByCode } from '@/lib/tasks'

const namePattern = /^[A-Za-z][A-Za-z .'-]{0,39}$/
const BULK_INSERT_CHUNK_SIZE = 200

function sanitizeName(rawValue) {
  return rawValue?.toString().trim().replace(/\s+/g, ' ') ?? ''
}

async function getActiveHousemates(client = pool) {
  const result = await client.query(
    `
      SELECT id, name
      FROM housemates
      WHERE active = TRUE
      ORDER BY name ASC
    `
  )

  return result.rows
}

function buildValuesPlaceholders(rowCount, columnCount) {
  const placeholders = []
  for (let row = 0; row < rowCount; row += 1) {
    const columns = []
    for (let col = 0; col < columnCount; col += 1) {
      columns.push(`$${row * columnCount + col + 1}`)
    }
    placeholders.push(`(${columns.join(', ')})`)
  }
  return placeholders.join(', ')
}

async function insertTaskLogsBatch(client, housemateId, expandedTasks, remarks) {
  const insertedIds = []

  for (let start = 0; start < expandedTasks.length; start += BULK_INSERT_CHUNK_SIZE) {
    const chunk = expandedTasks.slice(start, start + BULK_INSERT_CHUNK_SIZE)
    const params = []

    for (const entry of chunk) {
      params.push(housemateId, entry.task.code, entry.task.points, remarks)
    }

    const valuesSql = buildValuesPlaceholders(chunk.length, 4)
    const result = await client.query(
      `
        INSERT INTO task_logs (housemate_id, task_code, points, remarks)
        VALUES ${valuesSql}
        RETURNING id
      `,
      params
    )

    for (const row of result.rows) {
      insertedIds.push(row.id)
    }
  }

  return insertedIds
}

async function insertBeneficiariesBatch(client, beneficiaryRows) {
  for (
    let start = 0;
    start < beneficiaryRows.length;
    start += BULK_INSERT_CHUNK_SIZE
  ) {
    const chunk = beneficiaryRows.slice(start, start + BULK_INSERT_CHUNK_SIZE)
    const params = []

    for (const row of chunk) {
      params.push(row.taskLogId, row.name, row.share)
    }

    const valuesSql = buildValuesPlaceholders(chunk.length, 3)
    await client.query(
      `
        INSERT INTO task_beneficiaries (task_log_id, name, share)
        VALUES ${valuesSql}
      `,
      params
    )
  }
}

export async function recordTask(prevState, formData) {
  const name = sanitizeName(formData.get('housemateName'))
  const taskSelectionRaw = formData.get('taskSelection')
  const remarks = sanitizeName(formData.get('remarks')).slice(0, 300)

  if (!name) {
    return { error: 'Please select your name from the list.' }
  }

  let selectedTasks = []
  try {
    selectedTasks = JSON.parse(taskSelectionRaw || '[]')
  } catch (error) {
    console.error('Failed to parse task selection', error)
    return { error: 'Could not read the selected tasks. Please try again.' }
  }

  const expandedTasks = []

  try {
    await ensureSchema()
    const client = await pool.connect()
    let inTransaction = false

    try {
      const activeHousemates = await getActiveHousemates(client)
      const validHousemates = new Set(activeHousemates.map((entry) => entry.name))

      if (!validHousemates.has(name)) {
        return { error: 'Pick one of the listed roommates.' }
      }

      for (const item of selectedTasks) {
        const task = findTaskByCode(item.code)
        const count = Number(item.count)
        const rawBeneficiaries = Array.isArray(item.beneficiaries)
          ? item.beneficiaries
              .map((value) => sanitizeName(value))
              .filter(Boolean)
          : []

        const uniqueBeneficiaries = Array.from(
          new Set(rawBeneficiaries.filter((value) => validHousemates.has(value)))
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

      const housemate = activeHousemates.find((entry) => entry.name === name)

      if (!housemate) {
        return { error: 'Pick one of the listed roommates.' }
      }

      await client.query('BEGIN')
      inTransaction = true

      const insertedLogIds = await insertTaskLogsBatch(
        client,
        housemate.id,
        expandedTasks,
        remarks || null
      )

      if (insertedLogIds.length !== expandedTasks.length) {
        throw new Error('Task insert count mismatch')
      }

      const beneficiaryRows = []

      for (let index = 0; index < expandedTasks.length; index += 1) {
        const entry = expandedTasks[index]
        const logId = insertedLogIds[index]
        const share = Number(
          (entry.task.points / entry.beneficiaries.length).toFixed(2)
        )

        for (const beneficiary of entry.beneficiaries) {
          beneficiaryRows.push({
            taskLogId: logId,
            name: beneficiary,
            share,
          })
        }
      }

      if (beneficiaryRows.length > 0) {
        await insertBeneficiariesBatch(client, beneficiaryRows)
      }

      await client.query('COMMIT')
      inTransaction = false
    } catch (error) {
      if (inTransaction) {
        await client.query('ROLLBACK')
      }
      throw error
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

export async function addHousemate(prevState, formData) {
  const name = sanitizeName(formData.get('housemateName'))

  if (!name) {
    return { error: 'Enter a roommate name.' }
  }

  if (!namePattern.test(name)) {
    return { error: 'Use letters and keep the name under 40 characters.' }
  }

  try {
    await ensureSchema()

    const existingResult = await pool.query(
      `
        SELECT id, active
        FROM housemates
        WHERE LOWER(name) = LOWER($1)
        LIMIT 1
      `,
      [name]
    )

    if (existingResult.rowCount > 0) {
      const existing = existingResult.rows[0]

      if (existing.active) {
        return { error: `${name} already exists.` }
      }

      await pool.query(
        `
          UPDATE housemates
          SET name = $1,
              active = TRUE
          WHERE id = $2
        `,
        [name, existing.id]
      )

      revalidatePath('/')
      return { success: `${name} is active again.` }
    }

    await pool.query(
      `
        INSERT INTO housemates (name, active)
        VALUES ($1, TRUE)
      `,
      [name]
    )

    revalidatePath('/')
    return { success: `${name} added.` }
  } catch (error) {
    console.error('Failed to add housemate', error)
    return { error: 'Could not add roommate right now.' }
  }
}

export async function removeHousemate(prevState, formData) {
  const name = sanitizeName(formData.get('housemateName'))

  if (!name) {
    return { error: 'Choose a roommate to remove.' }
  }

  try {
    await ensureSchema()

    const activeHousemates = await getActiveHousemates()

    if (activeHousemates.length <= 1) {
      return { error: 'At least one active roommate is required.' }
    }

    const result = await pool.query(
      `
        UPDATE housemates
        SET active = FALSE
        WHERE name = $1 AND active = TRUE
        RETURNING id
      `,
      [name]
    )

    if (result.rowCount === 0) {
      return { error: `${name} was not found.` }
    }

    revalidatePath('/')
    return { success: `${name} removed.` }
  } catch (error) {
    console.error('Failed to remove housemate', error)
    return { error: 'Could not remove roommate right now.' }
  }
}
