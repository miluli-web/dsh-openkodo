/**
 * The console's five summary cards, derived from one usage reading.
 *
 * Each card answers a question a reader asks first, in the order they ask it:
 * how much of the plan is spent, what is left, how many requests that took, how
 * many tokens it moved, and what plan renews when. The maths lives here rather
 * than inside the page so it can be tested without rendering, and so the same
 * numbers can be reused by the sidebar card later.
 */
import type { KodoUsage } from '../contracts.ts';
/** What one card shows: a headline figure and its supporting caption. */
export interface SummaryCard {
    /** The large figure. */
    value: string;
    /** The caption under it; absent when the card has nothing to add. */
    caption?: string;
}
/** Everything the summary row needs, or undefined per card when data is absent. */
export interface UsageSummary {
    /** Share of the plan grant this period has consumed. */
    plan: SummaryCard | undefined;
    /** Credits still available, with the pool breakdown. */
    balance: SummaryCard | undefined;
    /** Requests this period. */
    requests: SummaryCard | undefined;
    /** Tokens this period, split into input and output. */
    tokens: SummaryCard | undefined;
    /** The plan's display name and its renewal date. */
    subscription: SummaryCard | undefined;
}
/**
 * Format a count the way the design does: exact below a thousand, then one
 * decimal of a thousand or a million, dropping a trailing `.0`.
 * @param value - a non-negative count.
 * @returns the compact text, or `—` when the count is unusable.
 */
export declare function formatCompact(value: number): string;
/** How one card's figures are rendered for the reader's locale. */
export interface SummaryFormatters {
    /** US dollars from a credit amount, e.g. `$6.55`. */
    money: (amount: number) => string;
    /** An ISO instant as the reader's calendar date. */
    date: (iso: string) => string;
}
/**
 * Build the five cards from one reading.
 *
 * A card is omitted rather than shown with a zero when the gateway did not
 * report its input: a real zero and "unknown" look identical on a dashboard, and
 * a reader cannot tell which they are looking at.
 * @param usage - the normalized usage reading.
 * @param format - the reader's locale-aware renderers.
 * @returns the cards, each absent when its data is.
 */
export declare function summariseUsage(usage: KodoUsage, format: SummaryFormatters): UsageSummary;
