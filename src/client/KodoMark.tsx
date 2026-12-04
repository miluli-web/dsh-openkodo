/** Sidebar row icon, settings-nav mask and page brand mark for OpenKodo. */
import type { CSSProperties, ReactElement } from 'react'

/**
 * The OpenKodo mark: a rounded K over the brand accent dot, kept as data so the
 * React row icon, the settings-navigation CSS mask and the package icon
 * (`assets/icon.svg`) cannot drift apart.
 *
 * Coordinates come from the supplied brand sheet (a 51×48 tile holding a 39.5×40
 * square), rescaled so the tile fills a 36-unit box with a one-unit margin.
 */
export const KODO_ROW_GEOMETRY = {
  viewBox: 36,
  strokeWidth: 2.8,
  /** Vertical stem of the K. */
  stem: 'M8.06 6.12V29.28',
  /** Upper diagonal: from the stem towards the tile's top-right. */
  upper: 'M8.49 17.57L17.01 6.98',
  /** Lower diagonal: from the stem towards the tile's bottom-right. */
  lower: 'M8.49 17.57L17.96 28.5',
  /** The brand accent dot above the diagonals. */
  dot: { cx: 23.9, cy: 8.62, r: 2.97 },
  /** The rounded tile the standalone package icon draws behind the mark. */
  tile: { x: 1, y: 0.78, width: 34, height: 34.43, radius: 7.32 },
} as const

/** Brand colours of the supplied mark sheet. */
export const KODO_BRAND = {
  tile: '#111518',
  ink: '#F5F5F2',
  accent: '#FF7048',
} as const

/** The three glyph strokes, in drawing order. */
const STROKES = [KODO_ROW_GEOMETRY.stem, KODO_ROW_GEOMETRY.upper, KODO_ROW_GEOMETRY.lower] as const

/**
 * The row mark as one standalone black SVG, for a CSS `mask-image`.
 * A mask reads alpha only, so every paint is pure black; the visible colour
 * comes from the masked element's `background-color: currentColor`.
 * @returns the self-contained SVG source (needs `xmlns` as a data URI document).
 */
export function kodoRowMaskSvg(): string {
  const glyph = KODO_ROW_GEOMETRY
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + glyph.viewBox + ' ' + glyph.viewBox + '" fill="none" '
    + 'stroke="#000" stroke-width="' + glyph.strokeWidth + '" stroke-linecap="round" stroke-linejoin="round">'
    + STROKES.map(d => '<path d="' + d + '"/>').join('')
    + '<circle cx="' + glyph.dot.cx + '" cy="' + glyph.dot.cy + '" r="' + glyph.dot.r + '" fill="#000" stroke="none"/>'
    + '</svg>'
}

/**
 * Monochrome OpenKodo mark, drawn at any size in the surrounding text colour.
 * @param props - square edge in pixels and an optional class.
 * @returns the glyph.
 */
export function KodoMark(props: { size?: number; className?: string }): ReactElement {
  const size = props.size ?? 16
  const glyph = KODO_ROW_GEOMETRY
  return (
    <svg
      viewBox={'0 0 ' + glyph.viewBox + ' ' + glyph.viewBox}
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className={props.className}
      style={{ display: 'block' }}
    >
      {STROKES.map(d => <path
        key={d}
        d={d}
        stroke="currentColor"
        strokeWidth={glyph.strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />)}
      <circle cx={glyph.dot.cx} cy={glyph.dot.cy} r={glyph.dot.r} fill="currentColor" />
    </svg>
  )
}

/**
 * Larger brand mark for the page header and the About page.
 *
 * The strokes inherit the surrounding colour so they follow the host theme, and
 * the accent dot keeps its brand colour in both themes.
 * @param props - square edge in pixels and an optional class.
 * @returns the glyph with the accent dot.
 */
export function KodoLogo(props: { size?: number; className?: string }): ReactElement {
  const size = props.size ?? 32
  const glyph = KODO_ROW_GEOMETRY
  const style: CSSProperties = { display: 'block' }
  return (
    <svg
      viewBox={'0 0 ' + glyph.viewBox + ' ' + glyph.viewBox}
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className={props.className}
      style={style}
    >
      {STROKES.map(d => <path
        key={d}
        d={d}
        stroke="currentColor"
        strokeWidth={glyph.strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />)}
      <circle cx={glyph.dot.cx} cy={glyph.dot.cy} r={glyph.dot.r} fill={KODO_BRAND.accent} />
    </svg>
  )
}

/**
 * Sidebar row occupant: the host supplies the square edge and the active flag;
 * the icon inherits currentColor so the host's selected colour applies.
 * @param owner - slot owner props (the settings nav icon seat passes `size` too).
 * @returns the monochrome mark.
 */
export function KodoRowIcon(owner: { size?: number; active?: boolean }): ReactElement {
  return <KodoMark size={owner.size ?? 16} />
}
