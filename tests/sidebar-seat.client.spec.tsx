// @vitest-environment jsdom
/**
 * The sidebar seat and its floating card.
 *
 * The card cannot sit in the host's footer lane without taking width from the
 * other plugins registered there, so it floats above a 36px seat instead. These
 * assertions cover what makes that arrangement usable: the seat is a real
 * focusable control, it opens the card without relying on hover, and the card
 * keeps its content.
 */
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { SidebarQuota } from '../src/client/UsagePill.tsx'
import { usageOf } from './support/pages.tsx'
import { en } from '../src/client/presentation.ts'

/** The minimum the component needs from the host faces. */
function propsOf(overrides: Record<string, unknown> = {}) {
  const value = {
    enabled: true, showSidebarQuota: true, usageDisplay: 'auto', usagePillStyle: 'badge',
    usagePillBorder: true, kodoPlan: 'go', baseURL: 'https://api.openkodo.dev/v1', proxyURL: '',
    accounts: [{ id: 'a', name: 'kodo1205', apiKeyEnv: 'OPENKODO_API_KEY' }], apiKeyEnv: 'OPENKODO_API_KEY',
  }
  // `useSyncExternalStore` compares snapshots by identity, so the object has to be
  // stable across calls or React re-renders forever.
  const snapshot = { status: 'ready', writable: true, value, user: undefined }
  const usage = usageOf()
  return {
    settings: {
      getSnapshot: () => snapshot,
      subscribe: () => () => {},
    },
    credentialChanges: { getSnapshot: () => 0, subscribe: () => () => {} },
    readUsage: async () => usage,
    readAccountUsage: async () => usage,
    getLocale: () => 'en-US',
    t: (key: keyof typeof en, params?: Record<string, unknown>) => {
      let text = String(en[key] ?? key)
      for (const [k, v] of Object.entries(params ?? {})) text = text.replaceAll(`{${k}}`, String(v))
      return text
    },
    wide: true,
    ...overrides,
  } as never
}

/** A settings face whose snapshot is stable but reports the card as switched off. */
function switchedOff(): Record<string, unknown> {
  const value = {
    enabled: true, showSidebarQuota: false, usageDisplay: 'auto', usagePillStyle: 'badge',
    usagePillBorder: true, kodoPlan: 'go', baseURL: 'https://api.openkodo.dev/v1', proxyURL: '',
    accounts: [{ id: 'a', name: 'kodo1205', apiKeyEnv: 'OPENKODO_API_KEY' }], apiKeyEnv: 'OPENKODO_API_KEY',
  }
  const snapshot = { status: 'ready', writable: true, value, user: undefined }
  return { settings: { getSnapshot: () => snapshot, subscribe: () => () => {} } }
}

/** The seat button, once the reading settles. */
async function seatOf(container: HTMLElement): Promise<HTMLButtonElement> {
  return waitFor(() => {
    const seat = container.querySelector('[data-seat]') as HTMLButtonElement | null
    expect(seat).toBeTruthy()
    return seat as HTMLButtonElement
  })
}

describe('sidebar seat', () => {
  it('renders one focusable seat instead of a full-width card', async () => {
    const { container } = render(<SidebarQuota {...propsOf()} />)
    const seat = await seatOf(container)
    expect(seat.tagName).toBe('BUTTON')
    // Open by default: the reader already switched the sidebar quota on.
    expect(seat.getAttribute('aria-expanded')).toBe('true')
  })

  it('collapses and reopens from the seat, without relying on hover', async () => {
    const { container } = render(<SidebarQuota {...propsOf()} />)
    const seat = await seatOf(container)
    const root = container.querySelector('[data-wide]') as HTMLElement
    // Touch and keyboard users get no hover, so the seat itself must open it.
    expect(root.getAttribute('data-open')).toBe('true')
    fireEvent.click(seat)
    await waitFor(() => { expect(root.getAttribute('data-open')).toBe('false') })
    expect(seat.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(seat)
    await waitFor(() => { expect(root.getAttribute('data-open')).toBe('true') })
  })

  it('keeps the whole reading inside the card', async () => {
    render(<SidebarQuota {...propsOf()} />)
    await waitFor(() => { expect(screen.getByText(en.usage_rolling)).toBeTruthy() })
    // The card only moved out of the row; it did not lose content.
    expect(screen.getByText(en.usage_weekly)).toBeTruthy()
    expect(screen.getByText(en.usage_monthly)).toBeTruthy()
  })

  it('collapses from the close button inside the card', async () => {
    const { container } = render(<SidebarQuota {...propsOf()} />)
    const seat = await seatOf(container)
    const root = container.querySelector('[data-wide]') as HTMLElement
    await waitFor(() => { expect(root.getAttribute('data-open')).toBe('true') })
    const close = container.querySelector('[data-close]') as HTMLButtonElement
    expect(close).toBeTruthy()
    // A card that opens by default must offer its own way back to the seat.
    fireEvent.click(close)
    await waitFor(() => { expect(root.getAttribute('data-open')).toBe('false') })
    expect(seat.getAttribute('aria-expanded')).toBe('false')
  })

  it('stays collapsed after the click, instead of being reopened by the pointer', async () => {
    // The bug: the collapse worked for a moment and then the card came back,
    // because hover was a second way to show it and the pointer was still there.
    const { container } = render(<SidebarQuota {...propsOf()} />)
    const seat = await seatOf(container)
    const root = container.querySelector('[data-wide]') as HTMLElement
    await waitFor(() => { expect(root.getAttribute('data-open')).toBe('true') })
    fireEvent.click(container.querySelector('[data-close]') as HTMLButtonElement)
    await waitFor(() => { expect(root.getAttribute('data-open')).toBe('false') })
    // Focus moved to the seat, which is outside the card, so the click that
    // closed it cannot hold it focused open either.
    expect(document.activeElement).toBe(seat)
    // Settle past the collapse transition and confirm it did not bounce back.
    await new Promise(resolve => setTimeout(resolve, 300))
    expect(root.getAttribute('data-open')).toBe('false')
  })

  it('reopens from the seat after collapsing', async () => {
    const { container } = render(<SidebarQuota {...propsOf()} />)
    const seat = await seatOf(container)
    const root = container.querySelector('[data-wide]') as HTMLElement
    await waitFor(() => { expect(root.getAttribute('data-open')).toBe('true') })
    fireEvent.click(container.querySelector('[data-close]') as HTMLButtonElement)
    await waitFor(() => { expect(root.getAttribute('data-open')).toBe('false') })
    fireEvent.click(seat)
    await waitFor(() => { expect(root.getAttribute('data-open')).toBe('true') })
    // Reopening clears the collapse marker so hover peeking works again.
    await waitFor(() => { expect(root.getAttribute('data-collapsed')).toBeNull() })
  })

  it('renders nothing when the reader has the sidebar card switched off', async () => {
    const { container } = render(<SidebarQuota {...propsOf(switchedOff())} />)
    // Give the effect a turn, then assert the lane stays empty.
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(container.querySelector('[data-seat]')).toBeNull()
  })
})
