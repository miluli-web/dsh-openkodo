/**
 * Fixtures for the OpenKodo console page: one settled settings snapshot, one
 * complete injected business face, and a PageViewProps builder every sub-page
 * test can start from. Mirrors the settings section fixtures in
 * tests/settings.client.spec.tsx without importing that spec's internals.
 *
 * Also builds the flat inject face that KodoPage receives from the host outlet,
 * which is the same business face with the hooks.openkodo compartment bound
 * into a useOpenkodo selector hook (see InjectFace in the slot package).
 */
import { vi } from 'vitest'
import type { SnapshotSelectorHook } from '@deepseek-ai/dsh-client-ui-slots'
import { createSnapshotStore, type SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type {
  KodoAccountsState,
  OpenKodoModels,
  OpenKodoSectionState,
} from '../../src/client/controller.ts'
import type { KodoAccountView, KodoModel, KodoUsage } from '../../src/contracts.ts'
import type { PageActions, PageReaders, PageShellProps, PageViewProps } from '../../src/client/pages/types.ts'
import { en } from '../../src/client/presentation.ts'
import { bindSnapshotSelector } from './client.tsx'

export function field(text: string, overrides: Partial<OpenKodoSectionState['baseURL']> = {}): OpenKodoSectionState['baseURL'] {
  return { text, overridden: false, invalid: false, ...overrides }
}

/** A settled usage reading with every window and the request guardrail filled in. */
export function usageOf(overrides: Partial<KodoUsage> = {}): KodoUsage {
  return {
    rolling: { status: 'ok', percent: 24, used: 6, limit: 25, resetsAt: '2026-11-13T08:00:00Z' },
    weekly: { status: 'ok', percent: 18, used: 9, limit: 50, resetsAt: '2026-11-16T00:00:00Z' },
    monthly: { status: 'ok', percent: 21, used: 21, limit: 100, resetsAt: '2026-12-01T00:00:00Z' },
    balance: 79,
    plan: 'Go',
    planCode: 'go',
    requests: { used: 12, limit: 100, percent: 12, resetsAt: '2026-11-13T08:00:00Z' },
    ...overrides,
  }
}

/** A ready, writable settings snapshot with the defaults the Host would settle to. */
export function pageStateOf(overrides: Partial<OpenKodoSectionState> = {}): OpenKodoSectionState {
  return {
    status: 'ready',
    writable: true,
    dirty: false,
    invalid: false,
    saving: false,
    failed: false,
    enabled: true,
    sidebarEntry: false,
    sidebarEntryFailed: false,
    writeFailed: undefined,
    modelVisibility: {},
    pickerSaving: false,
    pickerFailed: false,
    enabledFailed: false,
    usageDisplay: field('auto'),
    usagePillStyle: field('badge'),
    usagePillBorder: field('true'),
    kodoPlan: field('go'),
    showSidebarQuota: field('false'),
    showModelBadge: field('true'),
    usageHistory: field('true'),
    usageHistoryDays: field('30'),
    baseURL: field('https://api.openkodo.dev/v1'),
    proxyURL: field(''),
    refreshMinutes: field('60'),
    streamIdleTimeoutMs: field('300000'),
    requestPreparationTimeoutMs: field('60000'),
    requestTimeoutMs: field('1800000'),
    retryMode: field('normal'),
    retryMaxRetries: field('5'),
    retryMaxDelayMs: field('30000'),
    maxImages: field(''),
    maxRequestImageBytes: field('20971520'),
    requestImagePixelBudget: field('4194304'),
    requestImageMaxBytes: field('1048576'),
    modelLimits: { overridden: false, invalid: false },
    modelLimitDraft: {},
    models: { status: 'idle' },
    accounts: { entries: [], activeRef: 'OPENKODO_API_KEY', autoSwitch: true, busy: false, blocked: false, refreshing: false },
    ...overrides,
  }
}

/** One account set with the first entry as the current account. */
export function accountsStateOf(
  entries: readonly KodoAccountView[],
  overrides: Partial<KodoAccountsState> = {},
): KodoAccountsState {
  return {
    entries,
    activeRef: entries[0]?.apiKeyEnv ?? 'OPENKODO_API_KEY',
    autoSwitch: false,
    busy: false,
    blocked: false,
    refreshing: false,
    ...overrides,
  }
}

/** A settled gateway model listing for the Models tab. */
export function modelsOf(entries: readonly KodoModel[]): OpenKodoModels {
  return {
    status: 'ready',
    count: entries.length,
    preview: entries.map(entry => entry.name ?? entry.id),
    entries,
  }
}

/** Every action the page shell must supply, spied but inert by default. */
export function pageActionsOf(overrides: Partial<PageActions> = {}): PageActions {
  return {
    edit: vi.fn(),
    editModelLimits: vi.fn(),
    resetField: vi.fn(),
    save: vi.fn(),
    discard: vi.fn(),
    loadModels: vi.fn(),
    setEnabled: vi.fn(),
    setSidebarEntry: vi.fn(),
    setModelEnabled: vi.fn(),
    loadAccounts: vi.fn(),
    addAccount: vi.fn(async () => true),
    renameAccount: vi.fn(async () => true),
    removeAccount: vi.fn(async () => true),
    selectAccount: vi.fn(async () => true),
    setAutoSwitch: vi.fn(async () => true),
    replaceAccountKey: vi.fn(async () => true),
    moveAccount: vi.fn(async () => true),
    t: (key, params) => translate(en, key, params),
    getLocale: () => 'en-US',
    ...overrides,
  }
}

/** Interpolate named parameters the way the host translator does. */
export function translate(
  dictionary: Record<string, string>,
  key: string,
  params: Record<string, unknown> = {},
): string {
  const template = dictionary[key] ?? key
  return Object.entries(params).reduce((text, [name, value]) => text.replaceAll('{' + name + '}', String(value)), template)
}

/** The usage readers with a settled reading. */
export function readersOf(overrides: Partial<PageReaders> = {}): PageReaders {
  return {
    readUsage: vi.fn(async () => usageOf()),
    readAccountUsage: vi.fn(async () => usageOf()),
    // An empty history by default, so a page test opts into chart data.
    readHistory: vi.fn(async () => ({
      since: 0, requests: 0, used: 0, retained: 0, recording: true,
      days: [], models: [], accounts: [],
    })),
    clearHistory: vi.fn(async () => ({ dropped: 0 })),
    ...overrides,
  }
}

/** Complete props for one sub-page render. */
export function pagePropsOf(overrides: {
  state?: Partial<OpenKodoSectionState>
  actions?: Partial<PageActions>
  readers?: Partial<PageReaders> | null
  go?: (tab: string) => void
} = {}): PageViewProps {
  const readers = overrides.readers === null ? undefined : readersOf(overrides.readers)
  const actions = pageActionsOf({ ...readers ? { readers } : {}, ...overrides.actions })
  return {
    state: pageStateOf(overrides.state),
    actions,
    locale: 'en-US',
    go: overrides.go ?? (() => {}),
  }
}

/** The flat inject face KodoPage takes once the host binds the selector hook. */
export type PageShellFixture = PageShellProps & {
  useOpenkodo: SnapshotSelectorHook<OpenKodoSectionState>
  /** The live snapshot store behind the selector, for post-mount state changes. */
  store: SnapshotStore<OpenKodoSectionState>
}

/**
 * Build the complete KodoPage inject face: the same business face a sub-page test
 * uses, plus the hooks.openkodo selector hook the host synthesizes.
 */
export function pageShellOf(overrides: {
  state?: Partial<OpenKodoSectionState>
  actions?: Partial<PageActions>
  readers?: Partial<PageReaders> | null
} = {}): PageShellFixture {
  const view = pagePropsOf(overrides)
  const store = createSnapshotStore(view.state)
  const { t, getLocale, readers, ...seats } = view.actions
  return {
    useOpenkodo: bindSnapshotSelector(store),
    t,
    getLocale,
    readers,
    ...seats,
    store,
  }
}
