/** OpenKodo public-catalog tariffs, normalized to US dollars per million tokens. */
import type { KodoModelPrice } from './contracts.ts';
export { validReleaseDate } from './contracts.ts';
/**
 * Read one public-catalog row's text tariff.
 *
 * A tariff is display-and-estimate only: a malformed row drops the price, never
 * the model. Cache reads fall back to zero, which the estimator reads as "no
 * published cache discount" and prices at the input rate.
 * @param row - one `models[]` entry of `GET /api/public/models`.
 * @returns the normalized tariff, or undefined when input or output is unusable.
 */
export declare function readModelCost(row: Record<string, unknown>): KodoModelPrice | undefined;
