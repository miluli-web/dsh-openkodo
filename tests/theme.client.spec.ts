// @vitest-environment jsdom
/**
 * Native-theme contract: one theme follows the Host tokens, every resolved value
 * keeps a neutral fallback, and the stylesheet only ever reads `--kodo-*`
 * custom properties derived from those tokens.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  KODO_THEME_FALLBACKS,
  KODO_THEME_TOKENS,
  QUOTA_TRACK_PERCENT,
  themeStyle,
  type KodoThemeScheme,
} from '../src/client/presentation.ts'

const SCHEMES: readonly KodoThemeScheme[] = ['dark', 'light']
const CSS_FILES = [
  'src/client/Section.module.css',
  'src/client/UsagePill.module.css',
  'src/client/ModelLabel.module.css',
  'src/client/pages/Page.module.css',
  'src/client/pages/AboutPage.module.css',
  'src/client/pages/OverviewPage.module.css',
  'src/client/pages/SettingsPages.module.css',
]

/** Relative luminance of one `#rrggbb` value. */
function luminance(hex: string): number {
  const channel = (value: number): number => {
    const scaled = value / 255
    return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4
  }
  const raw = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  if (!raw) throw new Error(`Not a six-digit colour: ${hex}`)
  return 0.2126 * channel(parseInt(raw[1]!, 16)) + 0.7152 * channel(parseInt(raw[2]!, 16)) + 0.0722 * channel(parseInt(raw[3]!, 16))
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light! + 0.05) / (dark! + 0.05)
}

describe('native theme tokens', () => {
  it('resolves every surface, text and status token through a Host alias with a fallback', () => {
    for (const scheme of SCHEMES) {
      const tokens = KODO_THEME_TOKENS[scheme]
      const fallback = KODO_THEME_FALLBACKS[scheme]
      for (const key of ['bg', 'surface', 'surface2', 'border', 'text', 'muted', 'accent', 'success', 'warning', 'danger'] as const) {
        expect(tokens[key]).toContain('--dsw-alias-')
        expect(tokens[key]).toContain(fallback[key])
      }
      // The control boundary is the one colour this plugin never takes from Host.
      expect(tokens.borderStrong).toBe(fallback.borderStrong)
    }
  })

  it('keeps the contrast-checked control boundary at 3:1 against its own surfaces', () => {
    for (const scheme of SCHEMES) {
      const fallback = KODO_THEME_FALLBACKS[scheme]
      expect(contrast(fallback.borderStrong, fallback.surface)).toBeGreaterThanOrEqual(3)
      expect(contrast(fallback.borderStrong, fallback.bg)).toBeGreaterThanOrEqual(3)
    }
  })

  it('writes only --kodo-* custom properties, with the track mixed from the text colour', () => {
    for (const scheme of SCHEMES) {
      const style = themeStyle(KODO_THEME_TOKENS[scheme]) as Record<string, string>
      const keys = Object.keys(style)
      expect(keys.length).toBeGreaterThan(20)
      for (const key of keys) expect(key.startsWith('--kodo-')).toBe(true)
      expect(style['--kodo-track']).toContain(`${QUOTA_TRACK_PERCENT}%`)
      expect(style['--kodo-accent']).toBe(KODO_THEME_TOKENS[scheme].accent)
    }
  })

  it('caches one style object per token set', () => {
    expect(themeStyle(KODO_THEME_TOKENS.dark)).toBe(themeStyle(KODO_THEME_TOKENS.dark))
  })
})

describe('client stylesheets', () => {
  it('reads plugin colours from --kodo-* properties only, without overrides or host-hash globals', () => {
    for (const file of CSS_FILES) {
      const css = readFileSync(resolve(file), 'utf8')
      expect(css, file).not.toMatch(/--go-/)
      expect(css, file).not.toMatch(/!important/)
      expect(css, file).not.toMatch(/:global\(/)
      expect(css, file).not.toMatch(/OpenCode|Classic/i)
    }
  })
})
