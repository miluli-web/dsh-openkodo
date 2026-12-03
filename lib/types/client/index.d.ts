import type { Context as ClientContext, Context } from '@deepseek-ai/cordis';
import type { ConfigForm } from '@deepseek-ai/dsh-client-ui-settings/client';
import { type KodoModelCatalog } from '../contracts.ts';
import type { PageReaders } from './pages/types.ts';
import { type SharedModelCatalog } from './model-catalog-store.ts';
import { type OpenKodoSettings, type ExecuteAccountCommand } from './controller.ts';
import { en } from './presentation.ts';
declare module '@deepseek-ai/dsh-client-ui-slots' {
    interface SlotMap {
        'sidebar.footer.action': {
            kind: 'list';
            scope: 'root';
            owner: {
                wide: boolean;
            };
        };
    }
    interface LocaleNamespaceMap {
        /** The OpenKodo settings page and console page copy. */
        'settings.openkodo': keyof typeof en;
    }
}
export type { OpenKodoSectionProps } from './Section.tsx';
export type { OpenKodoSectionState, OpenKodoSettings } from './controller.ts';
export { OPENKODO_NS } from './controller.ts';
export type { OpenKodoKey } from './presentation.ts';
export { PAGE_PANEL_ID, PAGE_SIDEBAR_ORDER } from './host-slots.ts';
export type { PageTab } from './pages/types.ts';
/** Re-exported so the host page id and the navigation helper stay discoverable. */
export { setPageTab } from './pages/nav.ts';
/**
 * Required top-level services (cordis fiber inject): the slot ledger, the locale
 * registry, the remote transport and the credential describe namespace. The
 * settings/model namespaces, `layout` and `configForms` are mounted later with
 * their own `ctx.inject` waits, and every target slot is reached through
 * `slots.inject()`, whose declaration order relative to this one is not
 * constrained.
 */
export declare const inject: string[];
/**
 * Register the settings section and the console page once their slots are on
 * the ledger, and keep the credential badge fresh on Host-reported key changes
 * written from any surface.
 * @param ctx - client root context.
 */
export declare function apply(ctx: ClientContext): void;
export declare function accountCommands(ctx: Context): ExecuteAccountCommand;
/**
 * @param ctx - client root context.
 * @param settings - the profile ConfigForm backing every account surface.
 * @param selectAccount - optional selection handler for hosts embedding the indicator.
 * @param readers - shared usage readers (page and pill share one set).
 * @param readModels - catalog reader for the popover's remaining-call estimate.
 * @param catalog - shared catalog cache for the popover's remaining-call estimate.
 */
export declare function registerUsagePill(ctx: Context, settings: ConfigForm<OpenKodoSettings>, selectAccount?: (ref: string) => Promise<boolean>, readers?: PageReaders, readModels?: () => Promise<KodoModelCatalog>, catalog?: SharedModelCatalog, openSettings?: () => boolean): void;
