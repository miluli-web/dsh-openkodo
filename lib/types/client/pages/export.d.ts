/**
 * Statistics export for the History tab.
 *
 * The history already lives on this machine; an export is how a reader takes it
 * to a spreadsheet without the plugin ever sending it anywhere. Two formats are
 * offered: CSV (one row per day, then per-model and per-account sections a
 * spreadsheet can paste) and JSON (the aggregate plus the per-day rows, for
 * scripts).
 */
import type { UsageHistory } from '../../contracts.ts';
/** The two export formats the History tab offers. */
export declare const EXPORT_FORMATS: readonly ["csv", "json"];
export type ExportFormat = typeof EXPORT_FORMATS[number];
/**
 * Quote one CSV field.
 *
 * A field is quoted when it contains a delimiter, a quote or a line break; an
 * embedded quote doubles, as RFC 4180 requires. A leading `=`, `+`, `-` or `@`
 * is prefixed with a single quote so a spreadsheet treats the cell as text and
 * never as a formula: model ids come from the gateway, not from the reader.
 * @param value - the raw cell.
 * @returns the field as it appears in the file.
 */
export declare function csvField(value: string | number): string;
/**
 * Render the aggregate as CSV.
 *
 * The file is three labelled sections rather than one flat table: a spreadsheet
 * reader can still paste it, and the sections stay readable in a text editor.
 * @param history - the aggregate the page already holds.
 * @param format - the number formatter for money, so the file matches the UI.
 * @returns the CSV text, with CRLF line endings as RFC 4180 prefers.
 */
export declare function historyToCsv(history: UsageHistory, format: (amount: number) => string): string;
/**
 * Render the aggregate as JSON.
 *
 * The document is self-describing: it carries when it was written, the window it
 * covers and the same sections as the CSV, so a script never has to guess what
 * a bare array meant.
 * @param history - the aggregate the page already holds.
 * @param windowDays - how many days the reader asked for.
 * @param now - the export instant, for `exportedAt`.
 * @returns the JSON text.
 */
export declare function historyToJson(history: UsageHistory, windowDays: number, now: number): string;
/**
 * A file name a reader can recognise later.
 * @param format - the export format.
 * @param now - the export instant.
 * @returns `dsh-openkodo-usage-2026-12-05.csv`.
 */
export declare function historyFileName(format: ExportFormat, now: number): string;
