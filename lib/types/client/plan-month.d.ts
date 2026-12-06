/**
 * Plan a month of spend across models.
 *
 * The gateway's own planner is a pure what-if: every slider starts empty and the
 * reader drags the whole pool into place by hand. This module adds what that
 * cannot do — the models already spending are pinned to what they actually
 * cost, so the sliders only divide what is left.
 *
 * OpenKodo reports no per-model spend for the period, only per-model request
 * counts in the current 5-hour window (`model_windows`) plus the period's total.
 * The pinned amount is therefore that total split by the observed request mix.
 * It is an attribution, not a ledger: a model used earlier in the period but
 * idle for the last five hours is not pinned, and the UI says so.
 */
import { type KodoModelPrice, type KodoPlan } from '../contracts.ts';
/** One model the plan can allocate to. */
export interface PlanModel {
    id: string;
    name?: string;
    price?: KodoModelPrice;
}
/** The period facts a plan is built from; every member may be absent. */
export interface PlanUsage {
    /** Credits the current period has spent, in US dollars. */
    spentUsd?: number;
    /** The period's shared pool, in US dollars; absent for a wallet-only account. */
    poolUsd?: number;
    /** Per-model request counts in the current 5-hour window. */
    modelWindows?: readonly {
        model?: string;
        used: number;
    }[];
}
/** One model's row in the plan. */
export interface PlanRow {
    id: string;
    name: string;
    /** Cost of one standard request; absent without a usable tariff. */
    requestUsd?: number;
    /** Whether the period's spend is attributed here, which locks the row. */
    pinned: boolean;
    /** Attributed period spend in US dollars; zero unless {@link PlanRow.pinned}. */
    pinnedUsd: number;
    /** Requests the pinned spend bought; absent without a tariff. */
    pinnedRequests?: number;
    /** The model was used but the catalog no longer lists it, so it has no tariff. */
    unlisted?: boolean;
}
export interface MonthPlan {
    rows: readonly PlanRow[];
    /** Credits the plan divides, in US dollars. */
    poolUsd: number;
    /** Credits the period has already spent, in US dollars. */
    spentUsd: number;
    /** What the sliders may still divide: the pool minus what is pinned. */
    remainingUsd: number;
    /** Whether the period spent anything at all. */
    hasSpend: boolean;
    /**
     * Whether any spend could not be attributed to a model — no window names one,
     * or the window's counts are all zero. The pinned total then falls short of
     * the period's spend and the reader is told rather than shown a wrong total.
     */
    unattributedUsd: number;
    /** Share of the pool one 5-hour window may spend, as a percentage. */
    fiveHourPct?: number;
    /** Share of the pool one 7-day window may spend, as a percentage. */
    weeklyPct?: number;
}
/**
 * Split a period's spend across models by their share of observed requests.
 *
 * The shares are rounded to cents with the largest-remainder method so the parts
 * add up to exactly the total: rounding each part on its own would leave the
 * plan's own arithmetic a cent or two off, which the reader cannot reconcile.
 * @param windows - per-model request counts in the current 5-hour window.
 * @param spentUsd - credits the period has spent.
 * @returns the attributed spend per model id, plus the amount no window could claim.
 */
export declare function attributePeriodSpend(windows: readonly {
    model?: string;
    used: number;
}[] | undefined, spentUsd: number): {
    attributed: Map<string, number>;
    unattributedUsd: number;
};
/**
 * Build the rows and totals of one month's plan.
 * @param input - the catalog models, the period's usage and the tier to plan for.
 * @returns the plan; rows without a usable tariff are omitted unless they are pinned.
 */
export declare function buildMonthPlan(input: {
    models: readonly PlanModel[];
    usage?: PlanUsage;
    /** Tier whose published pool is used when the account reports none. */
    plan?: KodoPlan;
    /**
     * Window caps the account actually reports, for the tier it is on. A published
     * cap is a default, not a promise: a promotional account can be granted more.
     */
    windowCaps?: {
        fiveHourUsd?: number;
        weeklyUsd?: number;
    };
}): MonthPlan;
/**
 * Requests one allocation buys at the standard request shape.
 * @param row - the model's row.
 * @param usd - credits allocated to it.
 * @returns the whole requests it funds, or undefined without a tariff.
 */
export declare function planRequests(row: Pick<PlanRow, 'requestUsd'>, usd: number): number | undefined;
/**
 * The most one row's slider may take without pushing the plan past the pool.
 * @param allocations - what every adjustable row currently holds, by model id.
 * @param remainingUsd - credits the sliders divide in total.
 * @param id - the row being dragged.
 * @returns that row's ceiling in US dollars.
 */
export declare function maxAllocation(allocations: Readonly<Record<string, number>>, remainingUsd: number, id: string): number;
/** Total requests a set of allocations funds, pinned spend included. */
export declare function totalPlannedRequests(rows: readonly PlanRow[], allocations: Readonly<Record<string, number>>): number;
