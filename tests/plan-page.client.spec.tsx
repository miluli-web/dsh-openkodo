// @vitest-environment jsdom
/**
 * Plan tab: the models already used are pinned, and only the rest is draggable.
 *
 * The behaviour that matters is the lock: a used model must not be draggable,
 * an unused one must not be draggable until it is checked, and no slider may
 * push the plan past the pool.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { PlanPage } from '../src/client/pages/PlanPage.tsx'
import { accountsStateOf, modelsOf, pagePropsOf, usageOf } from './support/pages.tsx'
import type { KodoModel } from '../src/contracts.ts'

const flash: KodoModel = {
  id: 'flash', name: 'Flash',
  price: { input: 0.15, output: 0.6, cacheRead: 0.003, cacheWrite: 0 },
}
const pro: KodoModel = {
  id: 'pro', name: 'Pro',
  price: { input: 8, output: 40, cacheRead: 0.2, cacheWrite: 10 },
}

function renderPlan(overrides: {
  models?: readonly KodoModel[]
  used?: number
  spentUsd?: number
  poolUsd?: number
  planCode?: string
} = {}) {
  const models = overrides.models ?? [flash, pro]
  const usage = usageOf({
    planCode: overrides.planCode ?? 'go',
    monthly: { status: 'ok', percent: 10, used: overrides.spentUsd ?? 20, limit: overrides.poolUsd ?? 100 },
    modelWindows: [{ model: 'flash', used: overrides.used ?? 8, limit: 12077, percent: 0 }],
  })
  return render(<PlanPage {...pagePropsOf({
    state: {
      models: modelsOf(models),
      accounts: accountsStateOf([{ id: 'a1', name: 'Account', apiKeyEnv: 'OPENKODO_API_KEY', usage }]),
    },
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

  it('pins the used model at its attributed spend and locks its slider', () => {
    renderPlan({ used: 8, spentUsd: 20 })
    const row = rowOf('Flash')
    expect(within(row).getByText('Used')).toBeTruthy()
    expect(within(row).getByText('$20')).toBeTruthy()
    const slider = sliderOf('Flash')
    expect(slider.disabled).toBe(true)
    expect(slider.value).toBe('20')
  })

  it('leaves an unused model unchecked and un-draggable until it is checked', () => {
    renderPlan()
    const slider = sliderOf('Pro')
    expect(slider.disabled).toBe(true)
    expect(slider.value).toBe('0')
    const toggle = within(rowOf('Pro')).getByRole('switch')
    expect(toggle.getAttribute('aria-checked')).toBe('false')
  })

  it('lets a checked model take from what is left, and never past it', () => {
    // $20 of a $100 pool is pinned, so the sliders divide $80.
    renderPlan({ spentUsd: 20, poolUsd: 100 })
    fireEvent.click(within(rowOf('Pro')).getByRole('switch'))
    const slider = sliderOf('Pro')
    expect(slider.disabled).toBe(false)
    expect(Number(slider.max)).toBe(80)

    fireEvent.change(slider, { target: { value: '30' } })
    expect(slider.value).toBe('30')
    expect(within(rowOf('Pro')).getByText('$30')).toBeTruthy()

    // The other row may now take only what this one left.
    fireEvent.click(within(rowOf('Flash')).getByRole('switch'))
    expect(Number(sliderOf('Flash').max)).toBe(50)
  })

  it('refuses a value beyond the remainder', () => {
    renderPlan({ spentUsd: 20, poolUsd: 100 })
    fireEvent.click(within(rowOf('Pro')).getByRole('switch'))
    const slider = sliderOf('Pro')
    fireEvent.change(slider, { target: { value: '999' } })
    expect(Number(slider.value)).toBe(80)
  })

  it('gives a row its allocation back when it is unchecked', () => {
    renderPlan({ spentUsd: 20, poolUsd: 100 })
    fireEvent.click(within(rowOf('Pro')).getByRole('switch'))
    fireEvent.change(sliderOf('Pro'), { target: { value: '40' } })
    fireEvent.click(within(rowOf('Pro')).getByRole('switch'))
    expect(sliderOf('Pro').value).toBe('0')
    expect(sliderOf('Pro').disabled).toBe(true)
  })

  it('resets every allocation', () => {
    renderPlan({ spentUsd: 20, poolUsd: 100 })
    fireEvent.click(within(rowOf('Pro')).getByRole('switch'))
    fireEvent.change(sliderOf('Pro'), { target: { value: '40' } })
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect(sliderOf('Pro').value).toBe('0')
    expect(sliderOf('Pro').disabled).toBe(true)
  })

  it('counts pinned and allocated spend in the request total', () => {
    // Flash: $0.00207 per request, so $20 pinned funds 9661. Pro at $30 of
    // $0.118 per request funds 254. The footer states the sum.
    renderPlan({ spentUsd: 20, poolUsd: 100 })
    fireEvent.click(within(rowOf('Pro')).getByRole('switch'))
    fireEvent.change(sliderOf('Pro'), { target: { value: '30' } })
    expect(screen.getByText('≈ 9,915 per month')).toBeTruthy()
  })

  it('shows the window shares the tier allows', () => {
    renderPlan()
    expect(screen.getByText('At most 25% of the plan per 5 hours and 50% per 7 days.')).toBeTruthy()
  })

  it('explains that the pinning is an attribution, not a ledger', () => {
    renderPlan({ spentUsd: 20 })
    expect(screen.getByText(/Pinned amounts split this period’s spend/)).toBeTruthy()
  })

  it('says so when nothing has been spent', () => {
    renderPlan({ spentUsd: 0, used: 0 })
    expect(screen.getByText(/Nothing has been spent this period/)).toBeTruthy()
    // With nothing pinned the sliders divide the whole pool.
    fireEvent.click(within(rowOf('Pro')).getByRole('switch'))
    expect(Number(sliderOf('Pro').max)).toBe(100)
  })

  it('reports spend no window could attribute', () => {
    const usage = usageOf({
      planCode: 'go',
      monthly: { status: 'ok', percent: 10, used: 12, limit: 100 },
      modelWindows: [],
    })
    render(<PlanPage {...pagePropsOf({
      state: {
        models: modelsOf([flash, pro]),
        accounts: accountsStateOf([{ id: 'a1', name: 'Account', apiKeyEnv: 'OPENKODO_API_KEY', usage }]),
      },
    })} />)
    expect(screen.getByText('$12 of this period’s spend could not be attributed to a model.')).toBeTruthy()
  })

  it('divides the published pool when previewing another tier', () => {
    renderPlan({ spentUsd: 20, poolUsd: 100, planCode: 'go' })
    fireEvent.click(screen.getByRole('button', { name: 'Max ($99)' }))
    // The spend stays pinned; Max divides $1250 - $20.
    expect(sliderOf('Flash').value).toBe('20')
    fireEvent.click(within(rowOf('Pro')).getByRole('switch'))
    expect(Number(sliderOf('Pro').max)).toBe(1230)
    expect(screen.getByText(/Previewing another tier/)).toBeTruthy()
  })

  it('clears allocations when the tier changes, since the remainder did', () => {
    renderPlan({ spentUsd: 20, poolUsd: 100, planCode: 'go' })
    fireEvent.click(within(rowOf('Pro')).getByRole('switch'))
    fireEvent.change(sliderOf('Pro'), { target: { value: '40' } })
    fireEvent.click(screen.getByRole('button', { name: 'Pro ($19.9)' }))
    expect(sliderOf('Pro').value).toBe('0')
  })

  it('notices when no model can be planned with', () => {
    // No tariff and nothing spent, so there is no row at all — not even an
    // unlisted one, because no window names a model.
    renderPlan({ models: [{ id: 'bare', name: 'Bare' }], used: 0, spentUsd: 0 })
    expect(screen.getByText('No model has a usable tariff to plan with.')).toBeTruthy()
  })

  it('keeps a used model the catalog dropped, so the pinned total still adds up', () => {
    renderPlan({ models: [pro], used: 8, spentUsd: 20 })
    const row = rowOf('flash')
    expect(within(row).getByText('No longer listed')).toBeTruthy()
    expect(within(row).getByText('$20')).toBeTruthy()
  })
})
