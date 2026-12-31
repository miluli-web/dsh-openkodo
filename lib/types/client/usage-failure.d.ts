/** Classification of one refused usage read, shared by every quota surface. */
import { type KodoAccountSwitch, type KodoLastFailure, type KodoRequestTiming } from '../contracts.ts';
export interface UsageFailure {
    /** The Host's own diagnostic; only ever a secondary line, never the headline. */
    message?: string;
    retainPrevious: boolean;
    source?: string;
    lastSwitch?: KodoAccountSwitch;
    lastFailure?: KodoLastFailure;
    requestTiming?: KodoRequestTiming;
    /** Upstream HTTP status of the refused read, when the Host reported one. */
    status?: number;
    /** The active account has no usable credential at all. */
    missingCredential?: boolean;
}
/**
 * Classify one refused read. A domain failure keeps the Host's bounded,
 * redacted message as a secondary diagnostic; anything else still shows a
 * reason instead of an empty notice.
 * @param error - whatever the reader rejected with.
 * @returns the classified failure.
 */
export declare function classifyUsageFailure(error: unknown): UsageFailure;
