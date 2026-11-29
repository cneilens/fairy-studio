// Prints curtain examples as ASCII so designs can be reviewed without a browser.
//   npx tsx tools/show-examples.ts <module path> [frame]      e.g. src/examples/christmas-extra.ts 0
const [, , modPath, frameArg] = process.argv;
const map: Record<number, string> = { 254: '.', 255: 'W', 0: 'R', 12: 'O', 20: 'A', 28: 'Y', 45: 'L', 60: 'G', 90: 'C', 120: 'B', 135: 'P', 150: 'M', 168: 'K' };
const mod = await import(new URL(modPath, `file://${process.cwd()}/`).href);
const list = Object.values(mod).find(Array.isArray) as { id: string; name: string; animated: boolean; frames: () => Uint8Array[] }[];
const counts = { still: 0, animated: 0 };
for (const e of list) {
  const frames = e.frames();
  counts[e.animated ? 'animated' : 'still']++;
  const f = frames[Math.min(frames.length - 1, Number(frameArg ?? 0))];
  console.log(`\n${e.id} — ${e.name} (${e.animated ? frames.length + ' frames' : 'still'})`);
  for (let y = 0; y < 20; y++) console.log(Array.from(f.slice(y * 20, y * 20 + 20), (b) => map[b] ?? '?').join(''));
}
console.log('\n', counts);
