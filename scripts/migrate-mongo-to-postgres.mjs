#!/usr/bin/env node
/**
 * Import Mongo JSON exports into Payload Postgres.
 *
 * Expects JSON files in DATA_DIR (default /data/mongo-export), one doc per line
 * (mongoexport default) or a JSON array:
 *   users.json, course-material-attachments.json, school-types.json,
 *   competences.json, topics.json, material-types.json, course-materials.json
 *
 * Env: DATABASE_URI, PAYLOAD_SECRET, PAYLOAD_DATABASE_PUSH=true
 *      UPLOADS_DIR (default /app/uploads), DATA_DIR
 */
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const DATA_DIR = process.env.DATA_DIR || '/data/mongo-export'
const UPLOADS_DIR = process.env.UPLOADS_DIR || path.join(process.cwd(), 'uploads')

if (!process.env.DATABASE_URI) throw new Error('DATABASE_URI is required')
if (!process.env.PAYLOAD_SECRET) throw new Error('PAYLOAD_SECRET is required')
process.env.PAYLOAD_DATABASE_PUSH = 'true'

const idOf = (value) => {
  if (value == null) return null
  if (typeof value === 'string') return value
  if (typeof value === 'object' && value.$oid) return value.$oid
  return String(value)
}

const mapIds = (values) => (Array.isArray(values) ? values : []).map(idOf).filter(Boolean)

const dateOf = (value) => {
  if (!value) return undefined
  if (typeof value === 'string') return value
  if (value.$date) return value.$date
  return value
}

function readCollection(name) {
  const file = path.join(DATA_DIR, `${name}.json`)
  const raw = fs.readFileSync(file, 'utf8').trim()
  if (!raw) return []
  if (raw.startsWith('[')) return JSON.parse(raw)
  return raw.split('\n').filter(Boolean).map((line) => JSON.parse(line))
}

async function createTaxonomy(payload, slug, docs) {
  let ok = 0
  for (const doc of docs) {
    await payload.create({
      collection: slug,
      data: {
        id: idOf(doc._id),
        title: doc.title,
        title_nl: doc.title_nl,
        title_de: doc.title_de,
        slug: doc.slug,
        createdAt: dateOf(doc.createdAt),
        updatedAt: dateOf(doc.updatedAt),
      },
      overrideAccess: true,
    })
    ok += 1
  }
  console.log(`✓ ${slug}: ${ok}`)
}

async function main() {
  // Load TS config the same way Payload CLI does
  const { getPayload } = await import('payload')
  const configMod = await import(pathToFileURL(path.join(process.cwd(), 'src/payload.config.ts')).href)
  const payload = await getPayload({ config: configMod.default })

  const { sql } = await import('@payloadcms/db-postgres/drizzle')
  const users = readCollection('users')
  for (const doc of users) {
    const id = idOf(doc._id)
    // Payload 3.94 still requires `password` on create; replace hash/salt afterwards.
    await payload.create({
      collection: 'users',
      data: {
        id,
        email: doc.email,
        name: doc.name || doc.email,
        password: `migrate-${id}-${Date.now()}`,
        loginAttempts: doc.loginAttempts ?? 0,
        createdAt: dateOf(doc.createdAt),
        updatedAt: dateOf(doc.updatedAt),
      },
      overrideAccess: true,
      disableVerificationEmail: true,
    })
    if (doc.hash && doc.salt) {
      await payload.db.drizzle.execute(
        sql`update users set hash = ${doc.hash}, salt = ${doc.salt} where id = ${id}`,
      )
    }
  }
  console.log(`✓ users: ${users.length}`)

  const attachments = readCollection('course-material-attachments')
  const staticDir = path.join(UPLOADS_DIR, 'course-material-attachments')
  let missing = 0
  let ok = 0
  for (const doc of attachments) {
    const id = idOf(doc._id)
    const filename = doc.filename
    const filePath = filename ? path.join(staticDir, filename) : null
    const data = {
      id,
      alt: doc.alt ?? undefined,
      createdAt: dateOf(doc.createdAt),
      updatedAt: dateOf(doc.updatedAt),
    }

    if (!filePath || !fs.existsSync(filePath)) {
      missing += 1
      console.warn(`  missing file for ${id}: ${filename}`)
      continue
    }

    await payload.create({
      collection: 'course-material-attachments',
      data,
      filePath,
      overrideAccess: true,
      overwriteExistingFiles: true,
    })
    ok += 1
    if (ok % 100 === 0) console.log(`  … attachments ${ok}/${attachments.length}`)
  }
  console.log(`✓ course-material-attachments: ${ok} (skipped missing: ${missing})`)

  await createTaxonomy(payload, 'school-types', readCollection('school-types'))
  await createTaxonomy(payload, 'competences', readCollection('competences'))
  await createTaxonomy(payload, 'topics', readCollection('topics'))
  await createTaxonomy(payload, 'material-types', readCollection('material-types'))

  const materials = readCollection('course-materials')
  let m = 0
  for (const doc of materials) {
    const links = Array.isArray(doc.links)
      ? doc.links.map((link) => ({
          label_nl: link.label_nl,
          label_de: link.label_de,
          url: link.url,
        }))
      : []

    // Drop relationship IDs that were skipped (missing upload files)
    const previewId = idOf(doc.preview)
    const attachmentIds = mapIds(doc.attachments)

    await payload.create({
      collection: 'course-materials',
      data: {
        id: idOf(doc._id),
        title: doc.title,
        title_nl: doc.title_nl,
        title_de: doc.title_de,
        description_nl: doc.description_nl,
        description_de: doc.description_de,
        preview: previewId || undefined,
        link: doc.link,
        attachments: attachmentIds,
        links,
        license: doc.license,
        contact: doc.contact,
        featured: Boolean(doc.featured),
        cefr: doc.cefr || [],
        language: doc.language || [],
        schoolTypes: mapIds(doc.schoolTypes),
        competences: mapIds(doc.competences),
        topics: mapIds(doc.topics),
        materialTypes: mapIds(doc.materialTypes),
        status: doc.status || 'draft',
        slug: doc.slug,
        notes: doc.notes,
        createdAt: dateOf(doc.createdAt),
        updatedAt: dateOf(doc.updatedAt),
      },
      overrideAccess: true,
    })
    m += 1
    if (m % 100 === 0) console.log(`  … materials ${m}/${materials.length}`)
  }
  console.log(`✓ course-materials: ${m}`)
  console.log('done')
  process.exit(0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
