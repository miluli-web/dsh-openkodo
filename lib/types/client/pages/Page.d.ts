import { type ReactNode } from 'react';
import { type PageShellProps } from './types.ts';
/**
 * Render the OpenKodo console page.
 * @param props - the flat inject face plus the host's selector hook.
 * @returns the page, or null while the registration is incomplete.
 */
export declare function KodoPage(props: PageShellProps): ReactNode;
