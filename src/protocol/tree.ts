/**
 * Shape of a "star topper + cascading strands" light, e.g. 24 topper LEDs and 9 strands of 40.
 * The wiring order isn't reported by the controller, so it is configurable and checked with a test pattern.
 */
export interface TreeLayout {
  topper: number;
  strands: number;
  perStrand: number;
  /** Whether the topper LEDs come before or after the strands on the wire. */
  topperFirst: boolean;
  /** `down`: each strand starts at the top. `zigzag`: alternate strands run back up. */
  strandOrder: 'down' | 'up' | 'zigzag';
}

export const DEFAULT_TREE: TreeLayout = { topper: 24, strands: 9, perStrand: 40, topperFirst: true, strandOrder: 'down' };

export const treeCount = (t: TreeLayout) => t.topper + t.strands * t.perStrand;

/** Where each LED sits: on the topper (index around the star) or on a strand (0 = top of the strand). */
export type TreePos = { part: 'topper'; i: number } | { part: 'strand'; strand: number; depth: number };

export function treePositions(t: TreeLayout): TreePos[] {
  const out: TreePos[] = [];
  const topper = () => {
    for (let i = 0; i < t.topper; i++) out.push({ part: 'topper', i });
  };
  if (t.topperFirst) topper();
  for (let s = 0; s < t.strands; s++) {
    for (let k = 0; k < t.perStrand; k++) {
      const down = t.strandOrder === 'down' || (t.strandOrder === 'zigzag' && s % 2 === 0);
      out.push({ part: 'strand', strand: s, depth: down ? k : t.perStrand - 1 - k });
    }
  }
  if (!t.topperFirst) topper();
  return out;
}

/** Wire index for a strand LED, the inverse of treePositions. */
export function strandIndex(t: TreeLayout, strand: number, depth: number): number {
  const down = t.strandOrder === 'down' || (t.strandOrder === 'zigzag' && strand % 2 === 0);
  const k = down ? depth : t.perStrand - 1 - depth;
  return (t.topperFirst ? t.topper : 0) + strand * t.perStrand + k;
}

export const topperIndex = (t: TreeLayout, i: number) => (t.topperFirst ? 0 : t.strands * t.perStrand) + i;
