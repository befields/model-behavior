// Breadth-first search over ticks. Used by the build-time solver (full graph, dead-end analysis)
// and in the game for the Lightspeed hint (from the current state, with a cap).
import type { Action, State } from './types.ts';
import { actionsFor, stateKey, step, type Level } from './sim.ts';

export interface SolveResult {
  solved: boolean;
  path: Action[]; // shortest action sequence to clear the room
  states: number; // distinct states explored
  capped: boolean; // stopped at the state or time cap before exploring everything
  graph?: Graph;
}

/** Explored state graph: child[i*A + k] = node id, GOAL, CAUGHT, or UNSEEN for action k of node i. */
export interface Graph {
  A: number;
  actions: Action[][];
  child: Int32Array;
  depth: Int32Array;
  parent: Int32Array;
  via: Int8Array; // action index from parent
  expanded: Uint8Array;
  count: number;
}
export const GOAL = -2, CAUGHT = -3, UNSEEN = -1;

export interface SolveOpts {
  maxStates?: number;
  maxMs?: number;
  full?: boolean; // keep exploring after the first solution and record the graph (solver)
  /** Extra goal states (hint: any state on a known winning line counts as reaching the goal). */
  goalKeys?: Set<string>;
}

export function solve(L: Level, start: State, opts: SolveOpts = {}): SolveResult {
  const maxStates = opts.maxStates ?? 400_000;
  const deadline = opts.maxMs ? Date.now() + opts.maxMs : Infinity;
  const A = 7;
  const full = !!opts.full;
  let cap = full ? 1 << 16 : 0;
  let child = new Int32Array(cap * A).fill(UNSEEN);
  let depth = new Int32Array(cap), parent = new Int32Array(cap), via = new Int8Array(cap), expanded = new Uint8Array(cap);
  const actions: Action[][] = [];
  const grow = () => {
    const n = cap * 2;
    const c2 = new Int32Array(n * A).fill(UNSEEN); c2.set(child); child = c2;
    const d2 = new Int32Array(n); d2.set(depth); depth = d2;
    const p2 = new Int32Array(n); p2.set(parent); parent = p2;
    const v2 = new Int8Array(n); v2.set(via); via = v2;
    const e2 = new Uint8Array(n); e2.set(expanded); expanded = e2;
    cap = n;
  };
  const ids = new Map<string, number>();
  // for the non-full search keep parents in plain arrays
  const par: number[] = [], how: Action[] = [];
  ids.set(stateKey(start), 0);
  par.push(-1); how.push('.');
  if (full) { depth[0] = 0; parent[0] = -1; }
  let layer: { id: number; s: State }[] = [{ id: 0, s: start }];
  let goalFrom = -1, goalAct: Action = '.';
  let count = 1, capped = false, d = 0;
  outer: while (layer.length) {
    const next: { id: number; s: State }[] = [];
    for (const { id, s } of layer) {
      if (count >= maxStates || Date.now() > deadline) { capped = true; break outer; }
      const acts = actionsFor(s);
      if (full) { actions[id] = acts; expanded[id] = 1; }
      for (let k = 0; k < acts.length; k++) {
        const ns = step(L, s, acts[k]);
        let cid: number;
        if (ns.status === 'cleared') {
          cid = GOAL;
          if (goalFrom < 0) { goalFrom = id; goalAct = acts[k]; if (!full) break outer; }
        } else if (ns.status === 'caught') cid = CAUGHT;
        else {
          const key = stateKey(ns);
          if (opts.goalKeys?.has(key) && !full) { goalFrom = id; goalAct = acts[k]; break outer; }
          const known = ids.get(key);
          if (known !== undefined) cid = known;
          else {
            cid = count++;
            ids.set(key, cid);
            par.push(id); how.push(acts[k]);
            if (full) {
              if (cid >= cap) grow();
              depth[cid] = d + 1; parent[cid] = id; via[cid] = k;
            }
            next.push({ id: cid, s: ns });
          }
        }
        if (full) child[id * A + k] = cid;
      }
    }
    layer = next; d++;
  }
  let path: Action[] = [];
  if (goalFrom >= 0) {
    path = [goalAct];
    for (let n = goalFrom; n > 0; n = par[n]) path.push(how[n]);
    path.reverse();
  }
  const res: SolveResult = { solved: goalFrom >= 0, path, states: count, capped: capped || (layer.length > 0 && !full && goalFrom < 0) };
  if (full) res.graph = { A, actions, child, depth, parent, via, expanded, count };
  return res;
}
