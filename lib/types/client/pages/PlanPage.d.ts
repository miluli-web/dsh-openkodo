import type { PageViewProps } from './types.ts';
/**
 * Render the Plan tab.
 * @param props - the snapshot, the business face and the locale.
 * @returns the planner, or a notice when no model has a usable tariff.
 */
export declare function PlanPage({ state, actions, locale }: PageViewProps): import("react").JSX.Element;
