// @vitest-environment jsdom
/**
 * Contract tests for the OpenKodo marks: the sidebar row icon, the page brand
 * mark, the settings-navigation mask and the SVG package icon. The mark is a
 * rounded K with the brand accent dot; pinning its geometry keeps a later
 * refactor from silently reverting to another glyph.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { KODO_BRAND, KODO_ROW_GEOMETRY, KodoLogo, KodoMark, KodoRowIcon, kodoRowMaskSvg } from '../src/client/KodoMark.tsx'

afterEach(() => { cleanup() })

const STEM = 'M8.06 6.12V29.28'
const UPPER = 'M8.49 17.57L17.01 6.98'
const LOWER = 'M8.49 17.57L17.96 28.5'
const STROKES = [STEM, UPPER, LOWER]

describe('sidebar row mark', () => {
  it('renders the three K strokes and the accent dot in a 36-unit box', () => {
    const { container } = render(<KodoRowIcon size={16} />)
    const svg = container.querySelector('svg') as SVGElement
    expect(svg).not.toBeNull()
    expect(svg.getAttribute('viewBox')).toBe('0 0 36 36')
    expect(svg.getAttribute('width')).toBe('16')
    expect(svg.getAttribute('height')).toBe('16')
    expect(svg.getAttribute('fill')).toBe('none')
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect(svg.style.display).toBe('block')

    const paths = [...container.querySelectorAll('path')] as SVGPathElement[]
    expect(paths).toHaveLength(3)
    expect(paths.map(path => path.getAttribute('d'))).toEqual(STROKES)
    for (const path of paths) {
      expect(path.getAttribute('stroke')).toBe('currentColor')
      expect(path.getAttribute('stroke-width')).toBe('2.8')
      expect(path.getAttribute('stroke-linecap')).toBe('round')
      expect(path.getAttribute('stroke-linejoin')).toBe('round')
    }

    const circles = [...container.querySelectorAll('circle')]
    expect(circles).toHaveLength(1)
    const dot = circles[0] as SVGElement
    expect(dot.getAttribute('cx')).toBe('23.9')
    expect(dot.getAttribute('cy')).toBe('8.62')
    expect(dot.getAttribute('r')).toBe('2.97')
    expect(dot.getAttribute('fill')).toBe('currentColor')
  })

  it('honours the expanded, collapsed and default host sizes', () => {
    const renderAt = (size?: number) => {
      const { container, unmount } = render(size === undefined ? <KodoRowIcon /> : <KodoRowIcon size={size} />)
      const svg = container.querySelector('svg') as SVGElement
      const size_ = [svg.getAttribute('width'), svg.getAttribute('height')]
      unmount()
      return size_
    }
    expect(renderAt()).toEqual(['16', '16'])
    expect(renderAt(16)).toEqual(['16', '16'])
    expect(renderAt(18)).toEqual(['18', '18'])
    expect(renderAt(24)).toEqual(['24', '24'])
  })

  it('inherits the host colour and never bakes one in', () => {
    const { container } = render(<KodoRowIcon size={18} />)
    expect(container.innerHTML).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgb\(|hsl\(/)
    expect(container.innerHTML).toContain('currentColor')
  })

  it('keeps the same geometry when the host marks the row active', () => {
    const idle = render(<KodoRowIcon size={16} />)
    const idleHtml = idle.container.innerHTML
    idle.unmount()
    const active = render(<KodoRowIcon size={16} active />)
    expect(active.container.innerHTML).toBe(idleHtml)
  })
})

describe('page brand mark', () => {
  it('draws the same strokes with the brand accent dot', () => {
    const { container } = render(<KodoLogo size={32} />)
    const mark = container.querySelector('svg') as SVGElement
    expect(mark).not.toBeNull()
    expect(mark.getAttribute('viewBox')).toBe('0 0 36 36')
    expect(mark.getAttribute('width')).toBe('32')
    expect(mark.getAttribute('height')).toBe('32')
    expect(mark.getAttribute('aria-hidden')).toBe('true')

    const paths = [...mark.querySelectorAll('path')] as SVGPathElement[]
    expect(paths.map(path => path.getAttribute('d'))).toEqual(STROKES)
    for (const path of paths) expect(path.getAttribute('stroke')).toBe('currentColor')
    const dot = mark.querySelector('circle') as SVGElement
    expect(dot.getAttribute('fill')).toBe(KODO_BRAND.accent)
    // Only the dot paints a literal colour: the strokes stay theme-driven.
    expect(mark.innerHTML.match(/#[0-9a-fA-F]{6}/g)).toEqual([KODO_BRAND.accent])
  })

  it('scales the mark with the requested size', () => {
    const { container } = render(<KodoLogo size={64} />)
    const mark = container.querySelector('svg') as SVGElement
    expect(mark.getAttribute('width')).toBe('64')
    expect(mark.getAttribute('height')).toBe('64')
  })

  it('renders the standalone mark at its requested size', () => {
    const { container } = render(<KodoMark size={24} />)
    const mark = container.querySelector('svg') as SVGElement
    expect(mark.getAttribute('viewBox')).toBe('0 0 36 36')
    expect(mark.getAttribute('width')).toBe('24')
    expect(mark.getAttribute('height')).toBe('24')
    expect(mark.getAttribute('aria-hidden')).toBe('true')
  })
})

describe('settings navigation mask', () => {
  it('is a standalone black SVG carrying the same geometry', () => {
    const svg = kodoRowMaskSvg()
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"')
    expect(svg).toContain(`viewBox="0 0 ${KODO_ROW_GEOMETRY.viewBox} ${KODO_ROW_GEOMETRY.viewBox}"`)
    for (const d of STROKES) expect(svg).toContain(`d="${d}"`)
    expect(svg).toContain('cx="23.9" cy="8.62" r="2.97"')
    // A mask reads alpha only, so nothing may paint anything but black.
    expect(svg).not.toMatch(/currentColor|#[0-9a-fA-F]{3,8}(?!")|rgb\(/)
    expect(svg.match(/#000/g)?.length).toBeGreaterThanOrEqual(2)
  })
})

describe('package icon', () => {
  const source = readFileSync(resolve('assets/icon.svg'), 'utf8')
  const root = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement
  const paths = [...root.querySelectorAll('path')]
  const dot = root.querySelector('circle')
  const tile = root.querySelector('rect')

  it('is the manifest icon and ships in the package', () => {
    const pkg = JSON.parse(readFileSync(resolve('package.json'), 'utf8'))
    expect(pkg.icon).toBe('assets/icon.svg')
    expect(pkg.files).toContain('assets/icon.svg')
  })

  it('draws the same strokes and dot on the brand tile', () => {
    expect(root.getAttribute('viewBox')).toBe('0 0 36 36')
    expect(paths.map(path => path.getAttribute('d'))).toEqual(STROKES)
    expect(dot?.getAttribute('cx')).toBe(String(KODO_ROW_GEOMETRY.dot.cx))
    expect(dot?.getAttribute('cy')).toBe(String(KODO_ROW_GEOMETRY.dot.cy))
    expect(dot?.getAttribute('fill')).toBe(KODO_BRAND.accent)
    // The standalone image keeps the supplied rounded tile behind the mark.
    expect(tile?.getAttribute('fill')).toBe(KODO_BRAND.tile)
    expect(tile?.getAttribute('rx')).toBe(String(KODO_ROW_GEOMETRY.tile.radius))
    expect(tile?.getAttribute('width')).toBe(String(KODO_ROW_GEOMETRY.tile.width))
  })

  it('renders as a standalone image: no inherited colour, script, style or external reference', () => {
    expect(source).not.toMatch(/currentColor|<script\b|<style\b|<foreignObject\b|\bhref\s*=|@import|url\(\s*['"]?https?:/i)
    expect(root.querySelector('parsererror')).toBeNull()
  })
})
