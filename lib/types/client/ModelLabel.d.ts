import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots';
import type { ConfigForm } from '@deepseek-ai/dsh-client-ui-settings/client';
import type { OpenKodoSettings } from './controller.ts';
import type { SharedModelCatalog } from './model-catalog-store.ts';
import { type BadgeTranslate } from './quota-badge.ts';
export interface ModelLabelInjected {
    settings: ConfigForm<OpenKodoSettings>;
    catalog: SharedModelCatalog;
    t: BadgeTranslate;
    getLocale?: () => string;
}
export type ModelLabelProps = PropsRuntime<'conversation.input.model.label'> & Partial<ModelLabelInjected>;
/**
 * Render an OpenKodo option label with its estimated 5-hour request count on the
 * right side of the composer dropdown.
 *
 * The label slot is single-occupant: whichever contribution holds it is called for
 * every provider's row. So an OpenKodo row falls back to the badge this plugin
 * publishes on the catalog whenever its live lookup has none, and another provider's
 * row reproduces that model's own catalog `badge` the way the host's fallback would
 * have drawn it. The composer trigger and the menu's current value keep the
 * plain name.
 */
export declare function ModelLabel({ provider, model, placement, settings, catalog, t, getLocale }: ModelLabelProps): import("react").JSX.Element;
