'use client'

import { getDictionary } from '@/i18n/dictionaries'
import { getLocaleFromHost } from '@/lib/domains'
import Link from 'next/link'
import { renderTextWithEmailLinks } from '../utils/text'

interface FooterProps {
  locale?: 'nl' | 'de'
}

export function Footer({ locale: localeProp }: FooterProps) {
  const locale =
    localeProp ?? (typeof window !== 'undefined' ? getLocaleFromHost(window.location.host) : 'nl')
  const dict = getDictionary(locale)

  return (
    <div className="mt-8 pt-6 border-t border-gray-200 text-gray-700">
      <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8">
        {/* Logos: mobile only (on desktop they're in the header) */}
        <div className="mb-4 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 my-8 min-w-0">
          <a
            href="https://deutschland-nederland.eu/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center min-w-0 shrink"
          >
            <img
              src="/assets/Euregionale Doorlopende Leerlijn.png"
              alt="Interreg VI Deutschland-Nederland - Euregionale Doorlopende Leerlijn"
              className="h-auto max-h-[150px] w-full max-w-full object-contain mix-blend-multiply"
            />
          </a>
          <div className="text-sm basis-0 grow min-w-0">{dict.fundingText}</div>
        </div>
        {/* Funding partner logos (MWIKE NRW, MB Niedersachsen, Provincies Overijssel & Gelderland) */}
        <div className="flex flex-wrap items-center justify-center gap-6 md:gap-10 py-6">
          <a
            href="https://www.wirtschaft.nrw/ministerium"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center max-w-full"
          >
            <img
              src="/assets/logo-mwike-nrw.png"
              alt="MWIKE NRW"
              className="h-24 sm:h-32 w-auto max-w-full object-contain"
            />
          </a>
          <a
            href="https://www.stk.niedersachsen.de/startseite/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center max-w-full"
          >
            <img
              src="/assets/logo-mb-niedersachsen.png"
              alt="MB Niedersachsen"
              className="h-24 sm:h-32 w-auto max-w-full object-contain"
            />
          </a>
          <a
            href="https://www.overijssel.nl/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center max-w-full"
          >
            <img
              src="/assets/logo-provincie-overijssel.png"
              alt="Provincie Overijssel"
              className="h-24 sm:h-32 w-auto max-w-full object-contain"
            />
          </a>
          <a
            href="https://www.gelderland.nl/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center max-w-full"
          >
            <img
              src="/assets/logo-provincie-gelderland.png"
              alt="Provincie Gelderland"
              className="h-24 sm:h-32 w-auto max-w-full object-contain"
            />
          </a>
        </div>
        <div className="flex items-center justify-center gap-6 my-8 md:gap-12">
          <Link href="/" className="flex items-center gap-2" prefetch={false}>
            <img src="/assets/logo-edl.png" alt="EDL" className="h-12 md:h-20" />
            <span className="sr-only">EDL Münster</span>
          </Link>
          <Link href="/" className="flex items-center gap-2" prefetch={false}>
            <img src="/assets/logo-zns.svg" alt="ZNS" className="h-12 md:h-20" />
            <span className="sr-only">ZNS Zentrum für Niederländen-Studien</span>
          </Link>
        </div>
        <div className="text-sm mb-4">{renderTextWithEmailLinks(dict.contactText)}</div>
        <div className="text-xs mb-4">{dict.disclaimerText}</div>
      </div>
      <div className="mt-8 px-4 sm:px-6 lg:px-8 py-3 text-center text-sm">
        Webapplicatie door{' '}
        <a
          href="https://thomasg.be/?utm_source=buurtaal"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:underline focus:underline font-bold"
        >
          thomasg.be
        </a>
      </div>
    </div>
  )
}
