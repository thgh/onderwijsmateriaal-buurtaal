import { join } from 'path'
import { CollectionConfig } from 'payload'
import { textId } from './textId'

export const CourseMaterialAttachments: CollectionConfig = {
  slug: 'course-material-attachments',
  admin: {
    useAsTitle: 'alt',
    enableRichTextLink: false,
    enableRichTextRelationship: false,
    hidden: true,
  },
  access: {
    read: () => true,
  },
  upload: {
    staticDir: join(process.cwd(), 'uploads', 'course-material-attachments'),
  },
  fields: [
    textId,
    {
      name: 'alt',
      label: 'Korte beschrijving',
      type: 'text',
    },
  ],
}
