/**
 * Shared contracts between the host slot registration, the page shell and the
 * sub-pages. Kept in one file so the registration surface in \`index.ts\` and
 * every page agree on a single injected shape.
 */
import type { InjectFace } from '@deepseek-ai/dsh-client-ui-slots'
import type {
  ConnectionProbeInput,
  ConnectionProbeResult,
  HistoryClearResult,
  KodoUsage,
  UsageHistory,
  UsageHistoryQuery,
} from '../../contracts.ts'
import type { OpenKodoSectionFace, OpenKodoSectionState } from '../controller.ts'
import type { en } from '../presentation.ts'
import type { OpenKodoSectionInjected } from '../Section.tsx'

/** Tabs of the OpenKodo console page, in reading order. */
export const PAGE_TABS = ['overview', 'accounts', 'models', 'history', 'appearance', 'advanced', 'about'] as const

export type PageTab = typeof PAGE_TABS[number]

/** Copy key of each tab's label. */
export const TAB_COPY: Readonly<Record<PageTab, keyof typeof en>> = {
  overview: 'tabOverview',
  accounts: 'tabAccounts',
  models: 'tabModels',
  history: 'tabHistory',
  appearance: 'tabAppearance',
  advanced: 'tabAdvanced',
  about: 'tabAbout',
}

/**
 * Reader surface the quota surfaces need. Every member is optional: hosts
 * without the remote simply do not bind it, and the page degrades to a notice
 * instead of failing to register.
 */
export interface PageReaders {
  readUsage?: (force?: boolean) => Promise<KodoUsage>
  readAccountUsage?: (ref: string, force?: boolean) => Promise<KodoUsage>
  /** Read the retained spend history for a window; absent without the remote. */
  readHistory?: (query: UsageHistoryQuery) => Promise<UsageHistory>
  /** Drop every retained entry; absent without the remote. */
  clearHistory?: () => Promise<HistoryClearResult>
}

/** Static injected face of the page slot: the settings face plus the readers. */
export interface PageInjected extends OpenKodoSectionInjected {
  readers: PageReaders
}

/** Props delivered by the host slot outlet (inject face spread flat). */
export type PageShellProps = Partial<InjectFace<PageInjected>>

/** Copy lookup used by the pages (same shape as the settings section's \`t\`). */
export type PageTranslate = (key: keyof typeof en, params?: Record<string, unknown>) => string

/**
 * Business face every sub-page receives from the shell. The snapshot itself is
 * a separate prop, so the controller's `hooks` compartment (which the host only
 * exposes as the bound `useOpenkodo` selector) is intentionally omitted here.
 */
export interface PageActions extends Omit<OpenKodoSectionFace, 'hooks'> {
  t: PageTranslate
  getLocale?: () => string
  readers?: PageReaders
  openPage?: (tab?: PageTab) => void
  probeConnection?: (input: ConnectionProbeInput) => Promise<ConnectionProbeResult>
}

/** Props every sub-page receives from the shell. */
export interface PageViewProps {
  state: OpenKodoSectionState
  actions: PageActions
  locale?: string
  /** Switch the page tab (the host panel is already open). */
  go: (tab: PageTab) => void
}
