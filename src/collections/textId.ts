import type { Field } from 'payload'

/** Preserve Mongo ObjectId strings as primary keys after Mongo → Postgres migration. */
export const textId: Field = {
  name: 'id',
  type: 'text',
  admin: {
    hidden: true,
    disableListColumn: true,
    disableListFilter: true,
  },
}
