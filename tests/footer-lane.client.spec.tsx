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
import { MIN_CARD_WIDTH, sidebarCardBox } from '../src/client/sidebar-card-box.ts'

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
    // Docked to the lane's leading edge, not centred on the seat: the lane starts
    // at the pane's own left inset (a 36px seat near x=8 in a 250px sidebar), so a
    // centred 216px card left its first ~83px — every window label — past the
    // clipped left edge.
    expect(card.get('left')).toBe('0')
    expect(card.get('transform')).toBe('translateY(4px)')
  })

  it('keeps a reading width for the first paint, before the lane is measured', () => {
    // `sidebar-card-box.ts` passes the measured pane width inline; these
    // declarations are the fallback a frame before that measurement lands.
    expect(declarations(CARD).get('width')).toBe('216px')
    expect(declarations(CARD).get('max-width')).toBe('calc(100vw - 24px)')
  })

  it('keeps the wordmark inside the head at the card width it has', () => {
    // The card is only as wide as the footer lane it docks to, not the 216px it
    // used to assume, so the head stacks: the wordmark shares row one with the two
    // buttons and the account control owns row two.
    expect(declarations('.sidebarCardHead {').get('flex-direction')).toBe('column')
    expect(declarations('.sidebarAccountRow {').get('display')).toBe('flex')
    // The control spans its row, which is what stops the account name, its
    // session-main tag and the chevron from being squeezed into an ellipsis.
    expect(declarations('.sidebarAccountRow .sidebarPicker,').get('flex')).toBe('1 1 auto')
    const title = declarations('.sidebarHead > strong {')
    expect(title.get('font-size')).toBe('13px')
    expect(title.get('text-overflow')).toBe('ellipsis')
    // Still allowed to shrink rather than push a neighbour out of the lane.
    expect(title.get('flex')).toBe('0 1 auto')
  })

  it('shows only while opened, so nothing can reopen what was just closed', () => {
    const card = declarations(CARD)
    expect(card.get('visibility')).toBe('hidden')
    // Opening reveals the card without moving it sideways: it stays docked to the
    // seat's leading edge, which is what keeps it inside the pane.
    const open = declarations(".sidebarRoot[data-wide='true'][data-open='true'] .sidebarCard")
    expect(open.get('transform')).toBe('translateY(0)')
    expect(open.get('visibility')).toBe('visible')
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

/**
 * The card's measured geometry.
 *
 * The lane is the host's, so its width is only known at runtime; these cases pin
 * the arithmetic that turns two rectangles into the card's offset and width.
 */
describe('wide sidebar card geometry', () => {
  // A 36px seat at the pane's 8px inset, in a 250px sidebar.
  const seat = { left: 8, width: 36 }
  const lane = { left: 8, width: 234 }

  it('spans the lane from its leading edge', () => {
    expect(sidebarCardBox(seat, lane, 1600)).toEqual({ left: 0, width: 234 })
  })

  it('starts at the lane, not at its own seat, when another seat comes first', () => {
    // Second seat in the lane: the card must still cover the pane's width, which
    // means reaching back to the left of its own seat.
    expect(sidebarCardBox({ left: 108, width: 36 }, lane, 1600)).toEqual({ left: -100, width: 234 })
  })

  it('stops short of the viewport edge on a narrow window', () => {
    expect(sidebarCardBox(seat, lane, 220)).toEqual({ left: 0, width: 188 })
  })

  it('leaves the stylesheet fallback in charge until the lane can be measured', () => {
    // First paint and jsdom both report a lane that is not laid out yet.
    expect(sidebarCardBox(seat, undefined, 1600)).toBeUndefined()
    expect(sidebarCardBox(seat, { left: 0, width: 0 }, 1600)).toBeUndefined()
    expect(sidebarCardBox(seat, { left: 0, width: MIN_CARD_WIDTH - 1 }, 1600)).toBeUndefined()
    // Anything as wide as the application shell is not the sidebar lane.
    expect(sidebarCardBox(seat, { left: 0, width: 900 }, 1600)).toBeUndefined()
  })
})
