/**
 * The shared footer lane.
 *
 * `sidebar.footer.action` is one horizontal flex row owned by the host, and every
 * plugin in the profile registers a child into it. An entry that declares the
 * full row takes the space its neighbours need: a plugin that rendered fine on
 * its own was reduced to a truncated letter next to this card.
 *
 * jsdom does not lay anything out, so these assertions pin the declarations that
 * decide who gets the row rather than rendered geometry.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const css = readFileSync(resolve(process.cwd(), 'src/client/UsagePill.module.css'), 'utf8')

/** The three selectors this entry uses for its lane states. */
const ROOT = '.sidebarRoot {'
const WIDE = ".sidebarRoot[data-wide='true']"
const RAIL = ".sidebarRoot[data-wide='false']"

/** The declaration block of one selector, comments stripped. */
function block(selector: string): string {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const at = clean.indexOf(selector)
  if (at < 0) throw new Error('selector missing: ' + selector)
  const open = clean.indexOf('{', at)
  const close = clean.indexOf('}', open)
  return clean.slice(open + 1, close).replace(/\s+/g, ' ').trim()
}

/** Split a declaration block into `property: value` pairs. */
function declarations(selector: string): Map<string, string> {
  const map = new Map<string, string>()
  for (const part of block(selector).split(';')) {
    const colon = part.indexOf(':')
    if (colon < 0) continue
    map.set(part.slice(0, colon).trim(), part.slice(colon + 1).trim())
  }
  return map
}

describe('shared footer lane contract', () => {
  it('does not claim the row from the plugins next to it', () => {
    // The regression: `width: 100%` on the expanded entry made this card the
    // whole lane, so a neighbour rendered as a couple of letters.
    expect(declarations(WIDE).get('width')).toBe('fit-content')
    expect(declarations(WIDE).get('width')).not.toBe('100%')
  })

  it('cannot be stretched past its content', () => {
    // `flex-grow` must stay 0 in every state, or the lane hands this entry space
    // at its neighbours' expense.
    for (const selector of [ROOT, WIDE, RAIL]) {
      const flex = declarations(selector).get('flex') ?? ''
      const grow = flex === 'none' ? '0' : flex.split(' ')[0]
      expect(grow).toBe('0')
    }
  })

  it('keeps the icon floor and the lane gap in every state', () => {
    for (const selector of [ROOT, WIDE, RAIL]) {
      expect(declarations(selector).get('min-width')).toBe('36px')
    }
    // The shared contract spaces neighbouring seats 4px apart.
    expect(declarations(ROOT).get('margin')).toBe('0 2px')
  })

  it('caps the expanded card at the lane width so it can never overflow', () => {
    expect(declarations(WIDE).get('max-width')).toBe('100%')
  })

  it('lets the expanded card grow vertically, since it is not a label row', () => {
    // Three windows, a guardrail and a reset stamp: capping this at the lane's
    // 42px single-row height would clip the whole reading.
    expect(declarations(WIDE).has('height')).toBe(false)
    expect(declarations(RAIL).get('height')).toBe('36px')
  })
})
