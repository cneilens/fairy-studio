import { BASE_CURTAIN_EXAMPLES, CurtainExample, THEMES } from './curtain';
import { MORE_CHRISTMAS, MORE_HALLOWEEN, MORE_NEWYEAR, MORE_THANKSGIVING } from './curtain-more';
import { EXTRA_CHRISTMAS } from './christmas-extra';
import { SHORT_CHRISTMAS } from './christmas-short';
import { EXTRA_NEWYEAR } from './newyear-extra';
import { SHORT_NEWYEAR } from './newyear-short';
import { EXTRA_HALLOWEEN } from './halloween-extra';
import { SHORT_HALLOWEEN } from './halloween-short';
import { EXTRA_THANKSGIVING } from './thanksgiving-extra';
import { SHORT_THANKSGIVING } from './thanksgiving-short';

export { THEMES } from './curtain';
export type { Theme, CurtainExample } from './curtain';
export { STAR_EXAMPLES } from './star';

const order = Object.keys(THEMES);
/** All curtain examples, grouped by theme with stills first. */
export const CURTAIN_EXAMPLES: CurtainExample[] = [
  ...BASE_CURTAIN_EXAMPLES,
  ...MORE_CHRISTMAS,
  ...SHORT_CHRISTMAS,
  ...EXTRA_CHRISTMAS,
  ...MORE_NEWYEAR,
  ...SHORT_NEWYEAR,
  ...EXTRA_NEWYEAR,
  ...MORE_HALLOWEEN,
  ...SHORT_HALLOWEEN,
  ...EXTRA_HALLOWEEN,
  ...MORE_THANKSGIVING,
  ...SHORT_THANKSGIVING,
  ...EXTRA_THANKSGIVING,
].sort(
  (a, b) => order.indexOf(a.theme) - order.indexOf(b.theme) || Number(a.animated) - Number(b.animated),
);
