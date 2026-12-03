/** Sidebar row icon, settings-nav mask and page brand mark for OpenKodo. */
import type { ReactElement } from 'react';
/**
 * The OpenKodo mark: two open arcs of one concentric pair around a filled
 * centre. Kept as data so the React row icon, the settings-navigation CSS mask
 * and the package icon (`assets/icon.svg`) cannot drift apart.
 */
export declare const KODO_ROW_GEOMETRY: {
    readonly viewBox: 36;
    readonly strokeWidth: 2.4;
    readonly outer: "M18 8.5A9.5 9.5 0 1 1 11.893 25.277";
    readonly inner: "M18 12.5A5.5 5.5 0 1 1 13.237 15.25";
    readonly dot: {
        readonly cx: 18;
        readonly cy: 18;
        readonly r: 1.6;
    };
};
/**
 * The row mark as one standalone black SVG, for a CSS `mask-image`.
 * A mask reads alpha only, so every paint is pure black; the visible colour
 * comes from the masked element's `background-color: currentColor`.
 * @returns the self-contained SVG source (needs `xmlns` as a data URI document).
 */
export declare function kodoRowMaskSvg(): string;
/** Monochrome OpenKodo mark, drawn at any size. */
export declare function KodoMark(props: {
    size?: number;
    className?: string;
}): ReactElement;
/** Colored square mark used by the page header and the About page. */
export declare function KodoLogo(props: {
    size?: number;
    className?: string;
}): ReactElement;
/**
 * Sidebar row occupant: the host supplies the square edge and the active flag;
 * the icon inherits currentColor so the host's selected colour applies.
 * @param owner - slot owner props (the settings nav icon seat passes `size` too).
 * @returns the monochrome mark.
 */
export declare function KodoRowIcon(owner: {
    size?: number;
    active?: boolean;
}): ReactElement;
