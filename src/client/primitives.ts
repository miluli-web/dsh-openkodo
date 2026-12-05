/**
 * Host UI primitives, behind one import.
 *
 * DSH 0.2.1 and 0.2.2 export these from the package root. DSH 0.2.3 moved the
 * browser components to the `./client` subpath and left the root as its empty
 * Host entry, so a root import compiles on the first two lines and has no
 * components on the third.
 *
 * The specifier below is the only place that differs. `scripts/retarget.mjs`
 * points it at whichever entry the installed Host actually ships, the same way
 * it retargets the dependency pins; the committed value matches the baseline.
 */
export {
  Tooltip,
  Button,
  Switch,
  Tag,
  IconQuestionOutlineRegular,
  IconChevronDownOutlineRegular,
} from '@deepseek-ai/dsh-client-ui-primitives'
export type { ButtonVariant, TagTone } from '@deepseek-ai/dsh-client-ui-primitives'
