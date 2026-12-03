import { type KodoModel, type KodoPlan } from '../contracts.ts';
import { type en } from './presentation.ts';
export type BadgeTranslate = (key: keyof typeof en, params?: Record<string, unknown>) => string;
export { resolveActiveKodoPlan } from '../model-badge.ts';
export interface ModelRequestBadge {
    readonly text: string;
    readonly title: string;
    readonly ariaLabel: string;
    readonly tone: 'neutral';
}
/**
 * Build the compact list badge and its descriptive tooltip for one model.
 *
 * The number is the pricing page's standard request shape, so it matches the
 * published estimate; the tooltip states that basis and the tier's 5-hour cap.
 * @param input - the catalog entry, the tier whose caps apply and the translator.
 * @returns the badge, or undefined when the model has no usable tariff.
 */
export declare function resolveModelRequestBadge(input: {
    model: Pick<KodoModel, 'id' | 'price'>;
    plan: KodoPlan;
    t: BadgeTranslate;
    locale?: string;
}): ModelRequestBadge | undefined;
/**
 * Subscribe to a clock that ticks at the next UTC midnight (the boundary the
 * seven-day NEW badge uses) and whenever the document regains visibility.
 * @returns the current time in milliseconds.
 */
export declare function useUtcDayClock(): number;
