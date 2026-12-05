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
/**
 * The multiplier badge beside a model in the picker.
 *
 * It reads how much of the monthly pool one standard request consumes, relative
 * to the request that pool is sized for: `1.00×` is the baseline `0.83×` is
 * cheaper and `34×` far dearer. The absolute request count moved to the console,
 * where the tier's caps and the workload profile are visible; the picker shows
 * the ratio, which does not change with the tier.
 * @param input - the model whose published tariff is priced and the tier whose pool anchors the ratio.
 * @returns the badge, or undefined when the model publishes no usable tariff.
 */
export declare function resolveModelCatalogBadge(input: {
    model: Pick<KodoModel, 'id' | 'price'>;
    plan: KodoPlan;
}): CatalogBadge | undefined;
