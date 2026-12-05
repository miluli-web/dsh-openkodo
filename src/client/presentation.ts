/** English and Chinese copy, shared formatters and the native Host-token theme. */
import { useSyncExternalStore, type CSSProperties } from 'react'
import type { KodoAccountSwitch, KodoUsage } from '../contracts.ts'

/** Copy dictionaries for the OpenKodo settings page. English is the key-set source of truth. */

export const en = {
  accountsTitle: 'Accounts',
  accountsRefresh: 'Refresh quota',
  accountsBlocked: 'Wait for the current settings change to finish before changing accounts.',
  accountsEmpty: 'Add an account to use OpenKodo.',
  accountsMax: 'OpenKodo supports at most {count} accounts.',
  accountsWriteFailed: 'Could not apply the account change. Your input is kept; please retry.',
  accountsReadFailed: 'Could not read account status. Please refresh.',
  accountsCleanupFailed: 'The account entry was removed, but its stored key could not be deleted. Remove the unused reference through the host credential service.',
  accountsRemoveKeyFailed: 'The stored key could not be deleted, so the account was kept. Please retry.',
  accountsStatusUnknown: 'Status unknown',
  accountDefault: 'Default account',
  accountDefaultTag: 'Default',
  accountAdd: 'Add account',
  accountRename: 'Rename',
  accountReplaceKey: 'Replace key',
  accountConfigureKey: 'Configure key',
  accountRemove: 'Remove account',
  accountSetPrimary: 'Move to first',
  accountKeyShow: 'Show API key',
  accountKeyHide: 'Hide API key',
  accountRemoveHint: 'Remove “{name}”? The next account takes over if active. Keys added here are deleted; external references stay intact.',
  accountName: 'Account name',
  accountKeyHint: 'Stored securely by the host credential service; never shown again.',
  accountKeyInvalid: 'OpenKodo keys start with ok_live_.',
  accountConfirm: 'Confirm',
  accountCancel: 'Cancel',
  accountAutoSwitch: 'Automatic fallback',
  accountAutoSwitchHint: 'Tries accounts in this order after quota or key failures. The serving backup becomes the main account for this conversation.',
  accountPreferredTag: 'New chat default',
  accountSwitchAction: 'Switch account',
  accountSwitchTitle: 'Switch account',
  accountSwitchBack: 'Back to usage',
  accountSwitchHint: 'Use this account first for later requests in this conversation.',
  accountSwitchFailed: 'Could not switch account. Please retry.',
  sidebarChooseAccount: 'Choose quota account',
  sidebarSearchAccounts: 'Search accounts',
  sidebarNoMatchingAccounts: 'No matching accounts',
  sidebarReturnToMain: 'Return to main account',
  accountSessionMain: 'Main',
  accountFallbackQuota: 'The account reached its quota; this request temporarily used',
  accountFallbackRateLimit: 'The account was rate-limited; this request temporarily used',
  accountFallbackCredential: 'The key was unavailable or rejected; this request temporarily used',
  switchNotice_quota: 'Quota reached on {from}; this request used {to}',
  'switchNotice_rate-limit': 'Rate-limited on {from}; this request temporarily used {to}',
  switchNotice_credential: 'Key rejected on {from}; this request temporarily used {to}',
  lastRequestLabel: 'Last request',
  relativeNow: 'just now',
  relativeSeconds: '{value}s ago',
  relativeMinutes: '{value}m ago',
  relativeHours: '{value}h ago',
  relativeDays: '{value}d ago',
  quotaIconLabel: 'OpenKodo quota: {rolling} {rollingLeft}% left · {weekly} {weeklyLeft}% left',
  accountsSummary: '{count} accounts · New chats use {name}',
  accountsSummaryEmpty: 'No accounts yet',
  accountsAvailability: '{ready}/{total} configured',
  accountsAvailabilityFailed: '{ready}/{total} configured · {failed} unreadable',
  accountsDetails: 'Details for {name}',
  accountsDetailsHide: 'Hide details for {name}',
  accountRankBackup: '#{rank}',
  accountManagePrimary: 'Current · #{rank}',
  accountManageBackup: 'Backup · #{rank}',
  accountDragHandle: 'Reorder {name}',
  accountConfigureHint: 'Add a key to read usage',
  usageTitle: 'OpenKodo quota',
  usageRollingCompact: '5h',
  usageRollingShort: '5h',
  usageWeekShort: '7d',
  usageMonthShort: 'mo',
  usage_rolling: '5h',
  usage_weekly: '7d',
  usage_monthly: 'mo',
  usageFreesLabel: 'Capacity starts freeing',
  usageResetsLabel: 'Resets',
  usageFreeMinutes: 'capacity starts freeing in {minutes} min',
  usageFreeHours: 'capacity starts freeing in {hours} h',
  usageFreeDays: 'capacity starts freeing in {days} d',
  usageFreeDue: 'capacity starts freeing now',
  usageFreeUnknown: 'release time unknown',
  usageFreeCompactMinutes: '{minutes}m',
  usageFreeCompactHours: '{hours}h',
  usageFreeCompactDays: '{days}d',
  usageFreeCompactDue: 'now',
  usageFreeCompactUnknown: '--',
  usageNothingSpent: 'Nothing spent yet',
  usageCredits: '{used} / {limit}',
  usageRemaining: 'Remaining {amount}',
  usageBalanceLabel: 'Balance',
  usageNoMonthlyPool: 'No monthly pool',
  usageMissingCredential: 'No usable API key for this account.',
  usageErrorAuth: 'The API key is invalid or was revoked. Check it in the OpenKodo console, then replace it here.',
  usageErrorQuota: 'Credits are exhausted. Wait for the next period, top up, or switch to another account.',
  usageErrorRateLimit: 'The 5-hour or concurrency limit was reached. Wait for capacity to free up, or switch to another account.',
  usageErrorUnknown: 'Usage could not be read right now.',
  usageAddKey: 'Add API key',
  usageAddKeyHint: 'Add an API key in Settings → OpenKodo → Overview → Accounts to read quota.',
  usageRequests: 'Requests (5h)',
  usageRequestsModel: '{model} requests (5h)',
  usageRequestsCount: '{used} / {limit}',
  usagePlanLabel: 'Plan',
  usageLimited: 'Limit reached',
  usageLoading: 'Loading usage…',
  usageUnavailable: 'Unavailable',
  usageStaleShort: 'Last data',
  usageFallbackShort: 'fallback',
  usageStaleHint: 'Showing the last successful usage reading. Current usage may have changed.',
  usageRefreshFailed: 'Refresh failed',
  usageLastUpdated: 'Last updated',
  usageRetry: 'Retry now',
  usageRefresh: 'Refresh quota',
  usageRefreshing: 'Refreshing…',
  nav: 'OpenKodo',
  titleLabel: 'OpenKodo',
  starProject: 'Enjoying the plugin? Star it on GitHub',
  starProjectTitle: 'Open the GitHub project in a new tab',
  enabledLabel: 'Enable OpenKodo',
  enabledHint: 'Show OpenKodo models in conversations.',
  enabledOff: 'Off — models are hidden from the model picker.',
  enabledFailed: 'Could not update the OpenKodo switch. Please retry.',
  keyLabel: 'API key',
  keyConfigured: 'Configured',
  keyMissing: 'No key',
  modelsLabel: 'Available models',
  modelsSourceLabel: 'Model catalog',
  modelsRefresh: 'Refresh',
  modelsBatchMenu: 'Batch',
  modelsBatchMenuLabel: 'Batch model actions',
  modelsEnableAll: 'Enable all',
  modelsDisableAll: 'Disable all',
  modelsLoading: 'Reading the gateway model list…',
  modelsFailed: 'Could not read the gateway model list.',
  modelsStale: 'Some model data could not be refreshed. Available cached data is still in use, including in conversation pickers.',
  modelsSourceFailed: 'Refresh failed',
  modelsSourceCurrent: 'Up to date',
  modelsSourceNeverFetched: 'No successful fetch yet',
  modelsSourceUpdated: 'Last successful check: {time}',
  modelsRefreshing: 'Refreshing… Keeping the last fetched models visible.',
  modelsRefreshingShort: 'Updating…',
  modelsEmpty: 'The gateway currently serves no model this adapter can route.',
  modelsBatchEnabled: 'Enabled {count} models.',
  modelsBatchDisabled: 'Disabled {count} models.',
  modelsBatchUndo: 'Undo',
  modelsBatchDismiss: 'Dismiss',
  limitsFilterLabel: 'Find a model',
  limitsFilterPlaceholder: 'Search by model name or id…',
  limitsSummary: '{count} customized',
  limitsContext: 'Context window',
  limitsOutput: 'Max output',
  thinkingBudgets: 'Thinking budgets',
  thinkingBudgetsHint: 'Range: {min}–{max} tokens. Added budgets appear immediately in the model picker and auto-cap to output room.',
  thinkingBudgetAddLabel: 'New thinking budget for {name}',
  thinkingBudgetAdd: 'Add',
  thinkingBudgetRemove: 'Remove {value} token budget',
  thinkingBudgetQuickLabel: 'Quick presets',
  capacityDefault: 'Default: {value} tokens',
  capacityDefaultCapped: 'Default: {value} tokens (catalog max: {max} tokens)',
  capacityMissing: 'API did not provide a value',
  capacitySaved: 'Saved',
  modalityLabel: 'Input modalities',
  modalityText: 'Text',
  modalityImage: 'Image',
  modalityAudio: 'Audio',
  modalityVideo: 'Video',
  modalityPdf: 'PDF',
  modalityUnknown: 'Not declared',
  modalityUpstreamHint: 'Declared upstream; this plugin currently forwards text and image attachments only.',
  priceLabel: 'Price per 1M tokens',
  priceInput: 'Input',
  priceOutput: 'Output',
  priceCacheRead: 'Cache read',
  priceCacheWrite: 'Cache write',
  priceTier: 'Above {context} tokens: {rates}',
  priceMultiplier: 'Base rates shown; peak-window rates apply in some periods.',
  priceUnpublished: 'The gateway publishes no price for this model.',
  protocolLabel: 'Wire protocol',
  familyLabel: 'Vendor family',
  capabilitiesLabel: 'Capabilities',
  capabilitiesNone: 'None declared',
  kodoPlanLabel: 'Subscription plan',
  kodoPlanHint: 'Display-only: estimates request counts for this tier without affecting requests or billing.',
  'kodoPlan_go': 'Go ($9.9)',
  'kodoPlan_pro': 'Pro ($19.9)',
  'kodoPlan_max': 'Max ($99)',
  quotaEstimateLabel: 'Estimated full-capacity requests',
  quotaPlanCap: '{plan} · {monthly}/mo cap',
  quotaRequestCount: '~{count}',
  quotaPeakFactorNote: 'Peak hours ({factor}×): estimated requests scale down accordingly.',
  quotaBasisNote: 'Estimated for standard coding (1K input + 44K cache read + 450 output). Actual counts vary with context and cache hits.',
  quotaBasisNote_chat: 'Estimated for light Q&A (800 input + 4K cache read + 350 output). Actual counts vary with context and cache hits.',
  quotaBasisNote_agent: 'Estimated for long-context agent (2K input + 120K cache read + 900 output, with context tiers). Actual counts vary with context and cache hits.',
  quotaProfileLabel: 'Workload profile',
  quotaProfile_chat: 'Light Q&A',
  quotaProfile_coding: 'Coding',
  quotaProfile_agent: 'Long Agent',
  quotaPlanPreviewLabel: 'Preview plan',
  quotaPillRemainingCalls: '~{count} calls left',
  quotaPillModelLimited: '0 calls left',
  quotaBottleneck_rolling: 'capped by the 5-hour window',
  quotaBottleneck_weekly: 'capped by the 7-day window',
  quotaBottleneck_monthly: 'capped by the monthly pool',
  quotaBottleneck_requests: 'capped by the 5-hour request guardrail',
  quotaGuardrailLabel: '5-hour request guardrail',
  quotaGuardrailNote: 'Per-model request cap for the rolling 5-hour window.',
  modelBadgeBasis: 'Standard request: 100K input tokens at a 90% cache hit plus 500 output tokens.',
  modelBadgeCap: '{plan} 5-hour cap: {cap}',
  modelBadgeTitle: '{basis}\n{cap}',
  modelBadgeAria: 'Estimated {count} calls per full 5-hour window',
  visibilityHint: 'Toggle and capacity changes apply immediately.',
  modelVisibleLabel: 'Show {name} in conversations',
  configurationMissing: 'Configuration missing',
  configurationMissingHint: 'Usable gateway config is missing for this model. Refresh the list after upstream updates.',
  pickerFailed: 'Could not update model visibility. Please retry.',
  deprecatedBadge: 'Deprecated',
  deprecatedHint: 'Marked deprecated upstream, still callable via this gateway.',
  newHint: 'Released within the last seven UTC calendar days, according to /models.',
  newBadge: 'NEW',
  releaseSource: 'Release date: {date} · /models',
  modelDetails: 'Model configuration',
  filterLabel: 'Filter models',
  filterAll: 'All',
  filterEnabled: 'On',
  filterDisabled: 'Off',
  filterNew: 'New (7d)',
  filterCustom: 'Customized',
  filterDeprecated: 'Deprecated',
  modelsFilterSortBtn: 'Filter & sort',
  modelsFilterSortLabel: 'More filters and sorting',
  modelsMoreFiltersHeading: 'More filters',
  modelsResetFilterSort: 'Reset filters & sort',
  modelSortLabel: 'Sort models',
  modelSortDefault: 'Default order',
  modelSortRequests: 'Estimated requests (high → low)',
  modelSortContext: 'Context window (high → low)',
  modelSortRelease: 'Newest release',
  modelSortShort_requests: 'Requests',
  modelSortShort_context: 'Context',
  modelSortShort_release: 'Newest',
  limitsResetModel: 'Reset',
  limitsResetAll: 'Reset all overrides',
  limitsNoMatches: 'No models match “{query}”. Try a different name or id.',
  limitsContextLabel: 'Context window for {name}',
  limitsOutputLabel: 'Max output for {name}',
  advancedResetAll: 'Reset defaults',
  sidebarEntryLabel: 'Sidebar entry',
  sidebarEntrySummary: 'Show an OpenKodo entry in the sidebar to open the full console.',
  sidebarEntryFailed: 'Could not update the sidebar entry. Please retry.',
  immediateWriteFailed: 'Could not apply the change. Please retry.',
  advancedSaveHint: 'Only settings here wait for Save; all other tabs apply immediately.',
  settingsTabsLabel: 'Settings sections',
  settingsTabOverview: 'Overview',
  settingsTabModels: 'Models',
  settingsTabAppearance: 'Appearance',
  settingsTabAdvanced: 'Advanced settings',
  usageAppearanceReset: 'Reset appearance',
  appearanceGroupComposer: 'Conversation input bar',
  appearanceGroupWorkspace: 'Sidebar & model picker',
  appearanceSandboxTitle: 'Live preview',
  appearanceSandboxNormal: 'Normal',
  appearanceSandboxAlert: 'High / Monthly',
  appearanceSandboxAccount: 'Primary',
  usageDisplayOffNote: 'Input indicator is off — switch to Auto or Always for styles below to take effect.',
  usagePillLegendConcentric: 'Outer 5h · Inner 7d',
  usagePillLegendRings: 'Left 5h · Right 7d',
  showSidebarQuotaLabel: 'Show quota in the sidebar',
  showSidebarQuotaSummary: 'View account quotas in the sidebar, independent of the input bar.',
  showSidebarQuotaHint: 'Shows a card when expanded and an icon when collapsed. Click the account name to preview other accounts without changing request order; refreshes every minute.',
  showModelBadgeLabel: 'Show request estimates in model picker',
  showModelBadgeSummary: 'Show each model’s estimated 5-hour request count in the model list.',
  showModelBadgeHint: 'Turning this off removes the OpenKodo estimate from the model list.',
  usagePillStyleLabel: 'Input quota style',
  usagePillStylePreviewHint: 'Choose how quota appears in the input bar. Applies immediately.',
  usagePillStyle_badge: 'Badge (default)',
  usagePillStyle_concentric: 'Concentric rings',
  usagePillStyle_fill: 'Level fill',
  usagePillStyle_bars: 'Dual mini-bars',
  usagePillStyle_rings: 'Minimal rings',
  usagePillBorderLabel: 'Show border',
  usagePillBorderSummary: 'Show an outer border and background frame on the input indicator.',
  groupConnection: 'Connection',
  groupCacheTimeouts: 'Cache and timeouts',
  groupRetryPolicy: 'Request retry',
  groupImages: 'Image handling',
  usageDisplayLabel: 'Usage display',
  usageDisplaySummary: 'Control when the quota indicator appears in the input bar.',
  usageDisplayHint: 'Auto shows only for OpenKodo models; Always keeps it visible; Off hides it and stops reading quota.',
  usageDisplay_auto: 'Auto (default)',
  usageDisplay_always: 'Always',
  usageDisplay_off: 'Off',
  baseURLLabel: 'Gateway URL',
  baseURLHint: 'OpenAI-compatible base URL; the usage endpoint and the public catalog live on the same origin.',
  proxyURLLabel: 'Proxy address',
  proxyURLHint: 'HTTP(S) or SOCKS5 proxy for requests, catalog and quota queries; leave empty for direct.',
  proxyURLInvalid: 'Enter an http://, https:// or socks5:// proxy address without a path, query or fragment.',
  refreshMinutesLabel: 'Catalog cache (minutes)',
  refreshMinutesHint: 'How long the model catalog stays cached; opening settings or refreshing re-checks immediately.',
  streamIdleTimeoutMsLabel: 'Stream idle timeout (ms)',
  streamIdleTimeoutMsHint: 'Max silence between stream events before failing the request.',
  requestPreparationTimeoutMsLabel: 'Request preparation timeout (ms)',
  requestPreparationTimeoutMsHint: 'Timeout for route discovery, credentials and image preparation before dispatch.',
  requestTimeoutMsLabel: 'Request timeout (ms)',
  requestTimeoutMsHint: 'Overall request deadline including discovery, image prep and account fallback.',
  retryModeLabel: 'Retry mode',
  retryModeHint: 'Normal retries transient errors (e.g. HTTP 429) up to the limit; Always keeps retrying until canceled.',
  retryMode_normal: 'Normal',
  retryMode_always: 'Always',
  retryMaxRetriesLabel: 'Max retries',
  retryMaxRetriesHint: 'Max retry attempts after a failure in Normal mode (0 disables retries).',
  retryMaxDelayMsLabel: 'Max retry delay (ms)',
  retryMaxDelayMsHint: 'Cap for exponential backoff and upstream Retry-After headers (at least 500 ms).',
  maxImagesLabel: 'Max images per request',
  maxImagesHint: 'Leave empty to inherit base config; oldest images become text placeholders above the cap.',
  maxRequestImageBytesLabel: 'Max image payload (bytes)',
  maxRequestImageBytesHint: 'Max cumulative base64 image payload per request.',
  requestImagePixelBudgetLabel: 'Max pixels per image',
  requestImagePixelBudgetHint: 'Max total pixel budget per converted image.',
  requestImageMaxBytesLabel: 'Target image size (bytes)',
  requestImageMaxBytesHint: 'Target encoded byte size per image before base64 expansion.',
  overridden: 'Customized',
  tabIssue: 'Attention needed',
  tabUnsaved: 'Unsaved changes',
  reset: 'Reset to default',
  invalidValue: 'Not a valid value',
  invalidUrlDetail: 'Enter an http:// or https:// URL without credentials, query or fragment.',
  invalidIntRangeDetail: 'Enter a whole number between {min} and {max}.',
  invalidIntMinDetail: 'Enter a whole number of at least {min}.',
  invalidNumberRangeDetail: 'Enter a number between {min} and {max}.',
  invalidRetryMaxDelayDetail: 'Must be at least the initial retry delay ({min} ms) and at most {max} ms.',
  advancedDefaultValue: 'Default: {value}',
  advancedDefaultEmpty: 'Default: empty',
  advancedResetField: 'Reset {label} to default',
  advancedUnitApprox: '≈ {value}',
  advancedUnitSeconds: '{value} s',
  advancedUnitMinutes: '{value} min',
  advancedUnitHours: '{value} h',
  advancedUnitDays: '{value} d',
  probeConnection: 'Test connection',
  probeTesting: 'Testing…',
  probeHint: 'Test draft gateway and proxy reachability for the model listing and the usage endpoint (no API key sent).',
  probeModelsLabel: 'Model listing',
  probeUsageLabel: 'Usage endpoint',
  probeOk: '{latency} ms · {count} models',
  probeUsageOk: '{latency} ms',
  probeFailed: 'Failed: {error}',
  save: 'Save',
  discard: 'Discard',
  saving: 'Saving…',
  savedFailed: 'The last save did not land as staged; correct the values or discard.',
  readOnly: 'The settings document is read-only in this deployment.',
  settingsLoading: 'Reading the OpenKodo settings…',
  unavailable: 'The OpenKodo settings are not served in this deployment.',
  navLabel: 'OpenKodo',
  pageStatusOn: 'Service enabled',
  pageStatusOff: 'Service disabled',
  pageTitle: 'OpenKodo',
  pageSubtitle: 'OpenKodo gateway · accounts, quota and models',
  pageTabsLabel: 'OpenKodo pages',
  tabOverview: 'Overview',
  tabAccounts: 'Accounts',
  tabModels: 'Models',
  tabHistory: 'History',
  tabAppearance: 'Appearance',
  tabAdvanced: 'Advanced',
  tabAbout: 'About',
  pageLoading: 'Reading OpenKodo…',
  pageUnavailable: 'The OpenKodo page is not served in this deployment.',
  pageCrashTitle: 'This page could not render',
  pageCrashHint: 'Reopen the page from the sidebar; if it keeps failing, check the diagnostics.',
  pageRetry: 'Try again',
  openFullPage: 'Open full page',
  overviewCurrentAccount: 'Default for new chats',
  overviewSwitchAccount: 'Change default for new chats',
  overviewManageAccounts: 'Manage accounts',
  overviewProviderStatus: 'Provider status',
  overviewWorkspaceTitle: 'Models & appearance',
  overviewWorkspaceModels: 'Catalog models',
  overviewWorkspaceModelsCount: '{enabled}/{total} enabled',
  overviewOpenModels: 'Configure models',
  overviewOpenAppearance: 'Appearance',
  overviewOnboardTitle: 'Get started with OpenKodo',
  overviewOnboardSub: 'Connect an account to see live quota windows and the 5-hour request guardrail.',
  overviewOnboardStep1: 'Add your OpenKodo API key and choose your subscription tier.',
  overviewOnboardStep2: 'Select the models shown in conversations and adjust capacities.',
  overviewOnboardStep3: 'Monitor the 5-hour, 7-day and monthly windows from the input bar or sidebar.',
  overviewOnboardCta: 'Add first account',
  overviewFallbackOrder: 'Fallback order',
  overviewLoading: 'Reading account and usage data…',
  overviewQuotaTitle: 'Quota windows',
  overviewRequestsTitle: '5-hour request guardrail',
  overviewPlanLabel: 'Plan',
  accountsPageHint: 'Keys are stored by the host credential service and are never read back.',
  modelsPageHint: 'Model catalog entries, visibility and capacity overrides come from the current settings document.',
  aboutTitle: 'About',
  aboutVersion: 'Version',
  aboutPackage: 'Package',
  aboutHost: 'Minimum host',
  aboutEntry: 'Sidebar entry',
  aboutBuild: 'Build',
  aboutDiagnostics: 'Diagnostics',
  aboutCopyDiagnostics: 'Copy diagnostics',
  aboutCopiedDiagnostics: 'Copied',
  aboutCopyFailed: 'Copy failed',
  aboutExportHint: 'Contains version, configuration flags, account counts and errors — never API keys.',
  aboutRepo: 'Repository',
  aboutDocs: 'Documentation',
  aboutChangelog: 'Changelog',
  aboutOk: 'Available',
  aboutOff: 'Unavailable',
  aboutNa: 'Not reported',
  aboutLastRefresh: 'Last refresh',
  aboutEntryValue: 'Shown in the sidebar, under Plugins',
  historyTitle: 'Spend history',
  historySub: 'Kept on this machine only; nothing is uploaded.',
  historyWindow: 'Window',
  historyWindow7: '7 days',
  historyWindow14: '14 days',
  historyWindow30: '30 days',
  historyWindow90: '90 days',
  historyTotal: 'Spent',
  historyRequests: 'Requests',
  historyAverage: 'Avg / request',
  historyBusiest: 'Busiest day',
  historyChartLabel: 'Daily spend',
  historyEmpty: 'Nothing recorded yet. Spend appears here after your next OpenKodo request reports its cost.',
  historyDisabled: 'History is off. Turn on “Usage history” in Advanced settings to record spend.',
  historyUnavailable: 'The history is not served in this deployment.',
  historyFailed: 'Could not read the history.',
  historyRetry: 'Try again',
  historyByModel: 'By model',
  historyByAccount: 'By account',
  historyNoModel: 'Unnamed model',
  historyEntries: '{count} kept',
  historyClear: 'Clear history',
  historyClearHint: 'Deletes the recorded spend on this machine. Quota itself is unaffected.',
  historyClearConfirm: 'Clear {count} recorded requests?',
  historyCleared: 'Cleared {count} records.',
  historyClearFailed: 'Could not clear the history.',
  historyTruncated: 'Only the most recent {count} requests are retained.',
  historyModelRequests: '{count} requests',
  usageHistoryLabel: 'Usage history',
  usageHistorySummary: 'Records what each finished request cost, on this machine only.',
  usageHistoryHint: 'The History tab charts this data. Nothing is uploaded, and clearing it never affects quota.',
  usageHistoryDaysLabel: 'Keep history for',
  usageHistoryDaysSummary: 'Days of spend retained; older entries age out automatically.',
  usageHistoryDaysHint: '0 stops recording without deleting what is already stored.',
  modelUnavailableBadge: 'Not serving',
  modelUnavailableHint: 'The gateway advertises this model but returned HTTP {status}: {reason} It usually means the upstream provider is not switched on yet; pick another model until it is.',
}

/** Chinese copy; the key set mirrors {@link en}. */
export const zh: typeof en = {
  accountsTitle: '账号',
  accountsRefresh: '刷新额度',
  accountsBlocked: '请等待当前设置保存完成，再切换或修改账号。',
  accountsEmpty: '添加账号后即可使用 OpenKodo。',
  accountsMax: 'OpenKodo 最多支持 {count} 个账号。',
  accountsWriteFailed: '账号修改未生效，输入已保留，请重试。',
  accountsReadFailed: '未能读取账号状态，请刷新重试。',
  accountsCleanupFailed: '账号条目已移除，但保存的 Key 未能删除。请通过宿主凭据服务删除未使用的引用。',
  accountsRemoveKeyFailed: '未能删除已保存的 Key，账号暂时保留，请重试。',
  accountsStatusUnknown: '状态未知',
  accountDefault: '默认账号',
  accountDefaultTag: '默认',
  accountAdd: '添加账号',
  accountRename: '重命名',
  accountReplaceKey: '替换 Key',
  accountConfigureKey: '配置 Key',
  accountRemove: '删除账号',
  accountSetPrimary: '移到首位',
  accountKeyShow: '显示 API Key',
  accountKeyHide: '隐藏 API Key',
  accountRemoveHint: '删除“{name}”？删除后将自动切至下一账号；本页保存的 Key 会同步清除，外部引用不受影响。',
  accountName: '账号名称',
  accountKeyHint: '由宿主凭据服务安全保存，页面不回显明文。',
  accountKeyInvalid: 'OpenKodo Key 以 ok_live_ 开头。',
  accountConfirm: '确认',
  accountCancel: '取消',
  accountAutoSwitch: '自动使用备用账号',
  accountAutoSwitchHint: '额度耗尽或 Key 失效时按列表顺序尝试，可用账号接任本会话主力。',
  accountPreferredTag: '新会话默认',
  accountSwitchAction: '切换账号',
  accountSwitchTitle: '切换账号',
  accountSwitchBack: '返回额度',
  accountSwitchHint: '本会话的后续请求会优先使用此账号。',
  accountSwitchFailed: '账号切换未生效，请重试。',
  sidebarChooseAccount: '选择额度账号',
  sidebarSearchAccounts: '搜索账号',
  sidebarNoMatchingAccounts: '没有匹配的账号',
  sidebarReturnToMain: '返回主力',
  accountSessionMain: '主力',
  accountFallbackQuota: '当前账号额度耗尽，本次请求已临时改用：',
  accountFallbackRateLimit: '当前账号触发请求限流，本次请求已临时改用：',
  accountFallbackCredential: '当前 Key 不可用或被拒绝，本次请求已临时改用：',
  switchNotice_quota: '{from} 额度耗尽，本次请求改用 {to}',
  'switchNotice_rate-limit': '{from} 触发限流，本次请求已临时改用 {to}',
  switchNotice_credential: '{from} 的 Key 不可用或被拒绝，本次请求已临时改用 {to}',
  lastRequestLabel: '上次请求',
  relativeNow: '刚刚',
  relativeSeconds: '{value} 秒前',
  relativeMinutes: '{value} 分钟前',
  relativeHours: '{value} 小时前',
  relativeDays: '{value} 天前',
  quotaIconLabel: 'OpenKodo 额度：{rolling} 剩余 {rollingLeft}% · {weekly} 剩余 {weeklyLeft}%',
  accountsSummary: '{count} 个 · 新会话默认 {name}',
  accountsSummaryEmpty: '尚未添加账号',
  accountsAvailability: '{ready}/{total} 已配置',
  accountsAvailabilityFailed: '{ready}/{total} 已配置 · {failed} 个读取失败',
  accountsDetails: '{name} 的详情',
  accountsDetailsHide: '收起 {name} 的详情',
  accountRankBackup: '#{rank}',
  accountManagePrimary: '当前账号 · 顺位 {rank}',
  accountManageBackup: '备用账号 · 顺位 {rank}',
  accountDragHandle: '拖动 {name} 调整顺序',
  accountConfigureHint: '配置 Key 后显示额度',
  usageTitle: 'OpenKodo 额度',
  usageRollingCompact: '5h',
  usageRollingShort: '5小时',
  usageWeekShort: '7天',
  usageMonthShort: '月',
  usage_rolling: '5 小时',
  usage_weekly: '7 天',
  usage_monthly: '月度',
  usageFreesLabel: '开始释放',
  usageResetsLabel: '重置',
  usageFreeMinutes: '{minutes} 分钟后开始释放',
  usageFreeHours: '{hours} 小时后开始释放',
  usageFreeDays: '{days} 天后开始释放',
  usageFreeDue: '即将开始释放',
  usageFreeUnknown: '释放时间未知',
  usageFreeCompactMinutes: '{minutes}m',
  usageFreeCompactHours: '{hours}h',
  usageFreeCompactDays: '{days}d',
  usageFreeCompactDue: '即将',
  usageFreeCompactUnknown: '--',
  usageNothingSpent: '尚无消耗',
  usageCredits: '{used} / {limit}',
  usageRemaining: '剩余 {amount}',
  usageBalanceLabel: '余额',
  usageNoMonthlyPool: '无月度额度池',
  usageMissingCredential: '该账号没有可用的 API Key。',
  usageErrorAuth: 'API Key 无效或已被吊销，请在 OpenKodo 控制台核对后在此替换。',
  usageErrorQuota: '额度已用尽，可等待下一周期、充值或切换账号。',
  usageErrorRateLimit: '已触发 5 小时或并发上限，可等待额度释放或切换账号。',
  usageErrorUnknown: '暂时无法读取用量。',
  usageAddKey: '添加 API Key',
  usageAddKeyHint: '请在「设置 → OpenKodo → 概览 → 账号」中添加 API Key 后读取额度。',
  usageRequests: '请求数（5 小时）',
  usageRequestsModel: '{model} 请求数（5 小时）',
  usageRequestsCount: '{used} / {limit}',
  usagePlanLabel: '套餐',
  usageLimited: '已达限额',
  usageLoading: '正在读取用量…',
  usageUnavailable: '暂不可用',
  usageStaleShort: '上次数据',
  usageFallbackShort: '已回退',
  usageStaleHint: '当前显示上次成功读取的用量，实际用量可能已变化。',
  usageRefreshFailed: '刷新失败',
  usageLastUpdated: '更新于',
  usageRetry: '立即重试',
  usageRefresh: '刷新额度',
  usageRefreshing: '正在刷新…',
  nav: 'OpenKodo',
  titleLabel: 'OpenKodo',
  starProject: '喜欢这个插件？去 GitHub 点个 Star',
  starProjectTitle: '在新标签页打开 GitHub 项目',
  enabledLabel: '启用 OpenKodo',
  enabledHint: '在会话中启用 OpenKodo 模型。',
  enabledOff: '已关闭，相关模型已从模型选择器隐藏。',
  enabledFailed: 'OpenKodo 开关未更新，请重试。',
  keyLabel: 'API Key',
  keyConfigured: '已配置',
  keyMissing: '未配置',
  modelsLabel: '可用模型',
  modelsSourceLabel: '模型目录',
  modelsRefresh: '刷新',
  modelsBatchMenu: '批量',
  modelsBatchMenuLabel: '模型批量操作',
  modelsEnableAll: '全部开启',
  modelsDisableAll: '全部关闭',
  modelsLoading: '正在读取网关模型列表…',
  modelsFailed: '未能读取网关模型列表。',
  modelsStale: '部分模型数据刷新失败，正在继续使用可用的缓存配置；会话选择器也使用这份数据。',
  modelsSourceFailed: '刷新失败',
  modelsSourceCurrent: '已更新',
  modelsSourceNeverFetched: '尚未成功获取',
  modelsSourceUpdated: '上次成功检查：{time}',
  modelsRefreshing: '正在刷新，暂时保留上次获取的模型。',
  modelsRefreshingShort: '更新中…',
  modelsEmpty: '网关当前没有本适配器可路由的模型。',
  modelsBatchEnabled: '已开启 {count} 个模型。',
  modelsBatchDisabled: '已关闭 {count} 个模型。',
  modelsBatchUndo: '撤销',
  modelsBatchDismiss: '关闭提示',
  limitsFilterLabel: '查找模型',
  limitsFilterPlaceholder: '按模型名称或 ID 搜索…',
  limitsSummary: '{count} 个已自定义',
  limitsContext: '上下文窗口',
  limitsOutput: '最大输出',
  thinkingBudgets: '思考预算',
  thinkingBudgetsHint: '范围 {min}–{max} tokens，添加后即时出现在模型选择器；超出输出余量时自动收窄。',
  thinkingBudgetAddLabel: '为 {name} 添加思考预算',
  thinkingBudgetAdd: '添加',
  thinkingBudgetRemove: '移除 {value} token 预算',
  thinkingBudgetQuickLabel: '快捷预设',
  capacityDefault: '默认：{value} tokens',
  capacityDefaultCapped: '默认：{value} tokens（模型上限：{max} tokens）',
  capacityMissing: 'API 未提供',
  capacitySaved: '已生效',
  modalityLabel: '输入模态',
  modalityText: '文本',
  modalityImage: '图像',
  modalityAudio: '音频',
  modalityVideo: '视频',
  modalityPdf: 'PDF',
  modalityUnknown: '未声明',
  modalityUpstreamHint: '上游支持此模态，本插件目前仅转发文本与图像附件。',
  priceLabel: '价格（每 100 万 Token）',
  priceInput: '输入',
  priceOutput: '输出',
  priceCacheRead: '缓存读取',
  priceCacheWrite: '缓存写入',
  priceTier: '上下文超过 {context}：{rates}',
  priceMultiplier: '上表为标准价，部分时段按高峰价计费。',
  priceUnpublished: '网关未公布该模型的价格。',
  protocolLabel: '接入协议',
  familyLabel: '厂商系列',
  capabilitiesLabel: '能力',
  capabilitiesNone: '未声明',
  kodoPlanLabel: '订阅套餐',
  kodoPlanHint: '仅用于换算预估请求次数，不影响实际请求与计费。',
  'kodoPlan_go': 'Go ($9.9)',
  'kodoPlan_pro': 'Pro ($19.9)',
  'kodoPlan_max': 'Max ($99)',
  quotaEstimateLabel: '满额预估请求数',
  quotaPlanCap: '{plan} · 月限额 {monthly}',
  quotaRequestCount: '约 {count} 次',
  quotaPeakFactorNote: '高峰时段 {factor}× 消耗，预估次数相应缩减。',
  quotaBasisNote: '按标准编码估算（1K 输入 + 44K 缓存读 + 450 输出），实际次数随上下文与缓存命中率浮动。',
  quotaBasisNote_chat: '按轻度问答估算（800 输入 + 4K 缓存读 + 350 输出），实际次数随上下文与缓存命中率浮动。',
  quotaBasisNote_agent: '按长上下文 Agent 估算（2K 输入 + 120K 缓存读 + 900 输出，含高上下文阶梯价），实际次数随上下文与缓存命中率浮动。',
  quotaProfileLabel: '使用画像',
  quotaProfile_chat: '轻度问答',
  quotaProfile_coding: '标准编码',
  quotaProfile_agent: '长上下文 Agent',
  quotaPlanPreviewLabel: '套餐预览',
  quotaPillRemainingCalls: '当前还可调用约 {count} 次',
  quotaPillModelLimited: '0 次（已达上限）',
  quotaBottleneck_rolling: '受 5 小时窗口约束',
  quotaBottleneck_weekly: '受 7 天窗口约束',
  quotaBottleneck_monthly: '受月度额度池约束',
  quotaBottleneck_requests: '受 5 小时请求数上限约束',
  quotaGuardrailLabel: '5 小时请求数上限',
  quotaGuardrailNote: '滚动 5 小时窗口内单个模型的请求数上限。',
  modelBadgeBasis: '标准请求：10 万输入 Token（缓存命中 90%）+ 500 输出 Token。',
  modelBadgeCap: '{plan} 5 小时上限：{cap}',
  modelBadgeTitle: '{basis}\n{cap}',
  modelBadgeAria: '每个完整 5 小时窗口预估可调用 {count} 次',
  visibilityHint: '开关与容量修改即时生效。',
  modelVisibleLabel: '在会话中显示 {name}',
  configurationMissing: '配置缺失',
  configurationMissingHint: '网关暂缺此模型的可用配置，上游补齐后刷新列表即可开启。',
  pickerFailed: '模型显示设置未更新，请重试。',
  deprecatedBadge: '已弃用',
  deprecatedHint: '上游已标记弃用，当前仍可使用。',
  newHint: '依据 /models 发布日期，近七个 UTC 日历日内发布。',
  newBadge: '新',
  releaseSource: '发布日期：{date} · /models',
  modelDetails: '模型配置',
  filterLabel: '筛选模型',
  filterAll: '全部',
  filterEnabled: '已开',
  filterDisabled: '已关',
  filterNew: '近 7 天',
  filterCustom: '已自定义',
  filterDeprecated: '已弃用',
  modelsFilterSortBtn: '排序/筛选',
  modelsFilterSortLabel: '更多筛选与排序',
  modelsMoreFiltersHeading: '更多筛选',
  modelsResetFilterSort: '重置筛选与排序',
  modelSortLabel: '排序方式',
  modelSortDefault: '默认排序',
  modelSortRequests: '预估请求数（高→低）',
  modelSortContext: '上下文窗口（高→低）',
  modelSortRelease: '最新发布',
  modelSortShort_requests: '按请求数',
  modelSortShort_context: '按上下文',
  modelSortShort_release: '最新发布',
  limitsResetModel: '恢复默认',
  limitsResetAll: '重置全部自定义',
  limitsNoMatches: '没有匹配“{query}”的模型。请尝试其他名称或 ID。',
  limitsContextLabel: '{name} 的上下文窗口',
  limitsOutputLabel: '{name} 的最大输出',
  advancedResetAll: '恢复默认参数',
  sidebarEntryLabel: '侧边栏入口',
  sidebarEntrySummary: '在侧边栏显示入口，用于打开完整控制台页面。',
  sidebarEntryFailed: '侧边栏入口开关未更新，请重试。',
  immediateWriteFailed: '修改未生效，请重试。',
  advancedSaveHint: '仅本页设置需点击保存，其他页面修改即时生效。',
  settingsTabsLabel: '设置分区',
  settingsTabOverview: '概览',
  settingsTabModels: '模型',
  settingsTabAppearance: '外观',
  settingsTabAdvanced: '高级设置',
  usageAppearanceReset: '恢复默认外观',
  appearanceGroupComposer: '对话输入栏',
  appearanceGroupWorkspace: '侧边栏与模型选择器',
  appearanceSandboxTitle: '当前实景预览',
  appearanceSandboxNormal: '常规态',
  appearanceSandboxAlert: '高占用 / 月度告警',
  appearanceSandboxAccount: '主账号',
  usageDisplayOffNote: '额度显示已关闭，设为「自动」或「常驻」后生效。',
  usagePillLegendConcentric: '外环 5h · 内环 7 天',
  usagePillLegendRings: '左环 5h · 右环 7 天',
  showSidebarQuotaLabel: '在侧边栏显示额度',
  showSidebarQuotaSummary: '在侧边栏查看各账号额度，独立于输入栏。',
  showSidebarQuotaHint: '展开显示卡片，收起显示图标；点击账号名可轮换预览且不影响请求顺序，每分钟刷新。',
  showModelBadgeLabel: '在模型选择器显示请求预估',
  showModelBadgeSummary: '在模型列表右侧标注每个模型的 5 小时预估请求数。',
  showModelBadgeHint: '关闭后模型列表不再显示 OpenKodo 的请求预估。',
  usagePillStyleLabel: '输入栏额度样式',
  usagePillStylePreviewHint: '选择输入栏额度的展示形态，即时生效。',
  usagePillStyle_badge: '徽章（默认）',
  usagePillStyle_concentric: '同心嵌套双环',
  usagePillStyle_fill: '水位填充胶囊',
  usagePillStyle_bars: '双行微进度条',
  usagePillStyle_rings: '极简双环',
  usagePillBorderLabel: '显示边框',
  usagePillBorderSummary: '为输入栏额度控件显示边框与底色。',
  groupConnection: '连接',
  groupCacheTimeouts: '缓存与超时',
  groupRetryPolicy: '请求重试',
  groupImages: '图片处理',
  usageDisplayLabel: '额度显示',
  usageDisplaySummary: '控制对话输入栏额度指示器的显示时机。',
  usageDisplayHint: '自动：仅选中 OpenKodo 模型时显示；常驻：始终显示；关闭：隐藏并停止读取额度。',
  usageDisplay_auto: '自动（默认）',
  usageDisplay_always: '常驻',
  usageDisplay_off: '关闭',
  baseURLLabel: '网关地址',
  baseURLHint: 'OpenAI 兼容的基础地址；用量接口与公开模型目录位于同一域名。',
  proxyURLLabel: '代理地址',
  proxyURLHint: '对话、模型目录与额度查询使用的 HTTP(S) / SOCKS5 代理，留空直连。',
  proxyURLInvalid: '请输入 http://、https:// 或 socks5:// 代理地址，不包含路径、查询参数或片段。',
  refreshMinutesLabel: '目录缓存（分钟）',
  refreshMinutesHint: '模型目录缓存时长；打开设置或点击刷新会立即更新。',
  streamIdleTimeoutMsLabel: '流空闲超时（毫秒）',
  streamIdleTimeoutMsHint: '流式响应两次数据间的最长等待时间，超时则失败。',
  requestPreparationTimeoutMsLabel: '请求准备超时（毫秒）',
  requestPreparationTimeoutMsHint: '路由发现、凭据读取与图片预处理的超时上限。',
  requestTimeoutMsLabel: '请求总超时（毫秒）',
  requestTimeoutMsHint: '单次请求总耗时上限，含路由发现、图片处理与账号回退。',
  retryModeLabel: '重试模式',
  retryModeHint: '标准：按次数上限重试 429 等临时故障；始终：持续重试直至成功或取消。',
  retryMode_normal: '标准',
  retryMode_always: '始终',
  retryMaxRetriesLabel: '最大重试次数',
  retryMaxRetriesHint: '标准模式下单次请求的最大重试次数，设为 0 关闭重试。',
  retryMaxDelayMsLabel: '最大重试间隔（毫秒）',
  retryMaxDelayMsHint: '指数退避与上游 Retry-After 的等待上限，需不小于初始延迟 500 ms。',
  maxImagesLabel: '单次图片数量上限',
  maxImagesHint: '留空继承基础配置；超出时最早的图片将转为文本占位。',
  maxRequestImageBytesLabel: '单次图片总大小上限（字节）',
  maxRequestImageBytesHint: '单次请求累计 base64 图片载荷的大小上限。',
  requestImagePixelBudgetLabel: '单图总像素上限',
  requestImagePixelBudgetHint: '单张图片缩放转换后的最大总像素数。',
  requestImageMaxBytesLabel: '单图目标大小（字节）',
  requestImageMaxBytesHint: '单张图片在 base64 编码前的目标压缩体积。',
  overridden: '已自定义',
  tabIssue: '存在异常',
  tabUnsaved: '有未保存的草稿',
  reset: '恢复默认',
  invalidValue: '不是有效值',
  invalidUrlDetail: '请输入不含凭据、查询参数或片段的 http:// 或 https:// 地址。',
  invalidIntRangeDetail: '请输入 {min} 到 {max} 之间的整数。',
  invalidIntMinDetail: '请输入不小于 {min} 的整数。',
  invalidNumberRangeDetail: '请输入 {min} 到 {max} 之间的数值。',
  invalidRetryMaxDelayDetail: '需不小于初始重试延迟（{min} 毫秒）且不超过 {max} 毫秒。',
  advancedDefaultValue: '默认：{value}',
  advancedDefaultEmpty: '默认：留空',
  advancedResetField: '将“{label}”恢复默认值',
  advancedUnitApprox: '≈ {value}',
  advancedUnitSeconds: '{value} 秒',
  advancedUnitMinutes: '{value} 分钟',
  advancedUnitHours: '{value} 小时',
  advancedUnitDays: '{value} 天',
  probeConnection: '测试连接',
  probeTesting: '正在测试…',
  probeHint: '探测草稿中的网关与代理连通性（模型列表与用量接口，不发送 API Key）。',
  probeModelsLabel: '模型列表',
  probeUsageLabel: '用量接口',
  probeOk: '{latency} ms · {count} 个模型',
  probeUsageOk: '{latency} ms',
  probeFailed: '失败：{error}',
  save: '保存',
  discard: '放弃',
  saving: '保存中…',
  savedFailed: '上次保存未按草稿生效；请修正数值或放弃修改。',
  readOnly: '此部署中设置文档为只读。',
  settingsLoading: '正在读取 OpenKodo 设置…',
  unavailable: '此部署未提供 OpenKodo 设置。',
  navLabel: 'OpenKodo',
  pageStatusOn: '服务已启用',
  pageStatusOff: '服务已停用',
  pageTitle: 'OpenKodo',
  pageSubtitle: 'OpenKodo 网关 · 账号、额度与模型',
  pageTabsLabel: 'OpenKodo 页面导航',
  tabOverview: '概览',
  tabAccounts: '账号',
  tabModels: '模型',
  tabHistory: '历史',
  tabAppearance: '外观',
  tabAdvanced: '高级设置',
  tabAbout: '关于',
  pageLoading: '正在读取 OpenKodo…',
  pageUnavailable: '此部署未提供 OpenKodo 页面。',
  pageCrashTitle: '页面渲染失败',
  pageCrashHint: '请从侧边栏重新打开；若持续失败，请查看诊断信息。',
  pageRetry: '重试',
  openFullPage: '打开完整页面',
  overviewCurrentAccount: '新会话默认账号',
  overviewSwitchAccount: '更改新会话默认账号',
  overviewManageAccounts: '管理账号',
  overviewProviderStatus: '服务状态',
  overviewWorkspaceTitle: '模型与界面',
  overviewWorkspaceModels: '目录模型',
  overviewWorkspaceModelsCount: '{enabled}/{total} 已开启',
  overviewOpenModels: '配置模型',
  overviewOpenAppearance: '外观设置',
  overviewOnboardTitle: '三步开始使用 OpenKodo',
  overviewOnboardSub: '添加账号后即可查看实时额度窗口与 5 小时请求数上限。',
  overviewOnboardStep1: '添加 OpenKodo API Key 并选择对应的订阅套餐档位。',
  overviewOnboardStep2: '在「模型」页勾选会话中显示的模型，按需调整上下文与思考预算。',
  overviewOnboardStep3: '在对话输入栏或侧边栏随时监控 5 小时、7 天与月度额度消耗。',
  overviewOnboardCta: '添加首个账号',
  overviewFallbackOrder: '回退顺序',
  overviewLoading: '正在读取账号与用量数据…',
  overviewQuotaTitle: '额度窗口',
  overviewRequestsTitle: '5 小时请求数上限',
  overviewPlanLabel: '套餐',
  accountsPageHint: 'Key 由宿主凭据服务安全保存，页面不回读明文。',
  modelsPageHint: '模型目录、可见性与容量覆盖均来自当前设置文档。',
  aboutTitle: '关于',
  aboutVersion: '版本',
  aboutPackage: '包名',
  aboutHost: '最低宿主',
  aboutEntry: '侧边栏入口',
  aboutBuild: '构建',
  aboutDiagnostics: '诊断',
  aboutCopyDiagnostics: '复制诊断摘要',
  aboutCopiedDiagnostics: '已复制',
  aboutCopyFailed: '复制失败',
  aboutExportHint: '仅包含版本、功能开关、账号数量与错误摘要，绝不包含任何 API Key。',
  aboutRepo: '仓库',
  aboutDocs: '文档',
  aboutChangelog: '更新日志',
  aboutOk: '可用',
  aboutOff: '不可用',
  aboutNa: '未上报',
  aboutLastRefresh: '最近刷新',
  aboutEntryValue: 'Shown in the sidebar, under Plugins',
  historyTitle: '用量历史',
  historySub: '仅保存在本机，不会上传任何内容。',
  historyWindow: '时间范围',
  historyWindow7: '7 天',
  historyWindow14: '14 天',
  historyWindow30: '30 天',
  historyWindow90: '90 天',
  historyTotal: '已花费',
  historyRequests: '请求数',
  historyAverage: '每次平均',
  historyBusiest: '最忙的一天',
  historyChartLabel: '每日花费',
  historyEmpty: '还没有记录。下一次 OpenKodo 请求上报花费后，这里就会出现数据。',
  historyDisabled: '历史记录已关闭。可在「高级设置」中打开「记录用量历史」。',
  historyUnavailable: '当前部署没有提供用量历史。',
  historyFailed: '读取用量历史失败。',
  historyRetry: '重试',
  historyByModel: '按模型',
  historyByAccount: '按账号',
  historyNoModel: '未命名模型',
  historyEntries: '已保留 {count} 条',
  historyClear: '清空历史',
  historyClearHint: '只删除本机记录的花费数据，不会影响额度本身。',
  historyClearConfirm: '确定清空 {count} 条请求记录？',
  historyCleared: '已清空 {count} 条记录。',
  historyClearFailed: '清空历史失败。',
  historyTruncated: '仅保留最近 {count} 条请求记录。',
  historyModelRequests: '{count} 次请求',
  usageHistoryLabel: '记录用量历史',
  usageHistorySummary: '在本机记录每次请求的花费，不上传任何内容。',
  usageHistoryHint: '「历史」标签页用它绘制图表；清空历史不会影响额度本身。',
  usageHistoryDaysLabel: '保留天数',
  usageHistoryDaysSummary: '历史保留多少天，超出的记录会自动老化。',
  usageHistoryDaysHint: '设为 0 只停止记录，不会删除已有数据。',
  modelUnavailableBadge: '暂不可用',
  modelUnavailableHint: '网关列出了该模型，但实际返回 HTTP {status}：{reason}这通常表示上游提供方尚未启用，请先选用其他模型。',
}

/** Every copy key this page's dictionaries must supply. */
export type OpenKodoKey = keyof typeof en

/** All visual values shared by the settings and quota surfaces. */
export interface KodoThemeTokens {
  readonly bg: string
  readonly surface: string
  readonly surface2: string
  readonly border: string
  /** Control boundary; a checked local value so WCAG 1.4.11 3:1 never depends on Host tokens. */
  readonly borderStrong: string
  readonly text: string
  readonly muted: string
  readonly accent: string
  readonly accentSoft: string
  readonly onAccent: string
  /** A complete box-shadow declaration, not merely a shadow color. */
  readonly shadow: string
  readonly success: string
  readonly warning: string
  readonly danger: string
  readonly font: string
  readonly displayFont: string
  readonly numberFont: string
  readonly radiusSmall: string
  readonly radiusControl: string
  readonly radiusPill: string
  readonly radiusOption: string
  readonly radiusCard: string
  readonly radiusPopover: string
  readonly radiusModal: string
  readonly focusWidth: string
  readonly displayWeight: string
  readonly displayTracking: string
}

/** Host color scheme the native theme follows. */
export type KodoThemeScheme = 'dark' | 'light'

const NATIVE_FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif'
const NATIVE_NUMBER_FONT = '"SFMono-Regular", Consolas, "Liberation Mono", monospace'

/**
 * Share of the theme's text colour mixed into a quota bar's track. Host light
 * can paint the layer a card sits on with the card's own colour, so a track
 * made of that surface token disappears against it; mixing text into the
 * backdrop keeps the bar legible on every Host surface the pale layer cannot
 * guarantee. Exported so the contrast tests composite exactly the percentage
 * the stylesheet paints.
 */
export const QUOTA_TRACK_PERCENT = 18

/**
 * Neutral values used when Native cannot resolve a Host token, and the resolved
 * value of every contrast-checked token: those must keep WCAG 1.4.11 3:1
 * whatever palette Host or a third-party theme supplies.
 */
export const KODO_THEME_FALLBACKS: Record<KodoThemeScheme, KodoThemeTokens> = {
  dark: {
    bg: '#0f0f0f', surface: '#212123', surface2: '#292929', border: '#3c3c3d', borderStrong: '#808288',
    text: '#f5f5f5', muted: '#a2a4a6', accent: '#7aaaff',
    accentSoft: '#1c2b45', onAccent: '#0f0f0f',
    shadow: '0 18px 48px #00000066', success: '#4ed17e', warning: '#f7ad31', danger: '#f87171',
    font: NATIVE_FONT, displayFont: NATIVE_FONT, numberFont: NATIVE_NUMBER_FONT,
    radiusSmall: '4px', radiusControl: '8px', radiusPill: '8px', radiusOption: '8px', radiusCard: '12px', radiusPopover: '12px', radiusModal: '16px',
    focusWidth: '2px', displayWeight: '600', displayTracking: 'normal',
  },
  light: {
    bg: '#fafafa', surface: '#ffffff', surface2: '#f5f5f5', border: '#e5e5e5', borderStrong: '#7f8287',
    text: '#292929', muted: '#65676b', accent: '#4176e6',
    accentSoft: '#edf3fe', onAccent: '#ffffff',
    shadow: '0 18px 48px #00000026', success: '#2f7d4f', warning: '#9a5b07', danger: '#b4232d',
    font: NATIVE_FONT, displayFont: NATIVE_FONT, numberFont: NATIVE_NUMBER_FONT,
    radiusSmall: '4px', radiusControl: '8px', radiusPill: '8px', radiusOption: '8px', radiusCard: '12px', radiusPopover: '12px', radiusModal: '16px',
    focusWidth: '2px', displayWeight: '600', displayTracking: 'normal',
  },
}

/**
 * Native follows Host semantics for surfaces, text, accent and status colors.
 * The contrast-checked control boundary keeps its local value; see the comment
 * on the returned object.
 */
function nativeTheme(scheme: KodoThemeScheme): KodoThemeTokens {
  const fallback = KODO_THEME_FALLBACKS[scheme]
  return {
    bg: `var(--dsw-alias-bg-base, ${fallback.bg})`,
    surface: `var(--dsw-alias-bg-layer-1, ${fallback.surface})`,
    surface2: `var(--dsw-alias-bg-layer-2, ${fallback.surface2})`,
    border: `var(--dsw-alias-border-l1, ${fallback.border})`,
    // The contrast-checked control boundary stays Host-independent on purpose:
    // Host's border-l2 is a hairline divider, so following it drops text inputs
    // below the WCAG 1.4.11 3:1 contract this file promises. It is the only
    // color token Native does not take from Host.
    borderStrong: fallback.borderStrong,
    text: `var(--dsw-alias-label-primary, ${fallback.text})`,
    muted: `var(--dsw-alias-label-secondary, ${fallback.muted})`,
    accent: `var(--dsw-alias-brand-primary, ${fallback.accent})`,
    accentSoft: `color-mix(in srgb, var(--dsw-alias-brand-primary, ${fallback.accent}) 16%, var(--dsw-alias-bg-base, ${fallback.bg}))`,
    onAccent: `var(--dsw-alias-bg-base, ${fallback.onAccent})`,
    shadow: `var(--dsw-elevation-prominent, ${fallback.shadow})`,
    success: `var(--dsw-alias-state-success-primary, ${fallback.success})`,
    warning: `var(--dsw-alias-state-warn-primary, ${fallback.warning})`,
    danger: `var(--dsw-alias-state-error-primary, ${fallback.danger})`,
    font: `var(--dsw-font-family, var(--dsh-font-family-text, ${fallback.font}))`,
    displayFont: `var(--dsw-font-family, var(--dsh-font-family-text, ${fallback.displayFont}))`,
    numberFont: `var(--ds-font-family-code, var(--dsh-font-family-code, ${fallback.numberFont}))`,
    radiusSmall: `var(--dsw-radius-xs, ${fallback.radiusSmall})`,
    radiusControl: `var(--dsw-radius-sm, ${fallback.radiusControl})`,
    radiusPill: `var(--dsw-radius-sm, ${fallback.radiusPill})`,
    radiusOption: `var(--dsw-radius-sm, ${fallback.radiusOption})`,
    radiusCard: `var(--dsw-radius-md, ${fallback.radiusCard})`,
    radiusPopover: `var(--dsw-radius-md, ${fallback.radiusPopover})`,
    radiusModal: `var(--dsw-radius-lg, ${fallback.radiusModal})`,
    focusWidth: `var(--dsw-focus-ring-width, ${fallback.focusWidth})`,
    displayWeight: fallback.displayWeight,
    displayTracking: fallback.displayTracking,
  }
}

/** The single native theme, per Host color scheme. */
export const KODO_THEME_TOKENS: Record<KodoThemeScheme, KodoThemeTokens> = {
  dark: nativeTheme('dark'),
  light: nativeTheme('light'),
}

function readHostScheme(): KodoThemeScheme {
  return typeof document === 'undefined' || document.body?.hasAttribute('data-ds-dark-theme') ? 'dark' : 'light'
}

const hostSchemeListeners = new Set<() => void>()
let hostSchemeObserver: MutationObserver | undefined
let hostSchemeObservedBody: HTMLElement | null = null

function ensureHostSchemeObserver(): void {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return
  const body = document.body
  if (body === null) return
  if (hostSchemeObserver !== undefined && hostSchemeObservedBody === body) return
  hostSchemeObserver?.disconnect()
  hostSchemeObservedBody = body
  hostSchemeObserver = new MutationObserver(() => {
    for (const listener of hostSchemeListeners) listener()
  })
  hostSchemeObserver.observe(body, { attributes: true, attributeFilter: ['data-ds-dark-theme'] })
}

function subscribeHostScheme(listener: () => void): () => void {
  hostSchemeListeners.add(listener)
  ensureHostSchemeObserver()
  return () => {
    hostSchemeListeners.delete(listener)
    if (hostSchemeListeners.size === 0) {
      hostSchemeObserver?.disconnect()
      hostSchemeObserver = undefined
      hostSchemeObservedBody = null
    }
  }
}

/** Follow the Host's body color-scheme marker via one shared MutationObserver. */
export function useHostScheme(): KodoThemeScheme {
  return useSyncExternalStore(subscribeHostScheme, readHostScheme, () => 'dark')
}

/** Resolve the native theme in the Host's current color scheme. */
export function useKodoThemeTokens(): KodoThemeTokens {
  return KODO_THEME_TOKENS[useHostScheme()]
}

const dateTimeFormatters = new Map<string, Intl.DateTimeFormat>()
const priceFormatters = new Map<string, Intl.NumberFormat>()
const creditFormatters = new Map<string, Intl.NumberFormat>()
const tokenFormatters = new Map<string, Intl.NumberFormat>()

/** A published rate in USD per million tokens, with only the digits the rate needs. */
export function formatTokenPrice(rate: number, locale?: string): string {
  let formatter = priceFormatters.get(locale ?? '')
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: 2, maximumFractionDigits: 4 })
    priceFormatters.set(locale ?? '', formatter)
  }
  return formatter.format(rate)
}

/** Copy lookup used by the shared presentation helpers. */
export type CopyTranslate = (key: keyof typeof en, params?: Record<string, unknown>) => string

/** A credit amount in US dollars, rounded to cents. */
export function formatCredits(amount: number, locale?: string): string {
  let formatter = creditFormatters.get(locale ?? '')
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: 2, maximumFractionDigits: 2 })
    creditFormatters.set(locale ?? '', formatter)
  }
  return formatter.format(amount)
}

/** Group a token count, as used by context-tier thresholds. */
export function formatTokenCount(value: number, locale?: string): string {
  let formatter = tokenFormatters.get(locale ?? '')
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale)
    tokenFormatters.set(locale ?? '', formatter)
  }
  return formatter.format(value)
}

/** True when a window already refuses requests. */
export function isWindowLimited(window: { status?: string; percent: number }): boolean {
  return window.status === 'rate-limited' || window.percent >= 100
}

/**
 * The one-decimal reading of one window.
 *
 * Percentages arrive with two decimals; one decimal keeps a fine-grained window
 * readable without overflowing the fixed columns. A whole value renders without
 * the fraction (`46.92` → `46.9`, `25` → `25`) because a JS number drops a
 * trailing zero. 100% keeps meaning "this window refuses requests" rather than
 * "rounded up to the cap", so a nearly spent window reads 99.9%.
 */
export function displayPercent(window: { status?: string; percent: number }): number {
  if (isWindowLimited(window)) return 100
  const clamped = Math.min(100, Math.max(0, window.percent))
  // 99.9, not 100: an unspent window must never read as a refusing one.
  return Math.min(99.9, Math.round(clamped * 10) / 10)
}

/** `$used / $limit` for a window whose absolute amounts the Host reported. */
export function spendAmount(
  window: { used?: number; limit?: number },
  t: CopyTranslate,
  locale?: string,
): string | undefined {
  if (window.used === undefined || window.limit === undefined) return undefined
  return t('usageCredits', { used: formatCredits(window.used, locale), limit: formatCredits(window.limit, locale) })
}

/**
 * The monthly pool's two lines: `$used / $limit` like every other window, plus
 * what is still left. A wallet-only account has no pool at all and says so
 * instead of reading as a zero-percent pool.
 */
export function monthlyLines(
  usage: KodoUsage,
  t: CopyTranslate,
  locale?: string,
): { amount?: string; note?: string } {
  if (usage.monthly.limit === undefined) {
    return {
      amount: t('usageNoMonthlyPool'),
      ...(usage.balance === undefined ? {} : { note: `${t('usageBalanceLabel')} ${formatCredits(usage.balance, locale)}` }),
    }
  }
  const remaining = usage.balance ?? Math.max(0, usage.monthly.limit - (usage.monthly.used ?? 0))
  const amount = spendAmount(usage.monthly, t, locale)
  return {
    ...(amount === undefined ? {} : { amount }),
    note: t('usageRemaining', { amount: formatCredits(remaining, locale) }),
  }
}

/** Keep a Host diagnostic to the length the surfaces can show. */
export function truncateDiagnostic(message: string, max = 512): string {
  return message.length > max ? `${message.slice(0, max)}…` : message
}

const requestCreditFormatters = new Map<string, Intl.NumberFormat>()

/**
 * The credits of one finished request. Per-request amounts are tiny, so they
 * keep enough decimals to stay readable and a non-zero value never prints as
 * "$0.00".
 * @param amount - the credits the gateway reported, in US dollars.
 * @param locale - active client locale.
 * @returns the formatted amount.
 */
export function formatRequestCredits(amount: number, locale?: string): string {
  if (!Number.isFinite(amount) || amount === 0) return formatCredits(0, locale)
  const digits = Math.min(8, Math.max(4, Math.ceil(-Math.log10(Math.abs(amount))) + 1))
  const key = `${locale ?? ''}:${digits}`
  let formatter = requestCreditFormatters.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: digits, maximumFractionDigits: digits })
    requestCreditFormatters.set(key, formatter)
  }
  return formatter.format(amount)
}

/**
 * A compact relative time, in the same units the quota windows use.
 * @param at - the event time in Unix milliseconds.
 * @param t - copy lookup.
 * @param now - the current time in Unix milliseconds.
 * @returns the relative time.
 */
export function formatRelativeTime(at: number, t: CopyTranslate, now = Date.now()): string {
  const elapsed = Math.max(0, now - at)
  const seconds = Math.floor(elapsed / 1000)
  if (seconds < 3) return t('relativeNow')
  if (seconds < 60) return t('relativeSeconds', { value: seconds })
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return t('relativeMinutes', { value: minutes })
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return t('relativeHours', { value: hours })
  return t('relativeDays', { value: Math.floor(hours / 24) })
}

/**
 * The per-request credits line, or undefined when the gateway reported none.
 * @param usage - the account's live usage.
 * @param t - copy lookup.
 * @param locale - active client locale.
 * @param now - the current time in Unix milliseconds.
 * @returns the line, or undefined.
 */
export function lastRequestText(
  usage: KodoUsage,
  t: CopyTranslate,
  locale?: string,
  now = Date.now(),
): string | undefined {
  const last = usage.lastRequest
  if (last === undefined) return undefined
  const parts = [formatRequestCredits(last.used, locale)]
  if (last.model !== undefined) parts.push(last.model)
  parts.push(formatRelativeTime(last.at, t, now))
  return `${t('lastRequestLabel')} ${parts.join(' · ')}`
}

/**
 * One account-switch notice naming both accounts, the reason and when it
 * happened. An account without a display name falls back to its reference.
 * @param notice - the switch the Host recorded for this account.
 * @param accounts - the account set the notice refers to.
 * @param t - copy lookup.
 * @param now - the current time in Unix milliseconds.
 * @returns the notice text.
 */
export function failoverNoticeText(
  notice: KodoAccountSwitch,
  accounts: readonly { apiKeyEnv: string; name?: string }[],
  t: CopyTranslate,
  now = Date.now(),
): string {
  const nameOf = (ref: string): string => accounts.find(account => account.apiKeyEnv === ref)?.name || ref
  const key = notice.reason === 'quota' ? 'switchNotice_quota'
    : notice.reason === 'rate-limit' ? 'switchNotice_rate-limit' : 'switchNotice_credential'
  return `${t(key, { from: nameOf(notice.fromRef), to: nameOf(notice.toRef) })} · ${formatRelativeTime(notice.at, t, now)}`
}

/**
 * The localized reason and next step for one refused usage read. The Host
 * message stays English and is only ever a secondary diagnostic line.
 * @param failure - the refused read's classified shape.
 * @param t - copy lookup.
 * @returns the headline to show.
 */
export function usageFailureCopy(
  failure: { status?: number; missingCredential?: boolean },
  t: CopyTranslate,
): string {
  if (failure.missingCredential) return t('usageMissingCredential')
  if (failure.status === 401 || failure.status === 403) return t('usageErrorAuth')
  if (failure.status === 402) return t('usageErrorQuota')
  if (failure.status === 429) return t('usageErrorRateLimit')
  return t('usageErrorUnknown')
}

const DEFAULT_DATE_TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  year: 'numeric', month: 'numeric', day: 'numeric',
  hour: 'numeric', minute: 'numeric', second: 'numeric',
}

/** Format a date/time stamp using a module-level cached Intl.DateTimeFormat instance. */
export function formatDateTime(
  value: number | string | Date,
  locale?: string,
  options?: Intl.DateTimeFormatOptions,
): string {
  const date = value instanceof Date ? value : new Date(value)
  const resolved = options ?? DEFAULT_DATE_TIME_OPTIONS
  const key = `${locale ?? ''}:${options ? JSON.stringify(options) : 'default'}`
  let fmt = dateTimeFormatters.get(key)
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(locale, resolved)
    dateTimeFormatters.set(key, fmt)
  }
  return fmt.format(date)
}

const tokenSchemes = new WeakMap<KodoThemeTokens, KodoThemeScheme>([
  [KODO_THEME_FALLBACKS.dark, 'dark'],
  [KODO_THEME_FALLBACKS.light, 'light'],
  [KODO_THEME_TOKENS.dark, 'dark'],
  [KODO_THEME_TOKENS.light, 'light'],
])

const themeStyleCache = new WeakMap<KodoThemeTokens, CSSProperties>()

/** Internal derived custom properties; third-party themes customize the Host tokens instead. */
export function themeStyle(tokens: KodoThemeTokens): CSSProperties {
  let style = themeStyleCache.get(tokens)
  if (style) return style
  const scheme = tokenSchemes.get(tokens) ?? (tokens.bg.trim().toLowerCase().startsWith('#f') ? 'light' : 'dark')
  const dark = scheme === 'dark'
  const solid = KODO_THEME_FALLBACKS[scheme]
  style = {
    '--kodo-bg': tokens.bg,
    '--kodo-surface': tokens.surface,
    /* Full background values for the two surfaces that float over Host content:
       the settings page over the conversation column and the composer popover
       over the home hero. A Host colour that is translucent would let the layer
       underneath show through the card gaps, so the theme colour is composited
       over this scheme's opaque fallback. */
    '--kodo-page-bg': `linear-gradient(${tokens.bg}, ${tokens.bg}), ${solid.bg}`,
    '--kodo-popover-bg': `linear-gradient(${tokens.surface}, ${tokens.surface}), ${solid.surface}`,
    /* The sheet the settings section is mounted on. The settings dialog paints
       its own surface with the Host's layer-1 token, one step lighter than the
       application base the console page fills the main column with; the section
       has to continue that sheet instead of drawing a second, darker plane
       inside it. The fallback keeps the page's own opaque composite for hosts
       that publish no layer token. */
    '--kodo-sheet-bg': `var(--dsw-alias-bg-layer-1, linear-gradient(${tokens.bg}, ${tokens.bg}), ${solid.bg})`,
    '--kodo-surface-2': tokens.surface2,
    '--kodo-surface-sunken': dark
      ? `color-mix(in srgb, ${tokens.bg} 55%, ${tokens.surface})`
      : `color-mix(in srgb, ${tokens.surface2} 95%, #000000)`,
    '--kodo-surface-panel': dark
      ? `color-mix(in srgb, ${tokens.bg} 40%, ${tokens.surface})`
      : `color-mix(in srgb, ${tokens.bg} 65%, ${tokens.surface2})`,
    '--kodo-surface-drawer': dark
      ? `color-mix(in srgb, ${tokens.surface} 80%, ${tokens.bg})`
      : tokens.surface2,
    '--kodo-surface-elevated': dark
      ? `color-mix(in srgb, ${tokens.surface} 45%, ${tokens.surface2})`
      : tokens.surface,
    '--kodo-surface-3': dark
      ? `color-mix(in srgb, ${tokens.surface2} 95%, #ffffff)`
      : tokens.surface,
    '--kodo-border': tokens.border,
    '--kodo-border-subtle': `color-mix(in srgb, ${tokens.border} 60%, transparent)`,
    '--kodo-border-strong': tokens.borderStrong,
    '--kodo-border-elevated': dark
      ? `color-mix(in srgb, ${tokens.borderStrong} 52%, ${tokens.border})`
      : `color-mix(in srgb, ${tokens.borderStrong} 40%, ${tokens.border})`,
    '--kodo-highlight': dark
      ? 'color-mix(in srgb, #ffffff 7%, transparent)'
      : 'color-mix(in srgb, #ffffff 80%, transparent)',
    '--kodo-highlight-soft': dark
      ? 'color-mix(in srgb, #ffffff 4%, transparent)'
      : 'color-mix(in srgb, #ffffff 60%, transparent)',
    '--kodo-card-shadow': dark ? 'inset 0 1px 0 var(--kodo-highlight-soft)' : '0 1px 2px #0000000b',
    '--kodo-tile-shadow': dark ? 'inset 0 1px 0 var(--kodo-highlight), 0 1px 3px #00000033' : '0 1px 3px #00000012',
    '--kodo-text': tokens.text,
    '--kodo-muted': tokens.muted,
    '--kodo-muted-soft': `color-mix(in srgb, ${tokens.muted} 86%, ${tokens.surface})`,
    '--kodo-accent': tokens.accent,
    '--kodo-accent-soft': tokens.accentSoft,
    '--kodo-on-accent': tokens.onAccent,
    '--kodo-shadow': tokens.shadow,
    '--kodo-success': tokens.success,
    '--kodo-warning': tokens.warning,
    '--kodo-danger': tokens.danger,
    '--kodo-font': tokens.font,
    '--kodo-display-font': tokens.displayFont,
    '--kodo-number-font': tokens.numberFont,
    '--kodo-radius-small': tokens.radiusSmall,
    '--kodo-radius-control': tokens.radiusControl,
    '--kodo-radius-pill': tokens.radiusPill,
    '--kodo-radius-option': tokens.radiusOption,
    '--kodo-radius-card': tokens.radiusCard,
    '--kodo-radius-popover': tokens.radiusPopover,
    '--kodo-radius-modal': tokens.radiusModal,
    /* Control metrics shared by every surface, so the settings section and the
       console page cannot drift apart. */
    '--kodo-radius-input': tokens.radiusCard,
    '--kodo-hairline': '0.5px',
    '--kodo-control-height': '32px',
    '--kodo-control-font-size': '14px',
    '--kodo-chip-height': '28px',
    '--kodo-chip-font-size': '13px',
    '--kodo-tab-height': '38px',
    '--kodo-tab-font-size': '13px',
    '--kodo-tab-padding': '0 11px',
    '--kodo-hit-target': '24px',
    '--kodo-focus-width': tokens.focusWidth,
    '--kodo-display-weight': tokens.displayWeight,
    '--kodo-display-tracking': tokens.displayTracking,
    '--kodo-track': `color-mix(in srgb, ${tokens.text} ${QUOTA_TRACK_PERCENT}%, transparent)`,
  } as CSSProperties
  themeStyleCache.set(tokens, style)
  return style
}
