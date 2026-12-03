// @vitest-environment jsdom
/**
 * Contract tests for the OpenKodo marks: the sidebar row icon, the page brand
 * tile, the settings-navigation mask and the SVG package icon. The row icon is
 * two open arcs of one concentric pair around a filled centre; pinning its
 * geometry keeps a later refactor from silently reverting to another glyph.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { KODO_ROW_GEOMETRY, KodoLogo, KodoMark, KodoRowIcon, kodoRowMaskSvg } from '../src/client/KodoMark.tsx'

afterEach(() => { cleanup() })

const OUTER_ARC = 'M18 8.5A9.5 9.5 0 1 1 11.893 25.277'
const INNER_ARC = 'M18 12.5A5.5 5.5 0 1 1 13.237 15.25'

describe('sidebar row mark', () => {
  it('renders the two arcs and the centre dot in a 36-unit box', () => {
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
    expect(paths).toHaveLength(2)
    expect(paths[0]!.getAttribute('d')).toBe(OUTER_ARC)
    expect(paths[1]!.getAttribute('d')).toBe(INNER_ARC)
    for (const path of paths) {
      expect(path.getAttribute('stroke')).toBe('currentColor')
      expect(path.getAttribute('stroke-width')).toBe('2.4')
      expect(path.getAttribute('stroke-linecap')).toBe('round')
      expect(path.getAttribute('stroke-linejoin')).toBe('round')
    }

    const circles = [...container.querySelectorAll('circle')]
    expect(circles).toHaveLength(1)
    const dot = circles[0] as SVGElement
    expect(dot.getAttribute('cx')).toBe('18')
    expect(dot.getAttribute('cy')).toBe('18')
    expect(dot.getAttribute('r')).toBe('1.6')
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
  it('keeps the mark inside the coloured tile', () => {
    const { container } = render(<KodoLogo size={32} />)
    const tile = container.querySelector('span') as HTMLElement
    expect(tile).not.toBeNull()
    expect(tile.style.background).toContain('linear-gradient')
    expect(tile.getAttribute('aria-hidden')).toBe('true')

    const mark = tile.querySelector('svg') as SVGElement
    expect(mark.getAttribute('viewBox')).toBe('0 0 36 36')
    expect(mark.getAttribute('width')).toBe('18')
    expect(mark.getAttribute('height')).toBe('18')
    expect(mark.querySelectorAll('path')).toHaveLength(2)
    expect(mark.querySelectorAll('circle')).toHaveLength(1)
  })

  it('scales the nested mark with the tile', () => {
    const { container } = render(<KodoLogo size={64} />)
    const mark = container.querySelector('svg') as SVGElement
    expect(mark.getAttribute('width')).toBe('36')
    expect(mark.getAttribute('height')).toBe('36')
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
    expect(svg).toContain(`d="${KODO_ROW_GEOMETRY.outer}"`)
    expect(svg).toContain(`d="${KODO_ROW_GEOMETRY.inner}"`)
    expect(svg).toContain('cx="18" cy="18" r="1.6"')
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

  it('is the manifest icon and ships in the package', () => {
    const pkg = JSON.parse(readFileSync(resolve('package.json'), 'utf8'))
    expect(pkg.icon).toBe('assets/icon.svg')
    expect(pkg.files).toContain('assets/icon.svg')
  })

  it('draws the same outer arc and centre dot as the row icon', () => {
    expect(root.getAttribute('viewBox')).toBe('0 0 36 36')
    expect(paths[0]?.getAttribute('d')).toBe(KODO_ROW_GEOMETRY.outer)
    expect(dot?.getAttribute('cx')).toBe(String(KODO_ROW_GEOMETRY.dot.cx))
    expect(dot?.getAttribute('cy')).toBe(String(KODO_ROW_GEOMETRY.dot.cy))
  })

  it('renders as a standalone image: no inherited colour, script, style or external reference', () => {
    expect(source).not.toMatch(/currentColor|<script\b|<style\b|<foreignObject\b|\bhref\s*=|@import|url\(\s*['"]?https?:/i)
    expect(root.querySelector('parsererror')).toBeNull()
  })
})
