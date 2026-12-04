/** Sidebar row icon, settings-nav mask and page brand mark for OpenKodo. */
import type { ReactElement } from 'react';
/**
 * The OpenKodo mark: a rounded K over the brand accent dot, kept as data so the
 * React row icon, the settings-navigation CSS mask and the package icon
 * (`assets/icon.svg`) cannot drift apart.
 *
 * Coordinates come from the supplied brand sheet (a 51×48 tile holding a 39.5×40
 * square), rescaled so the tile fills a 36-unit box with a one-unit margin.
 */
export declare const KODO_ROW_GEOMETRY: {
    readonly viewBox: 36;
    readonly strokeWidth: 2.8;
    /** Vertical stem of the K. */
    readonly stem: "M8.06 6.12V29.28";
    /** Upper diagonal: from the stem towards the tile's top-right. */
    readonly upper: "M8.49 17.57L17.01 6.98";
    /** Lower diagonal: from the stem towards the tile's bottom-right. */
    readonly lower: "M8.49 17.57L17.96 28.5";
    /** The brand accent dot above the diagonals. */
    readonly dot: {
        readonly cx: 23.9;
        readonly cy: 8.62;
        readonly r: 2.97;
    };
    /** The rounded tile the standalone package icon draws behind the mark. */
    readonly tile: {
        readonly x: 1;
        readonly y: 0.78;
        readonly width: 34;
        readonly height: 34.43;
        readonly radius: 7.32;
    };
};
/** Brand colours of the supplied mark sheet. */
export declare const KODO_BRAND: {
    readonly tile: "#111518";
    readonly ink: "#F5F5F2";
    readonly accent: "#FF7048";
};
/**
 * The row mark as one standalone black SVG, for a CSS `mask-image`.
 * A mask reads alpha only, so every paint is pure black; the visible colour
 * comes from the masked element's `background-color: currentColor`.
 * @returns the self-contained SVG source (needs `xmlns` as a data URI document).
 */
export declare function kodoRowMaskSvg(): string;
/**
 * Monochrome OpenKodo mark, drawn at any size in the surrounding text colour.
 * @param props - square edge in pixels and an optional class.
 * @returns the glyph.
 */
export declare function KodoMark(props: {
    size?: number;
    className?: string;
}): ReactElement;
/**
 * Larger brand mark for the page header and the About page.
 *
 * The strokes inherit the surrounding colour so they follow the host theme, and
 * the accent dot keeps its brand colour in both themes.
 * @param props - square edge in pixels and an optional class.
 * @returns the glyph with the accent dot.
 */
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
