// @vitest-environment jsdom
/**
 * Layout contracts for the surfaces a reader reports by screenshot.
 *
 * jsdom does not lay anything out, so these assertions pin the declarations that
 * fixed real regressions rather than rendered geometry:
 *
 * - the composer popover is a fixed layer, not an absolutely positioned child of
 *   the composer's stacking context (the home hero painted over it);
 * - the settings page is opaque and isolates its own layer (the hero showed
 *   through the card gaps);
 * - the settings tab strip stays above the cards it scrolls over, and stays at
 *   its natural height instead of being squeezed to a hairline;
 * - the model browser and the capacity grid stack before the dialog clips them.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// The stylesheets are read as text: CSS modules resolve to generated class names
// at build time, so the declarations are what these tests can pin down.
const read = (relative: string): string => readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8')
const section = read('../src/client/Section.module.css')
const pill = read('../src/client/UsagePill.module.css')
const history = read('../src/client/pages/HistoryPage.module.css')
const page = read('../src/client/pages/Page.module.css')

/** Every CSS rule text in a module, in document order. */
function rulesOf(source: string): string[] {
  return source.split('}').map(rule => rule.trim().replace(/\s+/g, ' '))
}

/** The declarations of one class, including its `@container` overrides. */
function declarationsOf(source: string, className: string): string[] {
  return rulesOf(source).filter(rule => rule.includes(`.${className}`))
}

/** Whether any rule declaring `className` also declares `needle`. */
function declares(source: string, className: string, needle: string): boolean {
  return declarationsOf(source, className).some(rule => rule.includes(needle))
}

describe('composer popover', () => {
  it('is a fixed layer with its own stacking above Host chrome', () => {
    expect(declares(pill, 'panel', 'position: fixed')).toBe(true)
    expect(declares(pill, 'panel', 'z-index: 1100')).toBe(true)
    // An absolutely positioned panel is what the hero painted over.
    expect(declares(pill, 'panel', 'position: absolute')).toBe(false)
  })

  it('clamps to the viewport instead of the composer column', () => {
    expect(declares(pill, 'panel', 'max-width: calc(100vw - 24px)')).toBe(true)
  })

  it('keeps its surface reachable on narrow windows', () => {
    expect(declares(pill, 'material', 'background: var(--kodo-popover-bg')).toBe(true)
  })
})

describe('settings page', () => {
  it('paints an opaque surface and isolates its layer', () => {
    // The settings section is a pane of the Host dialog, so it borrows the
    // dialog's own surface; the console page fills the main column instead.
    expect(declares(section, 'page', 'background: var(--kodo-sheet-bg')).toBe(true)
    expect(declares(section, 'page', 'isolation: isolate')).toBe(true)
  })

  it('keeps the tab strip above the cards it scrolls over', () => {
    expect(declares(section, 'pageTabs', 'position: sticky')).toBe(true)
    expect(declares(section, 'pageTabs', 'z-index: 5')).toBe(true)
    // Its height must not come from the panel's flex growth.
    expect(declares(section, 'pageTabs', 'flex: none')).toBe(true)
  })

  it('stacks the model browser before the dialog squeezes it', () => {
    // The narrow rule lives inside a container query; it must mention both panes.
    const stacking = rulesOf(section).filter(rule => rule.includes('.modelLayout')
      && rule.includes('grid-template-columns: minmax(0, 1fr)'))
    expect(stacking.length).toBeGreaterThan(0)
    expect(declares(section, 'capacityGrid', 'grid-template-columns: minmax(0, 1fr)')).toBe(true)
  })
})

describe('console page', () => {
  it('composites the page surface over an opaque fallback', () => {
    expect(declares(page, 'root', 'background: var(--kodo-page-bg')).toBe(true)
  })
})

describe('history page', () => {
  it('collapses its grids on a narrow panel', () => {
    const stats = rulesOf(history).filter(rule => rule.includes('.stats')
      && rule.includes('repeat(2, minmax(0, 1fr))'))
    expect(stats.length).toBeGreaterThan(0)
    const lists = rulesOf(history).filter(rule => rule.includes('.grid2')
      && rule.includes('grid-template-columns: minmax(0, 1fr)'))
    expect(lists.length).toBeGreaterThan(0)
  })

  it('draws the chart with theme tokens rather than fixed colours', () => {
    expect(declares(history, 'bar', 'var(--kodo-text)')).toBe(true)
    expect(declares(history, 'rankFill', 'var(--kodo-text)')).toBe(true)
  })
})
