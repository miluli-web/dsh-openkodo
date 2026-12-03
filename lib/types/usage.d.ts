/** OpenKodo plugin-usage responses, normalized to the plugin's wire shape. */
import type { KodoUsage } from './contracts.ts';
export declare const FIVE_HOURS_MS: number;
export declare const SEVEN_DAYS_MS: number;
/**
 * Normalize one `GET /api/plugin/usage` body.
 *
 * Unknown fields are ignored and optional ones are omitted when absent, as the
 * gateway documents. The three spend windows and the remaining balance are
 * required: missing statistics fail instead of becoming zero.
 * @param body - the parsed JSON body.
 * @returns the wire shape the Host publishes and the browser validates.
 * @throws when the body is not an object or lacks window statistics.
 */
export declare function readOpenKodoUsage(body: unknown): KodoUsage;
