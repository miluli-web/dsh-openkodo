import type { Context } from '@deepseek-ai/cordis';
import { type LiveConfig, type OpenKodoConfig } from './config.ts';
import type { SessionId } from '@deepseek-ai/dsh-api-remotes/client';
declare module '@deepseek-ai/cordis' {
    interface Events {
        'api-session/removed'(sessionId: SessionId): void;
        'loader/volatile-update'(paths: readonly (readonly string[])[]): void;
    }
}
export { OpenKodoAdapter } from './adapter.ts';
export type { OpenKodoAdapterOptions, OpenKodoImageAccess, KodoAccountSettlement } from './adapter.ts';
export { DEFAULT_BASE_URL, DISPLAY_NAME, PROVIDER_ID, OpenKodoCatalog, discoverCatalogModels, readLiveModelIds, } from './catalog.ts';
export { Config, PlainConfig, assertBaseURL } from './config.ts';
export { assertProxyURL } from './contracts.ts';
export type { OpenKodoConfig } from './config.ts';
export declare const name = "llm-openkodo";
export declare const inject: string[];
/** Settings namespace this plugin installs and the Web page edits. */
export declare const NS = "llm-openkodo";
/**
 * Register the route, model discovery and settings presentation for one mount.
 * The adapter re-reads live profile fields at every operation.
 */
export declare function apply(ctx: Context, raw?: OpenKodoConfig | LiveConfig): void;
/** Register once per plugin mount, after either registry activation order. */
export declare function registerKodoRemotes(ctx: Context): void;
