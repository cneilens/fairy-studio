import { BASE_CURTAIN_EXAMPLES, CurtainExample, THEMES } from './curtain';
import { MORE_CHRISTMAS, MORE_HALLOWEEN, MORE_NEWYEAR, MORE_THANKSGIVING } from './curtain-more';

export { THEMES } from './curtain';
export type { Theme, CurtainExample } from './curtain';
export { STAR_EXAMPLES } from './star';

const order = Object.keys(THEMES);
/** All curtain examples, grouped by theme with stills first. */
export const CURTAIN_EXAMPLES: CurtainExample[] = [...BASE_CURTAIN_EXAMPLES, ...MORE_CHRISTMAS, ...MORE_NEWYEAR, ...MORE_HALLOWEEN, ...MORE_THANKSGIVING].sort(
  (a, b) => order.indexOf(a.theme) - order.indexOf(b.theme) || Number(a.animated) - Number(b.animated),
);
