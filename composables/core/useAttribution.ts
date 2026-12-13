type Attribution = {
  source: string
  medium: string
  campaign: string
  content: string
  term: string
  referrer: string
  landingPage: string
  page: string
  intent: string
  capturedAt: string
}

const STORAGE_KEY = 'mlc_attribution_v1'

const socialHosts: Array<[RegExp, string]> = [
  [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)facebook\.com$/, 'facebook'],
  [/(^|\.)linkedin\.com$/, 'linkedin'],
  [/(^|\.)(x\.com|twitter\.com)$/, 'x'],
  [/(^|\.)tiktok\.com$/, 'tiktok'],
  [/(^|\.)youtube\.com$/, 'youtube'],
  [/(^|\.)youtu\.be$/, 'youtube'],
  [/(^|\.)whatsapp\.com$/, 'whatsapp'],
  [/(^|\.)wa\.me$/, 'whatsapp'],
  [/(^|\.)threads\.net$/, 'threads'],
  [/(^|\.)pinterest\.com$/, 'pinterest'],
  [/(^|\.)reddit\.com$/, 'reddit'],
  [/(^|\.)t\.me$/, 'telegram'],
  [/(^|\.)telegram\.org$/, 'telegram'],
]

const hostSource = (url: string): string => {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '').toLowerCase()
    return socialHosts.find(([pattern]) => pattern.test(host))?.[1] || ''
  } catch {
    return ''
  }
}

const clean = (value: string | null) => (value || '').trim().toLowerCase().slice(0, 120)

export const useAttribution = () => {
  const capture = (): Attribution | null => {
    if (typeof window === 'undefined') return null
    const url = new URL(window.location.href)
    const params = url.searchParams
    const hasUtm = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'ref']
      .some(key => params.has(key))

    const existing = (() => {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') as Attribution | null
      } catch {
        return null
      }
    })()

    // Preserve first touch unless this visit carries a fresh campaign tag.
    if (existing && !hasUtm) return existing

    const referrer = document.referrer || ''
    const source = clean(params.get('utm_source'))
      || clean(params.get('ref'))
      || hostSource(referrer)
      || 'direct'
    const medium = clean(params.get('utm_medium')) || (hostSource(referrer) ? 'social' : 'referral')
    const data: Attribution = {
      source,
      medium,
      campaign: clean(params.get('utm_campaign')),
      content: clean(params.get('utm_content')),
      term: clean(params.get('utm_term')),
      referrer: referrer.slice(0, 500),
      landingPage: `${url.pathname}${url.search}`.slice(0, 300),
      page: url.pathname.slice(0, 200),
      intent: '',
      capturedAt: new Date().toISOString(),
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {
      // Attribution is an enhancement, never block the page.
    }
    return data
  }

  const getAttribution = (page?: string, intent = ''): Attribution => {
    const stored = (() => {
      if (typeof window === 'undefined') return null
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') as Attribution | null
      } catch {
        return null
      }
    })()
    const base = stored || capture()
    return {
      source: base?.source || 'direct',
      medium: base?.medium || 'referral',
      campaign: base?.campaign || '',
      content: base?.content || '',
      term: base?.term || '',
      referrer: base?.referrer || '',
      landingPage: base?.landingPage || '',
      page: (page || base?.page || '').slice(0, 200),
      intent,
      capturedAt: base?.capturedAt || new Date().toISOString(),
    }
  }

  return { capture, getAttribution }
}
