import { type ReactNode } from 'react';
import type { PageViewProps } from './types.ts';
/**
 * Render the Overview tab.
 * @param props - the snapshot, the business face, the locale and the tab switcher.
 * @returns the account card with its quota windows, the request guardrail and the
 *   provider/workspace stack.
 */
export declare function OverviewPage({ state, actions, locale, go }: PageViewProps): ReactNode;
