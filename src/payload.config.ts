// storage-adapter-import-placeholder
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { payloadCloudPlugin } from '@payloadcms/payload-cloud'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig } from 'payload'
import sharp from 'sharp'
import { fileURLToPath } from 'url'
import { Competences } from './collections/Competences'
import { CourseMaterialAttachments } from './collections/CourseMaterialAttachments'
import { CourseMaterials } from './collections/CourseMaterials'
import { MaterialTypes } from './collections/MaterialTypes'
import { SchoolTypes } from './collections/SchoolTypes'
import { Topics } from './collections/Topics'
import { Users } from './collections/Users'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  defaultDepth: 0,
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    components: {
      beforeNavLinks: ['./components/AdminBeforeNav'],
    },
  },
  collections: [
    CourseMaterials,

    CourseMaterialAttachments,
    MaterialTypes,
    Competences,
    SchoolTypes,
    Topics,

    Users,
  ],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URI || '',
    },
    // Keep Mongo ObjectId strings when importing via Local API
    allowIDOnCreate: true,
    // Bootstrap / one-off migrate containers may set PAYLOAD_DATABASE_PUSH=true
    push: process.env.PAYLOAD_DATABASE_PUSH === 'true',
  }),
  sharp,
  email: process.env.MAIL_SMTP
    ? nodemailerAdapter({
        defaultFromAddress: process.env.MAIL_FROM_ADDRESS || 'onderwijsmateriaal-buurtaal@thomasg.be',
        defaultFromName: process.env.MAIL_FROM_NAME || 'Onderwijsmateriaal Buurtaal',
        // Connection URL (smtp://…); avoids nodemailer Transporter type drift vs Payload
        transportOptions: {
          url: process.env.MAIL_SMTP,
        },
      })
    : undefined,
  plugins: [
    payloadCloudPlugin(),
    // storage-adapter-placeholder
  ],
})
