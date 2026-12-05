/**
 * Statistics export: the CSV and JSON a reader takes to a spreadsheet.
 *
 * The history is local, so the export is a pure function over the aggregate the
 * page already holds. What matters here is that the file survives a spreadsheet
 * (quoting, no formula injection) and stays recognisable later (named sections,
 * a self-describing JSON header).
 */
import { describe, expect, it } from 'vitest'
import { csvField, historyFileName, historyToCsv, historyToJson } from '../src/client/pages/export.ts'
import type { UsageHistory } from '../src/contracts.ts'

/** One aggregate with two days, two models and one account. */
function historyOf(overrides: Partial<UsageHistory> = {}): UsageHistory {
  return {
    since: Date.UTC(2026, 11, 3),
    requests: 5,
    used: 3.5,
    days: [
      { day: '2026-12-04', used: 1, requests: 2 },
      { day: '2026-12-05', used: 2.5, requests: 3 },
    ],
    models: [
      { model: 'deepseek-v4.1-flash', used: 2.5, requests: 3 },
      { model: 'glm-5.3', used: 1, requests: 2 },
    ],
    accounts: [{ ref: 'OPENKODO_API_KEY', used: 3.5, requests: 5 }],
    retained: 5,
    recording: true,
    ...overrides,
  }
}

/** The money formatter the page passes in, kept locale-free for assertions. */
const money = (amount: number): string => amount.toFixed(2)

describe('csv field', () => {
  it('quotes only when a delimiter, quote or line break requires it', () => {
    expect(csvField('plain')).toBe('plain')
    expect(csvField(42)).toBe('42')
    expect(csvField('a,b')).toBe('"a,b"')
    expect(csvField('say "hi"')).toBe('"say ""hi"""')
    expect(csvField('two\nlines')).toBe('"two\nlines"')
  })

  it('defuses a cell a spreadsheet would run as a formula', () => {
    // Model ids and account references come from the gateway, not the reader.
    expect(csvField('=cmd()')).toBe("'=cmd()")
    expect(csvField('+1')).toBe("'+1")
    expect(csvField('-2')).toBe("'-2")
    expect(csvField('@x')).toBe("'@x")
    // A quoted formula is still a formula unless the quote comes first.
    expect(csvField('=a,b')).toBe('"\'=a,b"')
  })
})

describe('csv export', () => {
  it('writes a header and one labelled row per day, model, account and the total', () => {
    const text = historyToCsv(historyOf(), money)
    const rows = text.split('\r\n').filter(Boolean)
    expect(rows[0]).toBe('section,name,date,spent,requests')
    expect(rows).toContain('day,,2026-12-04,1.00,2')
    expect(rows).toContain('day,,2026-12-05,2.50,3')
    expect(rows).toContain('model,deepseek-v4.1-flash,,2.50,3')
    expect(rows).toContain('account,OPENKODO_API_KEY,,3.50,5')
    expect(rows).toContain('total,,,3.50,5')
    // CRLF endings and a trailing newline: what spreadsheets expect.
    expect(text.endsWith('\r\n')).toBe(true)
  })

  it('names an unnamed model instead of writing an empty cell', () => {
    const text = historyToCsv(historyOf({ models: [{ model: '', used: 1, requests: 1 }] }), money)
    expect(text).toContain('model,(unnamed),,1.00,1')
  })
})

describe('json export', () => {
  it('writes a self-describing document', () => {
    const parsed = JSON.parse(historyToJson(historyOf(), 7, Date.UTC(2026, 11, 5, 4))) as Record<string, unknown>
    expect(parsed.format).toBe('dsh-openkodo/usage-history')
    expect(parsed.version).toBe(1)
    expect(parsed.exportedAt).toBe('2026-12-05T04:00:00.000Z')
    expect(parsed.windowDays).toBe(7)
    expect(parsed.totals).toEqual({ spentUsd: 3.5, requests: 5, retained: 5 })
    expect((parsed.days as unknown[]).length).toBe(2)
    expect(JSON.parse(historyToJson(historyOf(), 7, 0)).days).toHaveLength(2)
  })
})

describe('file name', () => {
  it('stamps the export day and the format', () => {
    expect(historyFileName('csv', Date.UTC(2026, 11, 5, 4))).toBe('dsh-openkodo-usage-2026-12-05.csv')
    expect(historyFileName('json', Date.UTC(2026, 11, 31, 23))).toBe('dsh-openkodo-usage-2026-12-31.json')
  })
})
