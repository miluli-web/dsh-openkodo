/**
 * Geometry for the wide sidebar quota card.
 *
 * `sidebar.footer.action` hands the entry one 36px seat inside a flex lane the
 * host owns, so the card's containing block is that seat and CSS alone cannot
 * know how wide the sidebar is. Measuring the lane instead lets the reading match
 * the pane: a fixed 216px card either overflowed the pane's clipped edge or left
 * a visible gap under it once the sidebar was resized.
 */

/** The card's offset from its seat and the width it should take. */
export interface CardBox {
  /** Distance from the seat's left edge to the lane's left edge, in CSS pixels. */
  left: number
  /** Card width in CSS pixels. */
  width: number
}

/** Below this a card cannot hold a label, a bar and a percentage on one row. */
export const MIN_CARD_WIDTH = 120

/** A "lane" wider than this is the application shell: the walk-up overshot. */
export const MAX_LANE_WIDTH = 640

/** Viewport margin the card keeps on its right edge. */
const VIEWPORT_MARGIN = 24

/**
 * Card offset and width derived from the seat and the lane that holds it.
 *
 * `left` is relative to the seat, because the seat is the card's containing
 * block. A zero-width or oversized lane means the layout was not measured yet
 * (first paint, jsdom), so `undefined` is returned and the stylesheet's fixed
 * fallback stays in charge rather than the card collapsing to nothing.
 *
 * @param seat - The seat's viewport rectangle.
 * @param lane - The lane's viewport rectangle, when it exists.
 * @param viewportWidth - Current viewport width, used to keep the card on screen.
 * @returns The card box, or `undefined` when the lane cannot be measured.
 */
export function sidebarCardBox(
  seat: { left: number; width: number },
  lane: { left: number; width: number } | undefined | null,
  viewportWidth: number,
): CardBox | undefined {
  if (!lane || !Number.isFinite(lane.left) || !Number.isFinite(lane.width)) return undefined
  // The lane hugs its seats until the pane is laid out; measure again later.
  if (lane.width < MIN_CARD_WIDTH || lane.width > MAX_LANE_WIDTH) return undefined
  // Negative when another plugin's seat comes first: the card still starts at the
  // lane's left edge rather than at its own seat, so it never runs past the pane.
  const left = Math.round(lane.left - seat.left)
  // A card wider than the room to the viewport edge would be clipped there.
  const room = Math.round(viewportWidth - VIEWPORT_MARGIN - lane.left)
  const width = Math.min(Math.round(lane.width), room)
  return width >= MIN_CARD_WIDTH ? { left, width } : undefined
}
