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
    left: number;
    /** Card width in CSS pixels. */
    width: number;
}
/** Below this a card cannot hold a label, a bar and a percentage on one row. */
export declare const MIN_CARD_WIDTH = 120;
/** A "lane" wider than this is the application shell: the walk-up overshot. */
export declare const MAX_LANE_WIDTH = 640;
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
export declare function sidebarCardBox(seat: {
    left: number;
    width: number;
}, lane: {
    left: number;
    width: number;
} | undefined | null, viewportWidth: number): CardBox | undefined;
