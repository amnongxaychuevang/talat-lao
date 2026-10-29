import lo from '~/locales/lo'
import en from '~/locales/en'
import th from '~/locales/th'

type Locale = 'lo' | 'en' | 'th'

const messages: Record<Locale, typeof lo> = { lo, en, th }

const LOCALE_KEY = 'app_locale'

const currentLocale = ref<Locale>('lo')

// Apply lang attribute to document
const applyLocaleAttribute = (locale: Locale) => {
  if (import.meta.client) {
    document.documentElement.setAttribute('lang', locale)
  }
}

// Load saved locale on init
if (import.meta.client) {
  const saved = localStorage.getItem(LOCALE_KEY) as Locale | null
  const mode = saved && ['lo', 'en', 'th'].includes(saved) ? saved : 'lo'
  currentLocale.value = mode
  applyLocaleAttribute(mode)
}

export const useI18n = () => {
  const setLocale = (locale: Locale) => {
    currentLocale.value = locale
    if (import.meta.client) {
      localStorage.setItem(LOCALE_KEY, locale)
      applyLocaleAttribute(locale)
    }
  }

  const t = (key: string): string => {
    const keys = key.split('.')
    let result: any = messages[currentLocale.value]
    for (const k of keys) {
      result = result?.[k]
    }
    return result ?? key
  }

  const localeLabel: Record<Locale, string> = {
    lo: '🇱🇦 ລາວ',
    en: '🇬🇧 English',
    th: '🇹🇭 ไทย',
  }

  return {
    locale: currentLocale,
    setLocale,
    t,
    localeLabel,
    availableLocales: ['lo', 'en', 'th'] as Locale[]
  }
}
