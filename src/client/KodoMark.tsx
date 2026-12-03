/** Sidebar row icon, settings-nav mask and page brand mark for OpenKodo. */
import type { CSSProperties, ReactElement } from 'react'

/**
 * The OpenKodo mark: two open arcs of one concentric pair around a filled
 * centre. Kept as data so the React row icon, the settings-navigation CSS mask
 * and the package icon (`assets/icon.svg`) cannot drift apart.
 */
export const KODO_ROW_GEOMETRY = {
  viewBox: 36,
  strokeWidth: 2.4,
  outer: 'M18 8.5A9.5 9.5 0 1 1 11.893 25.277',
  inner: 'M18 12.5A5.5 5.5 0 1 1 13.237 15.25',
  dot: { cx: 18, cy: 18, r: 1.6 },
} as const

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
    + '<path d="' + glyph.outer + '"/>'
    + '<path d="' + glyph.inner + '"/>'
    + '<circle cx="' + glyph.dot.cx + '" cy="' + glyph.dot.cy + '" r="' + glyph.dot.r + '" fill="#000" stroke="none"/>'
    + '</svg>'
}

/** Monochrome OpenKodo mark, drawn at any size. */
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
      <path d={glyph.outer} stroke="currentColor" strokeWidth={glyph.strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <path d={glyph.inner} stroke="currentColor" strokeWidth={glyph.strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={glyph.dot.cx} cy={glyph.dot.cy} r={glyph.dot.r} fill="currentColor" />
    </svg>
  )
}

/** Colored square mark used by the page header and the About page. */
export function KodoLogo(props: { size?: number; className?: string }): ReactElement {
  const size = props.size ?? 32
  const style: CSSProperties = {
    width: size,
    height: size,
    borderRadius: Math.round(size * 0.28),
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 'none',
    color: '#ffffff',
    background: 'linear-gradient(135deg, rgb(47 158 143), rgb(108 199 184))',
    boxShadow: '0 2px 8px rgba(20, 90, 80, 0.28)',
  }
  return (
    <span className={props.className} style={style} aria-hidden="true">
      <KodoMark size={Math.round(size * 0.56)} />
    </span>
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
