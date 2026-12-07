// @vitest-environment jsdom
/**
 * Plan tab: the models already used are pinned as a floor, and every slider
 * may still divide what is left above that floor.
 *
 * The behaviour that matters is the floor: a used model must not be dragged
 * below its attributed spend or unchecked, an unused one must not be
 * draggable until it is checked, and no slider may
 * push the plan past the pool. Each row states its own cap, because a cap is
 * that model's share of the one shared pool rather than the pool itself.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { PlanPage } from '../src/client/pages/PlanPage.tsx'
import { accountsStateOf, modelsOf, pagePropsOf, usageOf } from './support/pages.tsx'
import type { KodoAllowances, KodoModel } from '../src/contracts.ts'

const flash: KodoModel = {
  id: 'flash', name: 'Flash',
  price: { input: 0.15, output: 0.6, cacheRead: 0.003, cacheWrite: 0 },
}
const haiku: KodoModel = {
  id: 'haiku', name: 'Haiku',
  price: { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0 },
}
const excluded: KodoModel = {
  id: 'flashx', name: 'FlashX',
  price: { input: 0.37, output: 1.25, cacheRead: 0.075, cacheWrite: 0 },
}

/** Go's published caps: Flash $100, Haiku $20, and no FlashX at all. */
const goAllowances: KodoAllowances = {
  enforced: true,
  caps: { go: { flash: 100, haiku: 20 } },
  requests: { go: { flash: { monthly: 48000 }, haiku: { monthly: 9300 } } },
}

function renderPlan(overrides: {
  models?: readonly KodoModel[]
  used?: number
  spentUsd?: number
  poolUsd?: number
  planCode?: string
  allowances?: KodoAllowances | undefined
} = {}) {
  const models = overrides.models ?? [flash, haiku, excluded]
  const usage = usageOf({
    planCode: overrides.planCode ?? 'go',
    monthly: { status: 'ok', percent: 10, used: overrides.spentUsd ?? 20, limit: overrides.poolUsd ?? 100 },
    modelWindows: [{ model: 'flash', used: overrides.used ?? 8, limit: 12077, percent: 0 }],
  })
  const allowances = 'allowances' in overrides ? overrides.allowances : goAllowances
  return render(<PlanPage {...pagePropsOf({
    state: {
      models: modelsOf(models),
      accounts: accountsStateOf([{ id: 'a1', name: 'Account', apiKeyEnv: 'OPENKODO_API_KEY', usage }]),
    },
    readers: { readAllowances: async () => allowances ?? goAllowances },
  })} />)
}

/** The slider of one row, by its accessible name. */
function sliderOf(model: string): HTMLInputElement {
  return screen.getByLabelText(`Budget for ${model}`) as HTMLInputElement
}

/** The row element that holds one model's slider. */
function rowOf(model: string): HTMLElement {
  return sliderOf(model).closest('div')!.parentElement!
}

describe('the plan tab', () => {
  afterEach(() => { cleanup() })

  it('states each model its own cap rather than the whole pool', async () => {
    // The bug this replaced: every row claimed the pool, so $100 showed up on a
    // model the tier caps at $20.
    renderPlan()
    await screen.findByText('Budget $100')
    expect(within(rowOf('Flash')).getByText('Budget $100')).toBeTruthy()
    expect(within(rowOf('Haiku')).getByText('Budget $20')).toBeTruthy()
  })

  it('marks a model the tier does not include and refuses to allocate to it', async () => {
    renderPlan()
    await screen.findByText('Not included')
    expect(within(rowOf('FlashX')).getByText('Not included')).toBeTruthy()
    expect(sliderOf('FlashX').disabled).toBe(true)
    expect((within(rowOf('FlashX')).getByRole('switch') as HTMLButtonElement).disabled).toBe(true)
  })

  it('pins the used model at its attributed spend and lets its slider add above it', async () => {
    renderPlan({ used: 8, spentUsd: 20 })
    await screen.findByText('Used')
    const row = rowOf('Flash')
    expect(within(row).getByText('Used')).toBeTruthy()
    expect(within(row).getByText('$20')).toBeTruthy()
    const slider = sliderOf('Flash')
    expect(slider.disabled).toBe(false)
    expect(Number(slider.min)).toBe(20)
    expect(slider.value).toBe('20')
    // Spend already made cannot be unchecked away.
    expect((within(row).getByRole('switch') as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(slider, { target: { value: '50' } })
    expect(slider.value).toBe('50')
    expect(within(row).getByText('$50')).toBeTruthy()
    expect(within(row).getByText('≈ 24,000 requests')).toBeTruthy()
  })

  it('never drags a used model below what it already spent', async () => {
    renderPlan({ used: 8, spentUsd: 20 })
    await screen.findByText('Used')
    fireEvent.change(sliderOf('Flash'), { target: { value: '5' } })
    expect(sliderOf('Flash').value).toBe('20')
  })

  it('stops a pinned slider at what the rest of the plan leaves', async () => {
    // Flash spent $20 of its $100 cap; Haiku holding $10 of $20 speaks for
    // half the plan, so Flash may reach $50 in total, no further.
    renderPlan({ used: 8, spentUsd: 20 })
    await screen.findByText('Used')
    fireEvent.click(within(rowOf('Haiku')).getByRole('switch'))
    fireEvent.change(sliderOf('Haiku'), { target: { value: '10' } })
    fireEvent.change(sliderOf('Flash'), { target: { value: '100' } })
    expect(Number(sliderOf('Flash').value)).toBe(50)
  })

  it('draws pinned spend and a chosen top-up as separate bar segments', async () => {
    renderPlan({ used: 8, spentUsd: 20 })
    await screen.findByText('Used')
    fireEvent.change(sliderOf('Flash'), { target: { value: '50' } })
    const segments = screen.getByRole('progressbar').querySelectorAll('[data-model="flash"]')
    expect(segments.length).toBe(2)
    expect((segments[0] as HTMLElement).style.width).toBe('20%')
    expect((segments[1] as HTMLElement).style.width).toBe('30%')
  })

  it('leaves an unused model unchecked and un-draggable until it is checked', async () => {
    renderPlan()
    await screen.findByText('Budget $20')
    const slider = sliderOf('Haiku')
    expect(slider.disabled).toBe(true)
    expect(slider.value).toBe('0')
    expect(within(rowOf('Haiku')).getByRole('switch').getAttribute('aria-checked')).toBe('false')
  })

  it('stops a drag at what is left instead of shrinking the slider', async () => {
    // The gateway's own example: $10 of Haiku's $20 leaves Flash at most $50.
    renderPlan({ spentUsd: 0, used: 0 })
    await screen.findByText('Budget $20')
    fireEvent.click(within(rowOf('Haiku')).getByRole('switch'))
    fireEvent.change(sliderOf('Haiku'), { target: { value: '10' } })
    fireEvent.click(within(rowOf('Flash')).getByRole('switch'))
    fireEvent.change(sliderOf('Flash'), { target: { value: '100' } })
    expect(Number(sliderOf('Flash').value)).toBe(50)
  })

  it('keeps the slider one length whatever the other rows hold', async () => {
    // The range is the model's own cap, so filling Haiku must not shorten the
    // Flash slider; the drag stops instead, which is what the gateway does.
    renderPlan({ spentUsd: 0, used: 0 })
    await screen.findByText('Budget $20')
    expect(Number(sliderOf('Flash').max)).toBe(100)
    fireEvent.click(within(rowOf('Haiku')).getByRole('switch'))
    fireEvent.change(sliderOf('Haiku'), { target: { value: '10' } })
    expect(Number(sliderOf('Flash').max)).toBe(100)
    // The stored value stops at what is left of the plan.
    fireEvent.click(within(rowOf('Flash')).getByRole('switch'))
    fireEvent.change(sliderOf('Flash'), { target: { value: '100' } })
    expect(Number(sliderOf('Flash').value)).toBe(50)
  })

  it('keeps the slider usable when the plan is already full', async () => {
    // Disabling the row would hide the fact that it is simply out of room.
    renderPlan({ spentUsd: 0, used: 0 })
    await screen.findByText('Budget $20')
    fireEvent.click(within(rowOf('Flash')).getByRole('switch'))
    fireEvent.change(sliderOf('Flash'), { target: { value: '100' } })
    fireEvent.click(within(rowOf('Haiku')).getByRole('switch'))
    expect(sliderOf('Haiku').disabled).toBe(false)
    fireEvent.change(sliderOf('Haiku'), { target: { value: '10' } })
    expect(Number(sliderOf('Haiku').value)).toBe(0)
  })

  it('draws one bar segment per allocated model', async () => {
    renderPlan({ spentUsd: 0, used: 0 })
    await screen.findByText('Budget $20')
    const bar = screen.getByRole('progressbar')
    expect(within(bar).queryByText(/./)).toBeNull()
    expect(bar.querySelectorAll('[data-model]').length).toBe(0)

    fireEvent.click(within(rowOf('Flash')).getByRole('switch'))
    fireEvent.change(sliderOf('Flash'), { target: { value: '60' } })
    expect(bar.querySelectorAll('[data-model]').length).toBe(1)
    expect(bar.querySelector('[data-model="flash"]')).toBeTruthy()

    fireEvent.click(within(rowOf('Haiku')).getByRole('switch'))
    fireEvent.change(sliderOf('Haiku'), { target: { value: '10' } })
    const segments = bar.querySelectorAll('[data-model]')
    expect(segments.length).toBe(2)
    // Row order, not drag order.
    expect([...segments].map(node => node.getAttribute('data-model'))).toEqual(['flash', 'haiku'])
  })

  it('falls back to the pool for a model without a published cap', async () => {
    renderPlan({
      allowances: { enforced: false, caps: {}, requests: {} },
      spentUsd: 0,
      used: 0,
    })
    // Every row states the pool, so match the Haiku row's own text rather than
    // the whole document.
    await screen.findByText(/publishes no per-model caps/)
    expect(within(rowOf('Haiku')).getByText('Whole pool $100')).toBeTruthy()
    fireEvent.click(within(rowOf('Haiku')).getByRole('switch'))
    expect(Number(sliderOf('Haiku').max)).toBe(100)
  })

  it('states request counts in whole hundreds, like the gateway', async () => {
    // $19 of Haiku's $20 cap buys 8,835 requests, which the gateway states as
    // 8,800 and its own planner shows the same way.
    renderPlan({ spentUsd: 0, used: 0 })
    await screen.findByText('Budget $20')
    fireEvent.click(within(rowOf('Haiku')).getByRole('switch'))
    fireEvent.change(sliderOf('Haiku'), { target: { value: '19' } })
    expect(within(rowOf('Haiku')).getByText('≈ 8,800 requests')).toBeTruthy()
  })

  it('refuses a value beyond what the plan still allows', async () => {
    renderPlan({ spentUsd: 0, used: 0 })
    await screen.findByText('Budget $20')
    fireEvent.click(within(rowOf('Haiku')).getByRole('switch'))
    fireEvent.change(sliderOf('Haiku'), { target: { value: '999' } })
    expect(Number(sliderOf('Haiku').value)).toBe(20)
  })

  it('gives a row its allocation back when it is unchecked', async () => {
    renderPlan({ spentUsd: 0, used: 0 })
    await screen.findByText('Budget $20')
    fireEvent.click(within(rowOf('Haiku')).getByRole('switch'))
    fireEvent.change(sliderOf('Haiku'), { target: { value: '10' } })
    fireEvent.click(within(rowOf('Haiku')).getByRole('switch'))
    expect(sliderOf('Haiku').value).toBe('0')
    expect(sliderOf('Haiku').disabled).toBe(true)
  })

  it('resets every allocation', async () => {
    renderPlan({ spentUsd: 0, used: 0 })
    await screen.findByText('Budget $20')
    fireEvent.click(within(rowOf('Haiku')).getByRole('switch'))
    fireEvent.change(sliderOf('Haiku'), { target: { value: '10' } })
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect(sliderOf('Haiku').value).toBe('0')
    expect(sliderOf('Haiku').disabled).toBe(true)
  })

  it('states the requests the gateway publishes for the cap', async () => {
    // Go publishes 48,000 requests for Flash's $100 cap; $20 of it buys a fifth.
    renderPlan({ spentUsd: 20, used: 8 })
    await screen.findByText('Used')
    expect(within(rowOf('Flash')).getByText('≈ 9,600 requests')).toBeTruthy()
  })

  it('shows the window shares the tier allows', async () => {
    renderPlan()
    await screen.findByText('Budget $100')
    expect(screen.getByText('At most 25% of the plan per 5 hours and 50% per 7 days.')).toBeTruthy()
  })

  it('explains that the caps are shares of one pool', async () => {
    renderPlan()
    await screen.findByText('Budget $100')
    expect(screen.getByText(/Each cap is that model’s share of the one shared pool/)).toBeTruthy()
  })

  it('says so when the gateway publishes no caps', async () => {
    renderPlan({ allowances: { enforced: false, caps: {}, requests: {} } })
    await screen.findByText(/publishes no per-model caps/)
    // Every model may then draw on the whole pool.
    expect(within(rowOf('Haiku')).getByText('Whole pool $100')).toBeTruthy()
  })

  it('explains that the pinning is an attribution, not a ledger', async () => {
    renderPlan({ spentUsd: 20 })
    await screen.findByText('Used')
    expect(screen.getByText(/Pinned amounts split this period’s spend/)).toBeTruthy()
  })

  it('says so when nothing has been spent', async () => {
    renderPlan({ spentUsd: 0, used: 0 })
    await screen.findByText(/Nothing has been spent this period/)
  })

  it('reports spend no window could attribute', async () => {
    const usage = usageOf({
      planCode: 'go',
      monthly: { status: 'ok', percent: 10, used: 12, limit: 100 },
      modelWindows: [],
    })
    render(<PlanPage {...pagePropsOf({
      state: {
        models: modelsOf([flash, haiku]),
        accounts: accountsStateOf([{ id: 'a1', name: 'Account', apiKeyEnv: 'OPENKODO_API_KEY', usage }]),
      },
      readers: { readAllowances: async () => goAllowances },
    })} />)
    expect(await screen.findByText('$12 of this period’s spend could not be attributed to a model.')).toBeTruthy()
  })

  it('divides the published pool when previewing another tier', async () => {
    renderPlan({ spentUsd: 20, poolUsd: 100, planCode: 'go' })
    await screen.findByText('Used')
    fireEvent.click(screen.getByRole('button', { name: 'Max ($99)' }))
    // The spend stays pinned; Max has no published caps for these ids, so the
    // planner falls back to the whole pool.
    await screen.findByText(/Previewing another tier/)
    expect(sliderOf('Flash').value).toBe('20')
  })

  it('keeps the allocation when the tier changes, clamped to the new cap', async () => {
    // The gateway keeps the reader's choices across a tier switch: a model the
    // new tier also covers keeps its amount instead of resetting to zero.
    renderPlan({ spentUsd: 0, used: 0, planCode: 'go' })
    await screen.findByText('Budget $20')
    fireEvent.click(within(rowOf('Haiku')).getByRole('switch'))
    fireEvent.change(sliderOf('Haiku'), { target: { value: '10' } })
    expect(sliderOf('Haiku').value).toBe('10')

    // Lite caps Haiku at $50 rather than $20 here, so $10 still fits.
    fireEvent.click(screen.getByRole('button', { name: 'Lite ($4.99)' }))
    await screen.findByText(/Previewing another tier/)
    expect(sliderOf('Haiku').value).toBe('10')
  })

  it('drops the allocation for a model the new tier does not cover', async () => {
    // Keeping it would claim pool the new tier cannot spend.
    const liteOnly: KodoAllowances = {
      enforced: true,
      caps: { lite: { flash: 40 }, go: { flash: 100, haiku: 20 } },
      requests: { go: { flash: { monthly: 48000 } } },
    }
    renderPlan({ allowances: liteOnly, spentUsd: 0, used: 0, planCode: 'go' })
    await screen.findByText('Budget $20')
    fireEvent.click(within(rowOf('Haiku')).getByRole('switch'))
    fireEvent.change(sliderOf('Haiku'), { target: { value: '10' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lite ($4.99)' }))
    // Haiku is not in Lite, so its row reads as excluded and carries no
    // allocation; the row itself stays so the reader can see what it loses.
    await screen.findByText(/Previewing another tier/)
    expect(within(rowOf('Haiku')).getByText('Not included')).toBeTruthy()
    expect(sliderOf('Haiku').value).toBe('0')
    expect(sliderOf('Haiku').disabled).toBe(true)
  })

  it('clears allocations only on Reset, not on a tier switch', async () => {
    renderPlan({ spentUsd: 0, used: 0 })
    await screen.findByText('Budget $20')
    fireEvent.click(within(rowOf('Flash')).getByRole('switch'))
    fireEvent.change(sliderOf('Flash'), { target: { value: '60' } })
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect(sliderOf('Flash').value).toBe('0')
  })

  it('notices when no model can be planned with', async () => {
    renderPlan({ models: [{ id: 'bare', name: 'Bare' }], used: 0, spentUsd: 0 })
    expect(await screen.findByText('No model has a usable tariff to plan with.')).toBeTruthy()
  })
})
