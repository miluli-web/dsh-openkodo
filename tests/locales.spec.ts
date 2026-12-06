/**
 * Locale dictionaries: every language ships the same key set.
 *
 * The English dictionary is the source of truth. Each translation is declared
 * `: typeof en`, so a missing or extra key fails the type check; these tests add
 * the checks a type cannot express — that no value is empty, that every
 * placeholder survives translation, and that the keys that must stay verbatim
 * (brand, env var, protocol) were not translated.
 */
import { describe, expect, it } from 'vitest'
import { de, en, es, fr, ja, zh } from '../src/client/presentation.ts'

/** Every dictionary the plugin registers. */
const DICTIONARIES = { zh, ja, de, fr, es } as const

/**
 * Keys whose value is the same in every language, by design.
 *
 * Brand names, plan labels, bare placeholders and unit abbreviations only —
 * anything a translator may legitimately localise (a "5h" window label becomes
 * 5小时 in Chinese) belongs nowhere in this list.
 */
const IDENTICAL = [
  'nav', 'titleLabel', 'navLabel', 'pageTitle',
  'kodoPlan_lite', 'kodoPlan_go', 'kodoPlan_pro', 'kodoPlan_max',
  'usageCredits', 'usageRequestsCount', 'accountRankBackup',
  'modelBadgeTitle', 'usageFreeCompactUnknown',
] as const

/** Placeholders a value carries, in order. */
function placeholders(text: string): string[] {
  return text.match(/\{\w+\}/g) ?? []
}

describe('dictionaries', () => {
  it('ships every language with the English key set, in the same order', () => {
    const expected = Object.keys(en)
    for (const [code, dictionary] of Object.entries(DICTIONARIES) as [keyof typeof DICTIONARIES, typeof en][]) {
      expect([code, Object.keys(dictionary)]).toEqual([code, expected])
    }
  })

  it('never ships an empty or whitespace-only string', () => {
    for (const [code, dictionary] of Object.entries(DICTIONARIES) as [keyof typeof DICTIONARIES, typeof en][]) {
      const blank = Object.entries(dictionary).filter(([, value]) => value.trim().length === 0).map(([key]) => key)
      expect([code, blank]).toEqual([code, []])
    }
  })

  it('keeps every placeholder of the English text', () => {
    for (const [code, dictionary] of Object.entries(DICTIONARIES) as [keyof typeof DICTIONARIES, typeof en][]) {
      const broken = Object.keys(en).filter(key => {
        const wanted = placeholders(en[key as keyof typeof en])
        const value = String(dictionary[key as keyof typeof en])
        return !wanted.every(token => value.includes(token))
      })
      expect([code, broken]).toEqual([code, []])
    }
  })

  it('leaves the brand, plan names and env references untranslated', () => {
    for (const [code, dictionary] of Object.entries(DICTIONARIES) as [keyof typeof DICTIONARIES, typeof en][]) {
      const value = String(dictionary['accountKeyInvalid' as keyof typeof en])
      // "OpenKodo keys start with ok_live_."
      expect([code, value.includes('ok_live_')]).toEqual([code, true])
      for (const key of IDENTICAL) {
        expect([code, key, String(dictionary[key])]).toEqual([code, key, String(en[key])])
      }
    }
  })

  it('states a price on every plan label, so none reads as a bare name', () => {
    // The plan selector compares tiers side by side, so a label without its
    // price is the odd one out — which is how `Lite` shipped next to `Go ($9.9)`
    // and `Pro ($19.9)`.
    for (const key of ['kodoPlan_lite', 'kodoPlan_go', 'kodoPlan_pro', 'kodoPlan_max'] as const) {
      expect(String(en[key]), key).toMatch(/\(\$[\d.]+\)$/)
    }
  })

  it('keeps the line break in the model badge title', () => {
    // The title is two lines; a translation that drops the newline collapses the
    // tooltip into one run-on line.
    for (const dictionary of [en, ...Object.values(DICTIONARIES)]) {
      expect(String(dictionary.modelBadgeTitle)).toContain('\n')
    }
  })
})
