/** Live profile configuration, validation and settings presentation. */
import z from '@deepseek-ai/schemastery';
import { type OpenKodoConfig } from './contracts.ts';
import type { Context } from '@deepseek-ai/cordis';
export type { OpenKodoConfig, OpenKodoModelLimit, OpenKodoModelLimits } from './contracts.ts';
/** Environment variable resolving the OpenKodo API key. */
export declare const DEFAULT_API_KEY_ENV = "OPENKODO_API_KEY";
/** Successful refresh lifetime; failed refreshes retry sooner and explicit discovery revalidates immediately. */
export declare const DEFAULT_REFRESH_MINUTES = 60;
/** Default maximum idle interval while a stream read is outstanding. */
export declare const DEFAULT_STREAM_IDLE_TIMEOUT_MS = 300000;
export declare const DEFAULT_REQUEST_PREPARATION_TIMEOUT_MS = 60000;
export declare const DEFAULT_REQUEST_TIMEOUT_MS: number;
/** Plain configuration values used by validation and direct adapter consumers. */
export declare const PlainConfig: z<OpenKodoConfig>;
/** Derive defaults from the same schema used by persisted profile settings. */
export declare const DEFAULT_CONFIG: Readonly<OpenKodoConfig>;
/** The Loader retains these references when profile fields change. */
export type LiveConfig = {
    [K in keyof OpenKodoConfig]-?: {
        get(): OpenKodoConfig[K];
    };
};
/**
 * Every declared field is a live reference: the Loader hands the plugin
 * accessors and keeps updating them when profile fields change, so a settings
 * write reaches the next request without a restart. No field is hidden: the
 * custom Web settings section owns its own controls and the native form keeps
 * the whole schema.
 */
export declare const Config: z<Partial<OpenKodoConfig>, LiveConfig>;
/** Keep the Loader's references: reparsing them would detach live updates. */
export declare function readConfig(config: LiveConfig): OpenKodoConfig;
/**
 * Accept only an http(s) base without embedded credentials, query or fragment.
 * Runs at load for the composition layer and as the settings section's write
 * validator, so a bad URL fails where it is written, never at first request.
 * Credentials never belong in this URL: `fetch` rejects such URLs outright and
 * any failure diagnostic could otherwise carry them, so the value is refused
 * before it can reach a request or a log line.
 * @param raw - the configured base URL.
 * @returns the configured base URL without trailing slashes.
 */
export declare function assertBaseURL(raw: string): string;
/**
 * Reject a selected credential reference that is not a bare environment
 * variable name. The schema pattern above fails the composition layer and the
 * settings write; this assert gives the load and validate paths a message that
 * names the field, instead of schemastery's generic regexp complaint.
 * @param raw - the configured credential reference.
 */
export declare function assertApiKeyEnv(raw: string): void;
export declare function validateKodoConfig(value: OpenKodoConfig): void;
/**
 * Install the plugin's settings presentation and write validator.
 *
 * The Web settings section owns its own controls, so the namespace opts out of
 * the generated form (`auto: false`) while DSH profile forms still edit the
 * live Config fields directly. `internal/config` validates a write before it is
 * persisted, so a bad URL or reference fails where it is written.
 * @param ctx - the plugin mount context.
 */
export declare function installHostSettings(ctx: Context): void;
