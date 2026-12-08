import type { CollectionConfig } from 'payload'
import { textId } from './textId'

export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'email',
    group: 'Beheer',
  },
  auth: true,
  fields: [
    textId,
    {
      label: 'Naam',
      name: 'name',
      type: 'text',
      required: true,
    },
  ],
}
