/**
 * The shared footer lane.
 *
 * `sidebar.footer.action` is one non-wrapping flex row that the host owns and
 * every plugin in the profile registers a child into. Whatever width an entry
 * asks for comes out of its neighbours: a card that stacks three quota windows
 * there turned a neighbour's label into `R...`.
 *
 * This entry therefore occupies only the lane's 36px icon seat and floats the
 * reading above the row, so installing the plugin never changes the lane's shape.
 * jsdom lays nothing out, so the assertions pin the declarations that decide it.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const css = readFileSync(resolve(process.cwd(), 'src/client/UsagePill.module.css'), 'utf8')

const ROOT = '.sidebarRoot {'
const WIDE = ".sidebarRoot[data-wide='true']"
const RAIL = ".sidebarRoot[data-wide='false']"
const CARD = ".sidebarRoot[data-wide='true'] .sidebarCard"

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
  it('occupies one icon seat in the lane, in both sidebar states', () => {
    // The lane is shared and does not wrap, so this is the only footprint that
    // cannot change the shape of anybody else's entry.
    for (const selector of [ROOT, WIDE, RAIL]) {
      expect(declarations(selector).get('width')).toBe('36px')
      expect(declarations(selector).get('min-width')).toBe('36px')
    }
  })

  it('never grows into a neighbour seat', () => {
    for (const selector of [ROOT, WIDE, RAIL]) {
      expect(declarations(selector).get('flex')).toBe('none')
    }
  })

  it('keeps the lane gap the shared contract expects', () => {
    // Neighbouring seats sit 4px apart, i.e. 2px of margin per side.
    expect(declarations(ROOT).get('margin')).toBe('0 2px')
  })

  it('anchors the reading out of the row rather than inside it', () => {
    // `position: absolute` is what makes the card cost the lane nothing.
    const card = declarations(CARD)
    expect(card.get('position')).toBe('absolute')
    expect(card.get('z-index')).toBe('40')
    // It opens upward from the seat so the sidebar's own footer stays clear.
    expect(card.get('bottom')).toBe('calc(100% + 6px)')
    // Centred on the seat, because a left-anchored 248px card would push past the
    // sidebar's own clipped edge.
    expect(card.get('left')).toBe('50%')
  })

  it('gives the card a fixed reading width of its own', () => {
    // Free of the lane, the card can use the width three window rows need. It is
    // also sized for its head: the wordmark, the account badge and the two
    // buttons need 240px plus padding, and at 216px the title read `OpenKo...`.
    const card = declarations(CARD)
    expect(card.get('width')).toBe('248px')
    // Capped against the sidebar, not only the viewport, so a narrow sidebar
    // shrinks the card instead of letting it overflow.
    expect(card.get('max-width')).toBe('min(calc(100vw - 24px), calc(100% + 32px))')
  })

  it('is wide enough for its head to read in full', () => {
    // The head holds the wordmark, the account badge and two buttons. A card
    // narrower than their sum truncates the title, which is what 216px did.
    // The selectors carry their `{`: `.sidebarRefresh` alone matches the
    // `[data-close]` variant first, which declares no `flex`.
    const title = declarations('.sidebarHead > strong {')
    const badge = declarations('.sidebarBadge {')
    const button = declarations('.sidebarRefresh {')
    // The pieces all have to be able to shrink on a narrow sidebar...
    expect(title.get('flex')).toBe('0 1 auto')
    expect(title.get('text-overflow')).toBe('ellipsis')
    expect(badge.get('min-width')).toBe('0')
    expect(button.get('flex')).toBe('none')
    // ...while the card's own width gives them room in the common case.
    expect(declarations(CARD).get('width')).toBe('248px')
  })

  it('shows only while opened, so nothing can reopen what was just closed', () => {
    const card = declarations(CARD)
    expect(card.get('visibility')).toBe('hidden')
    const clean = css.replace(/\/\*[\s\S]*?\*\//g, '')
    // `data-open` is the only trigger. Hover and focus were tried first and each
    // reopened the card the reader had just collapsed: the pointer rests inside
    // it and the focus lands on the button that was pressed.
    expect(clean).toContain("[data-open='true'] .sidebarCard")
    expect(clean).not.toContain(':hover .sidebarCard')
    expect(clean).not.toContain('.sidebarCard:focus-within')
  })

  it('caps its height on the inner body, so the account picker is not clipped', () => {
    // It opens upward from a footer at the bottom of the pane, so an uncapped
    // card would run off the top on a small window. The cap and the scroll live
    // on the body rather than the card, because the card's own account picker
    // opens upward from inside it and `overflow` on the card would cut it off.
    expect(declarations(CARD).has('overflow')).toBe(false)
    const body = declarations(".sidebarRoot[data-wide='true'] .sidebarCard > .sidebarCardBody")
    expect(body.get('max-height')).toBe('min(70vh, 320px)')
    expect(body.get('overflow')).toBe('hidden auto')
  })

  it('respects a reduced-motion preference', () => {
    const clean = css.replace(/\/\*[\s\S]*?\*\//g, '')
    expect(clean).toContain('prefers-reduced-motion')
  })
})
