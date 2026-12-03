/** The catalog badge shown beside OpenKodo models in the picker. */
import { type AccountSettings, type KodoModel, type KodoPlan } from './contracts.ts';
export type CatalogBadgeTone = 'neutral' | 'info' | 'success' | 'warning';
export interface CatalogBadge {
    text: string | {
        readonly en: string;
        readonly [locale: string]: string;
    };
    tone: CatalogBadgeTone;
}
/** The tier requests are sent with: the selected account's plan, else the profile default. */
export declare function resolveActiveKodoPlan(settings: AccountSettings): KodoPlan;
/** `1234` → `1.2K`, `307` → `307`; empty when there is nothing to show. */
export declare function formatCompactCount(value: number): string;
/**
 * Requests one full 5-hour window allows at the pricing page's standard
 * request shape, so the number matches the published estimate.
 * @param input - the model and the tier whose caps apply.
 * @returns the badge, or undefined when the model has no usable tariff.
 */
export declare function resolveModelCatalogBadge(input: {
    model: Pick<KodoModel, 'id' | 'price'>;
    plan: KodoPlan;
}): CatalogBadge | undefined;
