import { getDictionary } from '@/i18n/dictionaries'
import { getLocaleFromHeaders } from '@/lib/domains'
import { CourseMaterial } from '@/payload-types'
import config from '@/payload.config'
import Image from 'next/image'
import Link from 'next/link'
import { getPayload } from 'payload'
import { Footer } from '../../components/Footer'
import { Header } from '../../components/Header'
import { MaterialNavigation } from '../../components/MaterialNavigation'
import '../../styles.css'
import { considerPDF } from '../../utils/pdf'
import { renderTextWithEmailLinks } from '../../utils/text'

// PDF Embed Component
function PDFEmbed({ url }: { url: string }) {
  const proxyUrl = url.startsWith('http') ? `/api/pdf-proxy?url=${encodeURIComponent(url)}` : url

  return (
    <div className="mt-3 mb-4">
      <div className="rounded-lg border border-gray-200 overflow-hidden">
        <iframe
          src={proxyUrl}
          className="w-full h-screen"
          title="PDF Document"
          frameBorder="0"
          loading="lazy"
        />
      </div>
    </div>
  )
}

type Params = { slug: string }
type SearchParams = {
  q?: string
  types?: string
  schoolTypes?: string
  competences?: string
  topics?: string
  langs?: string
  cefr?: string
}

async function fetchMaterialBySlugOrId(slugOrId: string) {
  const startTime = performance.now()
  const payloadConfig = await config
  console.log(`config: ${performance.now() - startTime}ms`)
  const payload = await getPayload({ config: payloadConfig })
  console.log(`getPayload: ${performance.now() - startTime}ms`)

  if (slugOrId.startsWith('id:')) {
    const id = slugOrId.slice(3)
    try {
      const doc = await payload.findByID({ collection: 'course-materials', id, depth: 1 })
      console.log(`findByID: ${performance.now() - startTime}ms`)
      return doc as unknown as CourseMaterial | null
    } catch {
      return null
    }
  }

  const res = await payload.find({
    collection: 'course-materials',
    where: {
      and: [{ slug: { equals: slugOrId } }, { status: { not_equals: 'draft' } }],
    },
    limit: 1,
    depth: 1,
    populate: {
      competences: {
        slug: true,
        title_nl: true,
        title_de: true,
      },
      topics: {
        slug: true,
        title_nl: true,
        title_de: true,
      },
      'material-types': {
        slug: true,
        title_nl: true,
        title_de: true,
      },
      'school-types': {
        slug: true,
        title_nl: true,
        title_de: true,
      },
    },
  })
  console.log(`find: ${performance.now() - startTime}ms`)
  return (res.docs?.[0] as unknown as CourseMaterial) || null
}

function getLocalized<T extends { title_nl?: string | null; title_de?: string | null }>(
  obj: T | string | null | undefined,
  locale: 'nl' | 'de',
) {
  if (!obj || typeof obj === 'string') return ''
  return (locale === 'de' ? obj.title_de : obj.title_nl) || obj.title_nl || obj.title_de || ''
}

function getHostname(url: string | null | undefined): string {
  if (!url) return ''
  try {
    const urlObj = new URL(url)
    return urlObj.hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

export default async function CourseMaterialPage({
  params,
  searchParams,
}: {
  params: Promise<Params>
  searchParams: Promise<SearchParams>
}) {
  const p = await params
  const sp = await searchParams
  const lang = await getLocaleFromHeaders()
  const dict = getDictionary(lang)

  const material = await fetchMaterialBySlugOrId(p.slug)

  if (!material) {
    return (
      <main className="px-4 py-6 sm:px-6 lg:px-8">
        <p className="text-gray-600">Not found</p>
        <Link href="/" className="mt-4 inline-block text-blue-600 hover:underline">
          {dict.detailBackToOverview}
        </Link>
      </main>
    )
  }

  // Parse filter parameters from URL
  const filters = {
    searchQuery: sp.q || '',
    selectedTypes: sp.types
      ? sp.types
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : [],
    selectedSchoolTypes: sp.schoolTypes
      ? sp.schoolTypes
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : [],
    selectedCompetences: sp.competences
      ? sp.competences
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : [],
    selectedTopics: sp.topics
      ? sp.topics
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : [],
    selectedLanguages: sp.langs
      ? sp.langs
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : [],
    selectedCefrLevels: sp.cefr
      ? sp.cefr
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : [],
  }

  const title =
    (lang === 'de' ? material.title_de : material.title_nl) ||
    material.title_de ||
    material.title_nl ||
    material.title ||
    'Untitled'

  const externalLinks = material.links || []
  const hasExternalOnly =
    externalLinks.length > 0 && (!material.attachments || material.attachments.length === 0)

  const cefr = material.cefr?.join(', ')

  // Check both material.link and material.links for PDFs
  const pdfLinks: Array<{ id?: string; url: string }> = []

  // Add material.link if it's a PDF
  if (considerPDF(material.link)) {
    pdfLinks.push({ url: material.link! })
  }

  // Add PDFs from material.links
  for (const lnk of externalLinks) {
    const url = lnk.url
    if (considerPDF(url)) {
      pdfLinks.push({ id: lnk.id || undefined, url: url! })
    }
  }

  // Get PDF attachments for embedding
  const pdfAttachments = Array.isArray(material.attachments)
    ? material.attachments.filter((att) => {
        const mime = typeof att === 'string' ? null : ((att as any).mimeType as string | null)
        return !!mime && mime.startsWith('application/pdf')
      })
    : []

  // Get image attachments for display
  const imageAttachments = Array.isArray(material.attachments)
    ? material.attachments.filter((att) => {
        const mime = typeof att === 'string' ? null : ((att as any).mimeType as string | null)
        return !!mime && mime.startsWith('image/')
      })
    : []

  return (
    <div className="min-h-screen flex flex-col">
      <Header locale={lang} />
      <div className="block md:flex flex-1">
        <main className="px-4 max-w-[1400px] mx-auto py-6 sm:px-6 lg:px-8 flex-1">
          <aside className="mb-4 mx-auto">
            <MaterialNavigation currentMaterial={material} locale={lang} filters={filters} />
          </aside>

          <article className="mx-auto mt-10">
            <h1 className="text-2xl lg:text-3xl xl:text-4xl font-bold text-gray-900">{title}</h1>
            <div className="mb-6 mt-2 flex flex-wrap items-center gap-3 text-sm">
              {cefr && (
                <span className="rounded bg-gray-100 px-2 py-0.5">
                  {dict.cefrLabel} {cefr}
                </span>
              )}
              {Array.isArray(material.schoolTypes) && material.schoolTypes.length > 0 && (
                <span className="rounded bg-gray-100 px-2 py-0.5">
                  {getLocalized(material.schoolTypes[0] as any, lang)}
                </span>
              )}
            </div>

            {/* Meta */}
            <section className="mb-8 flex flex-wrap gap-4 gap-x-12">
              {Array.isArray(material.materialTypes) && material.materialTypes.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700">{dict.materialTypesTitle}</h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {material.materialTypes.map((t) => (
                      <span
                        key={typeof t === 'string' ? t : (t as any).id}
                        className="rounded bg-gray-100 px-2 py-0.5 text-sm"
                      >
                        {getLocalized(t as any, lang)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {Array.isArray(material.topics) && material.topics.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700">{dict.topicsTitle}</h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {material.topics.map((t) => (
                      <span
                        key={typeof t === 'string' ? t : (t as any).id}
                        className="rounded bg-gray-100 px-2 py-0.5 text-sm"
                      >
                        {getLocalized(t as any, lang)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {Array.isArray(material.competences) && material.competences.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700">{dict.competencesTitle}</h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {material.competences.map((c) => (
                      <span
                        key={typeof c === 'string' ? c : (c as any).id}
                        className="rounded bg-gray-100 px-2 py-0.5 text-sm"
                      >
                        {getLocalized(c as any, lang)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {material.description_nl || material.description_de ? (
                <div className="md:col-span-2">
                  <h3 className="text-sm font-semibold text-gray-700">
                    {lang === 'de' ? 'Beschreibung' : 'Beschrijving'}
                  </h3>
                  <p className="mt-2 whitespace-pre-line text-gray-800">
                    {(lang === 'de' ? material.description_de : material.description_nl) ||
                      material.description_nl ||
                      material.description_de}
                  </p>
                </div>
              ) : null}

              {material.contact ? (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700">{dict.contactLabel}</h3>
                  <div className="mt-2 text-gray-800">
                    {renderTextWithEmailLinks(material.contact)}
                  </div>
                </div>
              ) : null}

              {material.license ? (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700">{dict.licenseLabel}</h3>
                  <p className="mt-2 text-gray-800">{material.license}</p>
                </div>
              ) : null}
            </section>

            {/* Main Link */}
            {material.link && (
              <section className="mb-6">
                <a
                  href={material.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex flex-col items-center gap-1 rounded-md bg-brand px-6 py-3 text-lg font-semibold text-black shadow-md hover:bg-opacity-90 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    {dict.detailOpenWebsite}
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M7 17L17 7M17 7H7M17 7V17" />
                    </svg>
                  </span>
                  {getHostname(material.link) && (
                    <span className="text-xs font-normal opacity-80">
                      {getHostname(material.link)}
                    </span>
                  )}
                </a>
              </section>
            )}

            {/* Actions */}
            {material.attachments && material.attachments.length > 0 && (
              <section className="mb-10 clear-both">
                <h2 className="mb-3 text-lg font-semibold text-gray-900">Downloads</h2>
                <div className="flex flex-col gap-2">
                  {Array.isArray(material.attachments) &&
                    material.attachments.map((att) => {
                      const id = typeof att === 'string' ? att : (att as any).id
                      const mime =
                        typeof att === 'string' ? null : ((att as any).mimeType as string | null)
                      const filename =
                        typeof att === 'string'
                          ? undefined
                          : ((att as any).filename as string | undefined)
                      const url =
                        typeof att === 'string' ? null : ((att as any).url as string | null)
                      if (!url) return null

                      const isImage = mime?.startsWith('image/') ?? false
                      // Skip images in downloads section - they're shown separately
                      if (isImage) return null

                      // File type icon
                      const FileIcon = () => {
                        if (isImage) {
                          return (
                            <svg
                              width="20"
                              height="20"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              className="text-gray-600"
                            >
                              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                              <circle cx="8.5" cy="8.5" r="1.5" />
                              <polyline points="21 15 16 10 5 21" />
                            </svg>
                          )
                        }
                        return (
                          <svg
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            className="text-gray-600"
                          >
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                            <polyline points="14 2 14 8 20 8" />
                            <line x1="16" y1="13" x2="8" y2="13" />
                            <line x1="16" y1="17" x2="8" y2="17" />
                            <polyline points="10 9 9 9 8 9" />
                          </svg>
                        )
                      }

                      // Download icon
                      const DownloadIcon = () => (
                        <svg
                          width="20"
                          height="20"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          className="text-gray-600"
                        >
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <polyline points="7 10 12 15 17 10" />
                          <line x1="12" y1="15" x2="12" y2="3" />
                        </svg>
                      )

                      return (
                        <div key={id} className="flex items-center gap-2">
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-3 flex-1 rounded-md border border-gray-300 bg-white p-3 text-gray-800 shadow-sm hover:bg-gray-50 hover:text-gray-900 leading-none"
                          >
                            <FileIcon />
                            <span>{filename || dict.detailDownload}</span>
                          </a>
                          <a
                            href={url}
                            download={filename || undefined}
                            className="flex items-center justify-center rounded-md border border-gray-300 bg-white p-3 shadow-sm hover:bg-gray-50 transition-colors min-w-[48px]"
                            aria-label="Download"
                          >
                            <DownloadIcon />
                          </a>
                        </div>
                      )
                    })}
                </div>
              </section>
            )}

            {/* Additional links */}
            {externalLinks.length > 0 && !hasExternalOnly && (
              <section className="mb-10">
                <h2 className="mb-3 text-lg font-semibold text-gray-900">
                  {dict.detailExternalLinksTitle}
                </h2>
                <ul className="list-inside list-disc space-y-2">
                  {externalLinks
                    .filter((lnk) => !considerPDF(lnk.url))
                    .map((lnk) => {
                      const label =
                        (lang === 'de' ? lnk.label_de : lnk.label_nl) ||
                        lnk.label_nl ||
                        lnk.label_de ||
                        lnk.url
                      const url = lnk.url || '#'
                      return (
                        <li key={lnk.id || lnk.url}>
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-700 hover:underline"
                          >
                            {label}
                          </a>
                        </li>
                      )
                    })}
                </ul>
              </section>
            )}

            {/* PDF embeds */}
            {pdfLinks.length > 0 && (
              <section className="mb-10">
                <h2 className="mb-3 text-lg font-semibold text-gray-900">PDF</h2>
                {pdfLinks.map((lnk) => (
                  <PDFEmbed key={lnk.id || lnk.url} url={lnk.url || ''} />
                ))}
              </section>
            )}

            {/* PDF attachment embeds */}
            {pdfAttachments.length > 0 && (
              <section className="mb-10">
                <h2 className="mb-3 text-lg font-semibold text-gray-900">
                  {pdfLinks.length > 0 ? 'Additional PDFs' : 'PDF'}
                </h2>
                {pdfAttachments.map((att) => {
                  if (!att || typeof att !== 'object' || !att.url) return null
                  return (
                    <div key={att.id} className="mb-6">
                      <PDFEmbed url={att.url} />
                    </div>
                  )
                })}
              </section>
            )}

            {/* Image attachments */}
            {imageAttachments.length > 0 && (
              <section className="mb-10">
                <h2 className="mb-3 text-lg font-semibold text-gray-900">Afbeeldingen</h2>
                <div className="flex flex-col gap-6">
                  {imageAttachments.map((att) => {
                    if (!att || typeof att !== 'object' || !att.url) return null
                    const filename = att.filename as string | undefined
                    return (
                      <div key={att.id} className="flex justify-center min-w-0">
                        <a
                          href={att.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="relative w-full max-w-full cursor-pointer"
                        >
                          <Image
                            src={att.url}
                            alt={filename || 'Afbeelding'}
                            width={0}
                            height={0}
                            sizes="100vw"
                            className="w-full h-auto max-h-[100vh] max-w-full object-contain"
                          />
                        </a>
                      </div>
                    )
                  })}
                </div>
              </section>
            )}
          </article>
        </main>
      </div>
      <Footer locale={lang} />
    </div>
  )
}
