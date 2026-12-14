import { useEffect, useState } from 'preact/hooks';
import { DEFAULT_CURTAIN_LAYOUT, Layout } from '../protocol/layout';
import { DEFAULT_TREE, TreeLayout, treeCount } from '../protocol/tree';
import { PatternSpec } from '../image/patterns';
import { TextMode, Direction, TopperMode } from '../protocol/commands';
import { fromHex, toHex } from '../protocol/frame';

/** Minimal observable value with a Preact hook. */
export class Store<T> {
  private listeners = new Set<() => void>();
  constructor(
    private value: T,
    private key?: string,
  ) {
    if (key) {
      try {
        const raw = localStorage.getItem(key);
        if (raw) this.value = { ...value, ...JSON.parse(raw) };
      } catch {
        /* first run or private mode */
      }
    }
  }
  get() {
    return this.value;
  }
  set(next: T | ((prev: T) => T)) {
    this.value = typeof next === 'function' ? (next as (p: T) => T)(this.value) : next;
    if (this.key) {
      try {
        localStorage.setItem(this.key, JSON.stringify(this.value));
      } catch {
        /* storage full; keep in memory */
      }
    }
    this.listeners.forEach((l) => l());
  }
  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}

export function useStore<T>(s: Store<T>): T {
  const [, force] = useState(0);
  useEffect(() => s.subscribe(() => force((n) => n + 1)), [s]);
  return s.get();
}

export type Role = 'curtain' | 'star';

export interface Profile {
  role: Role;
  layout: Layout;
  /** LED count for strings that are not grids (stars). */
  ledCount: number;
  /** Star topper + strands shape; when set, ledCount follows it. */
  tree?: TreeLayout;
  /** How many built-in effects to offer; the lights don't report this. */
  maxScene: number;
  /** Maximum animation frames to upload to a curtain (vendor app stops at 5; test in Settings to raise). */
  maxUploadFrames?: number;
  sceneNames: Record<number, string>;
  favourites: number[];
  packet: 'auto' | 'small' | 'large';
  brightness: number;
  speed: number;
  /** Bumped when defaults change so older saved profiles can be upgraded once. */
  version?: number;
}

const PROFILE_VERSION = 5;

/** The star light's 8 built-in modes, in the usual order for 8-function light controllers. */
export const STAR_EFFECT_NAMES: Record<number, string> = {
  1: 'Combination',
  2: 'In waves',
  3: 'Sequential',
  4: 'Slo-glo',
  5: 'Chasing / flash',
  6: 'Slow fade',
  7: 'Twinkle / flash',
  8: 'Steady on',
};

/** Best guess from the light's name; both tested models start with PBESL, so the model can't tell them apart. */
export function guessRole(name: string, _model?: string): Role {
  if (/star/i.test(name) || /8D1A/i.test(name) || /^(PBESL14|M9)$/i.test(_model ?? '')) return 'star';
  return 'curtain';
}

export function defaultProfile(name: string, model?: string): Profile {
  const role = guessRole(name, model);
  return {
    role,
    layout: { ...DEFAULT_CURTAIN_LAYOUT },
    ledCount: role === 'star' ? treeCount(DEFAULT_TREE) : 400,
    tree: role === 'star' ? { ...DEFAULT_TREE } : undefined,
    maxScene: role === 'star' ? 8 : 30,
    maxUploadFrames: role === 'curtain' ? 5 : undefined,
    sceneNames: role === 'star' ? { ...STAR_EFFECT_NAMES } : {},
    favourites: [],
    packet: 'auto',
    brightness: 80,
    speed: 50,
    version: PROFILE_VERSION,
  };
}

/** Upgrades profiles saved by older versions of the app once. */
function upgrade(p: Profile): Profile {
  if ((p.version ?? 1) >= PROFILE_VERSION) return p;
  const out: Profile = { ...p, maxScene: p.maxScene ?? 30, sceneNames: p.sceneNames ?? {}, favourites: p.favourites ?? [], version: PROFILE_VERSION };
  // Version 1 defaulted to a 40×20 curtain before the real lights were known.
  if (p.role === 'curtain' && p.layout.width === 40 && p.layout.height === 20) out.layout = { ...p.layout, width: 20, height: 20 };
  if (p.role === 'star') {
    // Earlier versions assumed 9 strands of 40 and up to 30 effects; the real light has ~35 per strand and 8 modes.
    const tree = !p.tree || p.tree.perStrand === 40 ? { ...DEFAULT_TREE, ...(p.tree ?? {}), perStrand: DEFAULT_TREE.perStrand } : p.tree;
    out.tree = tree;
    out.ledCount = treeCount(tree);
    if (!p.maxScene || p.maxScene === 30) out.maxScene = 8;
    out.sceneNames = { ...STAR_EFFECT_NAMES, ...(p.sceneNames ?? {}) };
  }
  return out;
}

export const profiles = new Store<Record<string, Profile>>({}, 'fairy.profiles');

export function profileFor(name: string, model?: string): Profile {
  const saved = profiles.get()[name];
  return saved ? upgrade(saved) : defaultProfile(name, model);
}

export function updateProfile(name: string, patch: Partial<Profile>) {
  profiles.set((all) => ({ ...all, [name]: { ...profileFor(name), ...patch } }));
}

/** Frames are stored row-major (curtain) or in LED order (strings), as hex strings to keep storage small. */
export interface Design {
  id: string;
  name: string;
  kind: 'picture' | 'animation' | 'pattern';
  width: number;
  height: number;
  frames: string[];
  fps: number;
  pattern?: PatternSpec;
  /** For star patterns: the tree shape the frames were drawn for, so they can be fitted to other star lights. */
  tree?: TreeLayout;
  createdAt: number;
}

export const encodeFrame = (f: ArrayLike<number>) => toHex(f);
export const decodeFrame = (s: string) => fromHex(s);

export const library = new Store<{ designs: Design[] }>({ designs: [] }, 'fairy.library');

export function saveDesign(d: Omit<Design, 'id' | 'createdAt'> & { id?: string }): Design {
  const design: Design = { ...d, id: d.id ?? crypto.randomUUID(), createdAt: Date.now() };
  library.set((l) => ({ designs: [design, ...l.designs.filter((x) => x.id !== design.id)] }));
  return design;
}

export function deleteDesign(id: string) {
  library.set((l) => ({ designs: l.designs.filter((x) => x.id !== id) }));
}

/** What a scene asks one light to do. */
export type LightAction =
  | { type: 'off' }
  | { type: 'colour'; hue: number; saturation: number; brightness: number }
  | { type: 'builtin'; scene: number; brightness: number; speed: number }
  | { type: 'design'; designId: string; play: 'upload' | 'live'; speed: number; direction: Direction; brightness: number }
  | { type: 'text'; text: string; mode: TextMode; colours: number[]; speed: number; brightness: number };

export interface Scene {
  id: string;
  name: string;
  curtain?: LightAction;
  star?: LightAction;
  /** Mode for the star on top of the star light. */
  starTopper?: TopperMode;
}

export const scenes = new Store<{ scenes: Scene[] }>({ scenes: [] }, 'fairy.scenes');

export function exportAll(): string {
  return JSON.stringify(
    { app: 'fairy-studio', version: 1, profiles: profiles.get(), library: library.get(), scenes: scenes.get() },
    null,
    1,
  );
}

export function importAll(json: string) {
  const data = JSON.parse(json);
  if (data.app !== 'fairy-studio') throw new Error('This file was not exported from Fairy Studio');
  if (data.profiles) profiles.set((p) => ({ ...p, ...data.profiles }));
  if (data.library?.designs) {
    library.set((l) => {
      const ids = new Set(l.designs.map((d) => d.id));
      return { designs: [...data.library.designs.filter((d: Design) => !ids.has(d.id)), ...l.designs] };
    });
  }
  if (data.scenes?.scenes) {
    scenes.set((s) => {
      const ids = new Set(s.scenes.map((x) => x.id));
      return { scenes: [...data.scenes.scenes.filter((x: Scene) => !ids.has(x.id)), ...s.scenes] };
    });
  }
}
