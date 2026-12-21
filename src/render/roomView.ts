// The live 3D room: built from a Level, redrawn every frame from the simulation state (previous and
// current tick, interpolated). The still reference pose (amount 0) is exactly vault-scene.js.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { std, glow, sharedMaterials, type SharedMaterials } from './materials';
import { makeTextures, canvasTex, type Textures } from './textures';
import { addLights } from './lights';
import { addEnvironment } from './environment';
import { buildHatbot, type Hatbot } from './hatbot';
import { buildEye, buildZombie, buildCron, buildBomb } from './enemies';
import { buildGate, buildVault, buildCommit, makeConfigBlockFactory, makeMiniRackFactory } from './props';
import { buildDaemon, buildMonolith, buildRunaway, buildRootkit, makeLegacyFactory, makeFenceFactory, makeHotPathFactory, makeBridgeFactory, makeRayIcon, particleTexture } from './actors';
import { theme, addBackdrop, type Theme } from './themes';
import { DV, N, col, row, idx, blocksSight, decoyOpen, CAPSULE_TICKS, BLINK_TICKS, type Level } from '../game/sim';
import type { Dir, GameEvent, Mob, State } from '../game/types';

export const tileX = (c: number) => c - 5;
export const tileZ = (r: number) => r - 5;
const FACE_YAW: Record<Dir, number> = { S: 0, E: Math.PI / 2, N: Math.PI, W: -Math.PI / 2 };
const EYE_YAW: Record<Dir, number> = { W: 0, S: Math.PI / 2, E: Math.PI, N: -Math.PI / 2 };
const ARROW_ROT: Record<string, number> = { '^': 0, '<': Math.PI / 2, v: Math.PI, '>': -Math.PI / 2 };
const ease = (t: number) => t * t * (3 - 2 * t);

/** Text shown over things on the board: the evidence the player checks (digests, builders, tags). */
export interface RoomLabels { commits: string[]; tampered: string[]; vaults: string[]; decoys: string[] }
export interface RoomViewOpts { shadows: boolean; shadowMapSize: number; reducedMotion: boolean; classic: boolean; labels?: RoomLabels }

/** A flat text tag that always faces the camera. Text only, no colour code: the words are the evidence. */
/** A label that always faces the camera, sized to its text (world units per canvas pixel x `scale`). */
function textSprite(text: string, scale = 1): THREE.Sprite {
  const lines = text.split('\n');
  const px = 112, lh = 128, pad = 34;
  const font = `800 ${px}px "Red Hat Mono", ui-monospace, monospace`;
  const meas = document.createElement('canvas').getContext('2d')!;
  meas.font = font;
  const tw = Math.max(...lines.map((l) => meas.measureText(l).width));
  const cw = Math.ceil(tw + pad * 2), ch = lh * lines.length + 24;
  const tex = canvasTex(cw, ch, (g) => {
    g.fillStyle = 'rgba(6,10,18,0.9)';
    g.beginPath(); g.roundRect(5, 5, cw - 10, ch - 10, 30); g.fill();
    g.strokeStyle = 'rgba(242,245,249,0.95)'; g.lineWidth = 7; g.stroke();
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font;
    lines.forEach((l, i) => g.fillText(l, cw / 2, 12 + lh * i + lh / 2));
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false }));
  const k = 0.0039 * scale;
  sp.scale.set(cw * k, ch * k, 1);
  sp.renderOrder = 10;
  return sp;
}

interface MobView { root: THREE.Group; model: THREE.Object3D; shell: THREE.Mesh; ring: THREE.Mesh; zs: THREE.Sprite | null; spin?: THREE.Object3D; tip?: THREE.Object3D; baseScale: number; kind: string; dissolve: number }
interface Particle { s: THREE.Sprite; v: THREE.Vector3; life: number; max: number; grow: number; fade: boolean; gravity: number }
interface Ring { m: THREE.Mesh; life: number; max: number; to: number }

export class RoomView {
  readonly scene = new THREE.Scene();
  /** Text labels over cards and labs; hidden while a panel covers the board (they would show through it). */
  private labelSprites: THREE.Sprite[] = [];
  private label(text: string, scale = 1) { const t = textSprite(text, scale); this.labelSprites.push(t); return t; }
  setLabelsVisible(v: boolean) { for (const t of this.labelSprites) t.visible = v; }
  /** Labels draw on top of everything (no depth test). Seen from the camera (high, at +z), a label raised over
   *  a card one or two tiles behind Hatbot lands right on him, so those fade to see-through while he stands
   *  in front of them. Labels beside or in front of him stay solid, and the HUD still reads the card out. */
  private fadeLabelsNearHatbot() {
    const hp = this.hatbot.root.position;
    for (const t of this.labelSprites) {
      const p = t.parent?.position; if (!p) continue;
      const behind = hp.z - p.z;
      const near = Math.abs(p.x - hp.x) < 1.5 && behind > 0.4 && behind < 2.6;
      const m = t.material as THREE.SpriteMaterial, to = near ? 0.25 : 1;
      if (m.opacity !== to) m.opacity = to;
    }
  }
  /** Tests: how many labels there are and how many are showing. */
  get labelCount() { return { all: this.labelSprites.length, shown: this.labelSprites.filter((t) => t.visible).length }; }
  readonly theme: Theme;
  readonly hatbot: Hatbot;
  private L: Level;
  private tex: Textures;
  private m: SharedMaterials;
  private opts: RoomViewOpts;
  private terrain = new THREE.Group();
  private terrainTiles = '';
  private streamAnims: ((t: number, a: number) => void)[] = [];
  private blocks: THREE.Group[] = [];
  private commits: { root: THREE.Group; gem: THREE.Group; light: THREE.PointLight; core: THREE.Mesh; icon: THREE.Sprite | null; taken: boolean }[] = [];
  private vaults: { root: THREE.Group; pivot: THREE.Group; rays: THREE.Mesh; light: THREE.PointLight; plate: THREE.Mesh; open: number; target: number; signed: boolean }[] = [];
  private decoys: { root: THREE.Group; pivot: THREE.Group; rays: THREE.Mesh; light: THREE.PointLight; open: number }[] = [];
  private fakes: THREE.Group[] = [];
  private gate: ReturnType<typeof buildGate>;
  private gateOpen = 0;
  private mobs: MobView[] = [];
  private beams: { mesh: THREE.Mesh; spark: THREE.Mesh; light: THREE.PointLight | null }[] = [];
  private danger: THREE.Mesh[] = [];
  private dangerMat = new THREE.MeshBasicMaterial({ color: '#ff1a1a', transparent: true, opacity: 0.16 });
  private shots: THREE.Mesh[] = [];
  private particles: Particle[] = [];
  private rings: Ring[] = [];
  private pTex = particleTexture();
  private rayBeam: THREE.Mesh;
  private rayLife = 0;
  private hotMat: THREE.MeshStandardMaterial | null = null;
  private backdrop: ((t: number) => void) | null;
  private caughtAt = -1;
  private clearedAt = -1;
  private sightKey = '';
  private time = 0;
  private hbYaw = 0;

  constructor(L: Level, s: State, opts: RoomViewOpts) {
    this.L = L; this.opts = opts;
    const spec = L.spec;
    const th = (this.theme = theme(spec.theme));
    this.tex = makeTextures(20261215, { grid: th.grid, led: th.led, ledAlt: th.ledAlt });
    this.m = sharedMaterials({ neon: th.neon, strip: th.strip });
    const scene = this.scene, tex = this.tex, m = this.m;
    addLights(scene, opts.shadowMapSize, { sky: th.hemiSky, ground: th.hemiGround, rim: th.rim, shadows: opts.shadows });

    // ---------- board ----------
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), std('#ffffff', { map: tex.floorTex, emissive: '#ffffff', emissiveMap: tex.floorEmis, emissiveIntensity: 0.9, roughness: 0.35, metalness: 0.35 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const slab = new THREE.Mesh(new RoundedBoxGeometry(14.6, 1.2, 14.6, 4, 0.25), std('#121924', { metalness: 0.5, roughness: 0.5 }));
    slab.position.y = -0.62; slab.receiveShadow = true; scene.add(slab);
    const wallGeo = new RoundedBoxGeometry(0.96, 0.75, 0.96, 3, 0.1);
    const g = spec.gate, gi = g.at - 5;
    const gateRing: [number, number] = g.side === 'N' ? [gi, -6] : g.side === 'S' ? [gi, 6] : g.side === 'E' ? [6, gi] : [-6, gi];
    for (let i = -6; i <= 6; i++) for (const [x, z] of [[i, -6], [i, 6], [-6, i], [6, i]]) {
      if (x === gateRing[0] && z === gateRing[1]) continue;
      const w = new THREE.Mesh(wallGeo, m.wall); w.position.set(x, 0.375, z); w.castShadow = w.receiveShadow = true; scene.add(w);
    }
    const trim = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => { const t = new THREE.Mesh(geo, mat); t.position.set(x, y, z); scene.add(t); };
    trim(new THREE.BoxGeometry(13, 0.05, 0.06), m.red, 0, 0.78, 6.48);
    trim(new THREE.BoxGeometry(13, 0.05, 0.06), m.red, 0, 0.78, -6.48);
    trim(new THREE.BoxGeometry(0.06, 0.05, 13), m.red, -6.48, 0.78, 0);
    trim(new THREE.BoxGeometry(0.06, 0.05, 13), m.red, 6.48, 0.78, 0);
    trim(new THREE.BoxGeometry(14.4, 0.06, 0.08), m.cyan, 0, 0.02, 7.32);
    this.gate = buildGate(m);
    this.gate.root.position.set(gateRing[0], 0, gateRing[1]);
    this.gate.root.rotation.y = { N: 0, S: Math.PI, E: -Math.PI / 2, W: Math.PI / 2 }[g.side];
    scene.add(this.gate.root);
    scene.add(this.terrain);
    this.buildTerrain(s.tiles);

    // ---------- vaults ----------
    for (const vi of L.vaultCells) {
      const v = buildVault();
      const pivot = new THREE.Group(); pivot.position.set(0, 0.66, -0.4);
      v.root.remove(v.lid); v.lid.position.set(0, 0, 0.4); pivot.add(v.lid); v.root.add(pivot);
      const rays = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.55, 2.4, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd76a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      rays.position.y = 1.7; v.root.add(rays);
      const light = new THREE.PointLight('#ffcc4d', 0, 3, 2); light.position.y = 1; v.root.add(light);
      const plate = v.root.children.find((c) => (c as THREE.Mesh).isMesh && c.position.z > 0.38 && c.position.y > 0.4) as THREE.Mesh;
      v.root.position.set(tileX(col(vi)), 0, tileZ(row(vi)));
      scene.add(v.root);
      const vl = opts.labels?.vaults[this.vaults.length];
      if (vl) { const t = this.label(vl, 0.8); t.position.y = 1.9; v.root.add(t); }
      this.vaults.push({ root: v.root, pivot, rays, light, plate, open: 0, target: 0, signed: false });
    }
    // decoy vaults: the same model as the real one; only the label (builder, digest) tells them apart
    L.decoyCells.forEach((di, k) => {
      const v = buildVault();
      const pivot = new THREE.Group(); pivot.position.set(0, 0.66, -0.4);
      v.root.remove(v.lid); v.lid.position.set(0, 0, 0.4); pivot.add(v.lid); v.root.add(pivot);
      const rays = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.55, 2.4, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd76a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      rays.position.y = 1.7; v.root.add(rays);
      const light = new THREE.PointLight('#ffcc4d', 0, 3, 2); light.position.y = 1; v.root.add(light);
      v.root.position.set(tileX(col(di)), 0, tileZ(row(di)));
      const dl = opts.labels?.decoys[k];
      if (dl) { const t = this.label(dl, 0.8); t.position.y = 1.9; v.root.add(t); }
      scene.add(v.root);
      this.decoys.push({ root: v.root, pivot, rays, light, open: 0 });
    });
    // ---------- blocks ----------
    const block = makeConfigBlockFactory(tex);
    for (const bi of s.blocks) { const b = block(); b.position.set(tileX(col(bi)), 0, tileZ(row(bi))); scene.add(b); this.blocks.push(b); }
    // ---------- commits ----------
    const rayIcon = makeRayIcon();
    L.commitCells.forEach((ci, k) => {
      const c = buildCommit();
      c.root.position.set(tileX(col(ci)), 0, tileZ(row(ci)));
      const core = c.gem.children[1] as THREE.Mesh;
      let icon: THREE.Sprite | null = null;
      if (L.commitRay[k] && !opts.classic) {
        (core.material as THREE.MeshStandardMaterial).color.set('#29c8ff'); (core.material as THREE.MeshStandardMaterial).emissive.set('#29c8ff');
        c.light.color.set('#4ad8ff');
        icon = rayIcon(); c.root.add(icon);
      }
      const lb = opts.labels?.commits[k];
      if (lb) { const t = this.label(lb); t.position.y = icon ? 1.45 : 1.25; c.root.add(t); }
      scene.add(c.root);
      this.commits.push({ root: c.root, gem: c.gem, light: c.light, core, icon, taken: false });
    });
    // tampered commits look exactly like reviewed ones; only the digest differs
    L.tamperedCells.forEach((ti, j) => {
      const c = buildCommit();
      c.root.position.set(tileX(col(ti)), 0, tileZ(row(ti)));
      const lb = opts.labels?.tampered[j];
      if (lb) { const t = this.label(lb); t.position.y = 1.25; c.root.add(t); }
      scene.add(c.root);
      this.fakes.push(c.gem);
    });
    // ---------- enemies ----------
    for (const mob of s.mobs) this.mobs.push(this.buildMob(mob));
    // ---------- Hatbot ----------
    this.hatbot = buildHatbot();
    scene.add(this.hatbot.root);
    this.hbYaw = FACE_YAW[s.facing];
    // ---------- surroundings ----------
    addEnvironment(scene, tex, m, { bg: th.bg, fog: th.fogDensity });
    this.backdrop = addBackdrop(scene, th, tex.rnd);
    this.rayBeam = new THREE.Mesh(new THREE.BoxGeometry(1, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: '#9ff0ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(this.rayBeam);
    this.applyState(s, s, 1);
  }

  // ---------- terrain (rebuilt when a power changes a tile) ----------
  private buildTerrain(tiles: string) {
    this.terrainTiles = tiles;
    for (const c of [...this.terrain.children]) this.terrain.remove(c);
    this.streamAnims = [];
    const tex = this.tex, L = this.L;
    const miniRack = makeMiniRackFactory(tex);
    const legacy = makeLegacyFactory();
    const fence = makeFenceFactory();
    const hot = makeHotPathFactory(); this.hotMat = hot.mat;
    const bridge = makeBridgeFactory();
    const mudMat = std('#ffffff', { map: tex.mudTex, roughness: 0.95, metalness: 0 });
    const mudGeo = new THREE.BoxGeometry(0.98, 0.04, 0.98);
    const relayTex = canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#1d1424'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ff9a3c'; g.lineWidth = 6; g.setLineDash([12, 8]); g.strokeRect(8, 8, w - 16, h - 16); g.setLineDash([]);
      g.fillStyle = '#ffd2a6'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 46px ui-monospace, monospace'; g.fillText('!', w / 2, h / 2 - 14);
      g.font = '700 22px ui-monospace, monospace'; g.fillText('TRICK', w / 2, h / 2 + 30);
    });
    const relayMat = std('#ffffff', { map: relayTex, emissive: '#ffffff', emissiveMap: relayTex, emissiveIntensity: 0.55, roughness: 0.6, metalness: 0.2 });
    const relayGeo = new THREE.BoxGeometry(0.96, 0.05, 0.96);
    const relayTile = () => { const m = new THREE.Mesh(relayGeo, relayMat); m.receiveShadow = true; m.position.y = 0.025; return m; };
    const packetMat = glow('#bff4ff', 3), packetGeo = new THREE.BoxGeometry(0.12, 0.08, 0.12);
    const put = (o: THREE.Object3D, c: number, r: number, y = 0) => { o.position.set(tileX(c), y, tileZ(r)); this.terrain.add(o); };
    const at = (c: number, r: number) => tiles[idx(c, r)];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const ch = at(c, r);
      if (ch === '#') put(miniRack(), c, r);
      else if (ch === 'L') put(legacy(), c, r);
      else if (ch === 'f') put(fence(), c, r);
      else if (ch === 'x') put(hot.make(), c, r, 0.0);
      else if (ch === '=') {
        const along = (c > 0 && '~x='.includes(at(c - 1, r))) || (c < N - 1 && '~x='.includes(at(c + 1, r)));
        put(bridge(along), c, r);
      } else if (ch === 'm') { const mud = new THREE.Mesh(mudGeo, mudMat); mud.receiveShadow = true; put(mud, c, r, 0.02); }
      else if (ch === 't') put(relayTile(), c, r, 0.0);
      else if (ARROW_ROT[ch] !== undefined) {
        const a = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.86), new THREE.MeshStandardMaterial({ color: '#2a2214', emissive: '#ffffff', emissiveMap: tex.arrowTex, emissiveIntensity: 1.6, roughness: 0.5 }));
        a.rotation.set(-Math.PI / 2, 0, ARROW_ROT[ch]); a.receiveShadow = true; put(a, c, r, 0.012);
      }
    }
    // streams: one slab per horizontal run, single vertical cells get their own slab
    const pinned = L.spec.decor?.streamPackets;
    for (let r = 0; r < N; r++) {
      let c = 0;
      while (c < N) {
        if (at(c, r) !== '~') { c++; continue; }
        const start = c; while (c < N && at(c, r) === '~') c++;
        const len = c - start, cx = tileX(start) + (len - 1) / 2, z = tileZ(r);
        const vertical = len === 1 && ((r > 0 && at(start, r - 1) === '~') || (r < N - 1 && at(start, r + 1) === '~'));
        const flow = L.flowAt[idx(start, r)];
        const st = tex.streamTex.clone(); st.needsUpdate = true; st.repeat.set((3 * len) / 11, 1);
        if (vertical) { st.center.set(0.5, 0.5); st.rotation = Math.PI / 2; st.repeat.set(3 / 11, 1); }
        const slab = new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.96), std('#ffffff', { map: st, emissive: '#1aa6ff', emissiveMap: st, emissiveIntensity: 0.55, roughness: 0.12, metalness: 0.1 }));
        slab.position.set(cx, -0.02, z); slab.receiveShadow = true; this.terrain.add(slab);
        const [fx, fz] = DV[flow];
        this.streamAnims.push((t, a) => { if (vertical) st.offset.x = fz * t * 0.12 * a; else st.offset.x = -fx * t * 0.12 * a; });
        const mine = pinned?.filter(([x, pz]) => Math.abs(pz - z) < 0.5 && Math.abs(x - cx) <= len / 2);
        const n = mine ? mine.length : Math.max(1, Math.round((9 * len) / 11));
        for (let i = 0; i < n; i++) {
          const p = new THREE.Mesh(packetGeo, packetMat);
          const px = mine ? mine[i][0] : cx - len / 2 + 0.5 + tex.rnd() * (len - 1);
          const pz = mine ? mine[i][1] : z + (tex.rnd() - 0.5) * 0.6;
          p.position.set(px, 0.08, pz); p.rotation.y = tex.rnd() * 3; this.terrain.add(p);
          const lo = cx - len / 2;
          this.streamAnims.push((t, a) => { p.position.x = a === 0 || fx === 0 ? px : lo + ((((px - lo) + fx * t * 0.9 * a) % len) + len) % len; });
        }
      }
    }
  }

  private buildMob(mob: Mob): MobView {
    const root = new THREE.Group();
    let model: THREE.Object3D, zs: THREE.Sprite | null = null, spin: THREE.Object3D | undefined, tip: THREE.Object3D | undefined, baseScale = 1;
    const purple = this.m.purple;
    switch (mob.kind) {
      case 'zombie': model = buildZombie(purple); baseScale = 1.25; break;
      case 'eye': model = buildEye(purple); break;
      case 'cron': { const c = buildCron(this.tex, true); model = c.root; zs = c.zs; break; }
      case 'bomb': { const b = buildBomb(); model = b.root; tip = b.spark; break; }
      case 'daemon': { const d = buildDaemon(); model = d.root; tip = d.tip; break; }
      case 'monolith': model = buildMonolith().root; break;
      case 'runaway': { const u = buildRunaway(); model = u.root; spin = u.wheel; break; }
      case 'rootkit': model = buildRootkit().root; break;
    }
    model.scale.setScalar(baseScale);
    root.add(model);
    const shell = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.42, 8, 24), new THREE.MeshStandardMaterial({ color: '#9fe8ff', emissive: '#29c8ff', emissiveIntensity: 0.35, transparent: true, opacity: 0.5, roughness: 0.05, metalness: 0.1 }));
    shell.position.y = 0.32; shell.rotation.z = Math.PI / 2; shell.receiveShadow = true; shell.visible = false; root.add(shell);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.012, 8, 40), glow('#d8f7ff', 2)); ring.position.set(0, 0.32, 0.28); ring.visible = false; root.add(ring);
    root.position.set(tileX(mob.c), 0, tileZ(mob.r));
    this.scene.add(root);
    return { root, model, shell, ring, zs, spin, tip, baseScale, kind: mob.kind, dissolve: 0 };
  }

  /** A new tick arrived: react to its events (bursts, dust, beams). */
  onTick(prev: State, cur: State) {
    for (const e of cur.events) this.fx(e, prev, cur);
    if (cur.tiles !== this.terrainTiles) this.buildTerrain(cur.tiles);
  }

  private fx(e: GameEvent, _prev: State, cur: State) {
    const rm = this.opts.reducedMotion;
    const w = (i: number, y = 0.5) => new THREE.Vector3(tileX(col(i)), y, tileZ(row(i)));
    switch (e.e) {
      case 'push': {
        const from = w(e.from, 0.08), to = w(e.to, 0.08);
        const back = from.clone().sub(to).normalize().multiplyScalar(0.45).add(from);
        for (let k = 0; k < (rm ? 2 : 8); k++) this.puff(back, '#b8c4d8', 0.18, 0.5, new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.3 + Math.random() * 0.4, (Math.random() - 0.5) * 0.8));
        break;
      }
      case 'commit': {
        const p = w(e.at, 0.55);
        this.ring(p, e.ray && !this.opts.classic ? '#4ad8ff' : '#ff4a4a', 1.4);
        for (let k = 0; k < (rm ? 4 : 18); k++) this.puff(p, e.ray && !this.opts.classic ? '#9ff0ff' : '#ff8080', 0.12, 0.6, new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 2.5, (Math.random() - 0.5) * 3), true, -3);
        break;
      }
      case 'ray': {
        const a = new THREE.Vector3(tileX(col(e.from)), 0.62, tileZ(row(e.from)));
        const b = new THREE.Vector3(tileX(col(e.to)), 0.62, tileZ(row(e.to)));
        const len = Math.max(0.3, a.distanceTo(b));
        this.rayBeam.position.copy(a).lerp(b, 0.5);
        this.rayBeam.scale.set(len, 1, 1);
        this.rayBeam.rotation.y = e.dir === 'N' || e.dir === 'S' ? Math.PI / 2 : 0;
        this.rayLife = 0.25;
        if (e.hit === 'capture') this.ring(b, '#4ad8ff', 1.0);
        if (e.hit === 'eject') for (let k = 0; k < 12; k++) this.puff(b, '#c9a0ff', 0.14, 0.7, new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 2, (Math.random() - 0.5) * 2));
        break;
      }
      case 'sink': {
        const m = cur.mobs[e.mob];
        const p = new THREE.Vector3(tileX(m.c), 0.1, tileZ(m.r));
        for (let k = 0; k < (rm ? 3 : 14); k++) this.puff(p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6)), '#bff4ff', 0.08, 1.0, new THREE.Vector3(0, 0.5 + Math.random() * 0.6, 0), false, 0);
        break;
      }
      case 'raft': {
        const m = cur.mobs[e.mob];
        const p = new THREE.Vector3(tileX(m.c), 0.05, tileZ(m.r));
        for (let k = 0; k < (rm ? 3 : 12); k++) this.puff(p, '#9fe8ff', 0.1, 0.5, new THREE.Vector3((Math.random() - 0.5) * 2, 0.8 + Math.random(), (Math.random() - 0.5) * 2), false, -4);
        break;
      }
      case 'power-use': if (e.ok) { this.ring(w(e.at, 0.1), '#ffd76a', 1.2); for (let k = 0; k < 14; k++) this.puff(w(e.at, 0.3), e.power === 'hammer' ? '#c8b48a' : '#ffd76a', 0.14, 0.7, new THREE.Vector3((Math.random() - 0.5) * 2.5, Math.random() * 2.5, (Math.random() - 0.5) * 2.5), false, -4); } break;
      case 'caught': this.caughtAt = this.time; break;
      case 'cleared': this.clearedAt = this.time; break;
      case 'release': for (let k = 0; k < (rm ? 6 : 30); k++) this.puff(w(this.L.vaultCells[e.v], 0.8), '#ffe08a', 0.14, 1.0, new THREE.Vector3((Math.random() - 0.5) * 2, 1 + Math.random() * 3, (Math.random() - 0.5) * 2), true, -2); break;
      case 'denied': case 'breakout': case 'respawn': {
        const m = cur.mobs[e.mob];
        this.ring(new THREE.Vector3(tileX(e.e === 'denied' ? m.sc : m.c), 0.1, tileZ(e.e === 'denied' ? m.sr : m.r)), e.e === 'denied' ? '#7dff9a' : '#c9a0ff', 0.9);
        break;
      }
      default: break;
    }
  }

  private puff(at: THREE.Vector3, color: string, size: number, life: number, v: THREE.Vector3, additive = false, gravity = 0) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.pTex, color, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    s.position.copy(at); s.scale.setScalar(size);
    this.scene.add(s);
    this.particles.push({ s, v, life, max: life, grow: 1.6, fade: true, gravity });
  }
  private ring(at: THREE.Vector3, color: string, to: number) {
    if (this.opts.reducedMotion) return;
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 8, 40), new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.copy(at); m.rotation.x = Math.PI / 2;
    this.scene.add(m);
    this.rings.push({ m, life: 0.5, max: 0.5, to });
  }

  /** Per-frame update. alpha = progress (0..1) from prev to cur; amount 0 = still reference pose. */
  update(prev: State, cur: State, alpha: number, t: number, dt: number, amount: number) {
    this.time = t;
    this.applyState(prev, cur, alpha, amount, dt);
    this.fadeLabelsNearHatbot();
    for (const f of this.streamAnims) f(t, amount);
    this.backdrop?.(t * amount);
    if (this.hotMat) this.hotMat.emissiveIntensity = 1.4 + Math.sin(t * 5) * 0.4 * amount;
    this.gate.barMat.emissiveIntensity = 2.2 + Math.sin(t * 3) * 0.5 * amount;
    // particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.scene.remove(p.s); p.s.material.dispose(); this.particles.splice(i, 1); continue; }
      p.v.y += p.gravity * dt;
      p.s.position.addScaledVector(p.v, dt);
      const k = p.life / p.max;
      (p.s.material as THREE.SpriteMaterial).opacity = k;
      p.s.scale.setScalar(p.s.scale.x * (1 + (p.grow - 1) * dt));
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) { this.scene.remove(r.m); r.m.geometry.dispose(); (r.m.material as THREE.Material).dispose(); this.rings.splice(i, 1); continue; }
      const k = 1 - r.life / r.max;
      r.m.scale.setScalar(1 + k * r.to * 3);
      (r.m.material as THREE.MeshBasicMaterial).opacity = 1 - k;
    }
    if (this.rayLife > 0) { this.rayLife -= dt; (this.rayBeam.material as THREE.MeshBasicMaterial).opacity = Math.max(0, this.rayLife / 0.25); }
  }

  private applyState(prev: State, s: State, alpha: number, amount = 0, dt = 0) {
    const a = ease(Math.min(1, Math.max(0, alpha)));
    const lerpCell = (pc: number, pr: number, c: number, r: number, out: THREE.Vector3) => {
      const far = Math.abs(pc - c) + Math.abs(pr - r) > 1;
      out.set(tileX(far ? c : pc + (c - pc) * a), 0, tileZ(far ? r : pr + (r - pr) * a));
      return out;
    };
    // Hatbot
    const hb = this.hatbot;
    lerpCell(prev.hc, prev.hr, s.hc, s.hr, hb.root.position);
    const moving = prev.hc !== s.hc || prev.hr !== s.hr;
    const onStream = s.tiles[idx(s.hc, s.hr)] === '~';
    const onMud = s.tiles[idx(s.hc, s.hr)] === 'm';
    hb.root.position.y = onStream ? 0.12 : onMud ? -0.03 : 0;
    const targetYaw = FACE_YAW[s.facing];
    let dy = targetYaw - this.hbYaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
    this.hbYaw = amount === 0 && dt === 0 ? targetYaw : this.hbYaw + dy * Math.min(1, dt * 18);
    hb.root.rotation.y = this.hbYaw;
    hb.animate(this.time, amount);
    if (moving && amount > 0 && !this.opts.reducedMotion) {
      const k = Math.sin(a * Math.PI);
      hb.model.scale.set(1.18 * (1 + 0.06 * k), 1.18 * (1 - 0.1 * k), 1.18 * (1 + 0.06 * k));
      hb.model.position.y = 0.12 + k * 0.12;
    } else { hb.model.scale.setScalar(1.18); }
    // caught: the hat pops off and spins
    if (s.status === 'caught' && this.caughtAt >= 0) {
      const k = Math.min(1, (this.time - this.caughtAt) / 0.7);
      hb.hat.position.y = 1.35 + Math.sin(k * Math.PI) * 1.4;
      hb.hat.rotation.y = k * 12; hb.hat.rotation.z = -0.12 + k * 1.2;
      hb.model.rotation.z = Math.sin(this.time * 40) * 0.1 * (1 - k);
    } else if (this.caughtAt >= 0 && s.status === 'play') { this.caughtAt = -1; hb.hat.rotation.set(-0.08, 0, -0.12); hb.model.rotation.z = 0; }
    if (s.status === 'cleared' && this.clearedAt >= 0) {
      const k = Math.min(1, (this.time - this.clearedAt) / 0.8);
      const [dx, dz] = DV[this.L.gateDir];
      hb.root.position.x += dx * k * 1.4; hb.root.position.z += dz * k * 1.4;
      hb.root.scale.setScalar(1 - k * 0.6);
    } else hb.root.scale.setScalar(1);
    // blocks
    s.blocks.forEach((bi, k) => { const pb = prev.blocks[k] ?? bi; lerpCell(col(pb), row(pb), col(bi), row(bi), this.blocks[k].position); });
    // commits
    const armed = !!this.L.power && !s.powerGiven && s.taken === this.L.power.after - 1;
    this.commits.forEach((c, k) => {
      const here = !!(s.commits & (1 << k));
      c.root.visible = here;
      if (!here) return;
      const ci = this.L.commitCells[k];
      const phase = col(ci) * 0.7 + row(ci) * 0.3;
      c.gem.position.y = 0.55 + Math.sin(this.time * 2 + phase) * 0.05 * amount;
      c.gem.rotation.y = 0.35 + Math.sin(this.time * 0.9 + phase) * 0.5 * amount;
      const shimmer = armed ? 0.5 + 0.5 * Math.sin(this.time * 10 + phase) : 0;
      (c.core.material as THREE.MeshStandardMaterial).emissiveIntensity = 2.6 + shimmer * 2.5;
      c.gem.scale.setScalar(1 + shimmer * 0.15);
      if (c.icon) c.icon.position.y = 0.98 + Math.sin(this.time * 3 + phase) * 0.04 * amount;
    });
    // vaults and gate
    this.vaults.forEach((v, k) => {
      const open = !!(s.vaults & (1 << k)), signed = !!(s.signed & (1 << k));
      v.target = open ? 1 : 0;
      v.open += (v.target - v.open) * Math.min(1, dt * 4 || (amount === 0 ? 1 : 0));
      if (amount === 0 && dt === 0) v.open = v.target;
      v.pivot.rotation.x = -v.open * 1.9;
      const rays = open && !signed ? v.open : signed ? 0.2 * v.open : 0;
      (v.rays.material as THREE.MeshBasicMaterial).opacity = rays * (0.35 + 0.1 * Math.sin(this.time * 4));
      v.rays.rotation.y = this.time * 0.5;
      v.light.intensity = rays * 5;
      if (v.plate) (v.plate.material as THREE.MeshStandardMaterial).emissive.set(signed ? '#5cff8a' : '#ffcc4d');
    });
    this.fakes.forEach((g, j) => { const ci = this.L.tamperedCells[j]; const phase = col(ci) * 0.7 + row(ci) * 0.3; g.position.y = 0.55 + Math.sin(this.time * 2 + phase) * 0.05 * amount; g.rotation.y = 0.35 + Math.sin(this.time * 0.9 + phase) * 0.5 * amount; });
    this.decoys.forEach((v, k) => {
      const t = decoyOpen(this.L, s, k) && !s.released ? 1 : 0;
      v.open += (t - v.open) * Math.min(1, dt * 4 || (amount === 0 ? 1 : 0));
      if (amount === 0 && dt === 0) v.open = t;
      v.pivot.rotation.x = -v.open * 1.9;
      (v.rays.material as THREE.MeshBasicMaterial).opacity = v.open * (0.35 + 0.1 * Math.sin(this.time * 4));
      v.rays.rotation.y = this.time * 0.5;
      v.light.intensity = v.open * 5;
    });
    const gt = s.released ? 1 : 0;
    this.gateOpen += (gt - this.gateOpen) * Math.min(1, dt * 3);
    if (dt === 0) this.gateOpen = gt;
    this.gate.bars.forEach((b, i) => { b.position.y = 0.25 + i * 0.3 - this.gateOpen * (0.25 + i * 0.3 + 0.1); b.visible = b.position.y > -0.05; });
    this.gate.light.color.set(s.released ? '#4ad8ff' : '#ff3030');
    // enemies
    s.mobs.forEach((mob, k) => this.applyMob(this.mobs[k], prev.mobs[k] ?? mob, mob, a, amount, dt));
    // sightlines and danger tiles (recomputed when anything changes)
    const key = `${s.tick}|${s.status}`;
    if (key !== this.sightKey) { this.sightKey = key; this.drawSight(s); }
    (this.dangerMat as THREE.MeshBasicMaterial).opacity = 0.16 + Math.sin(this.time * 4) * 0.05 * amount;
    // shots
    while (this.shots.length < s.shots.length) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), glow('#ffb02e', 4)); this.scene.add(m); this.shots.push(m);
    }
    this.shots.forEach((m, i) => {
      const sh = s.shots[i];
      m.visible = !!sh;
      if (!sh) return;
      const [dx, dz] = DV[sh.d];
      const fresh = !prev.shots.some((p) => p.c === sh.c - dx && p.r === sh.r - dz && p.d === sh.d);
      const k = fresh ? 1 : a;
      m.position.set(tileX(sh.c - dx * (1 - k)), 0.5, tileZ(sh.r - dz * (1 - k)));
      m.rotation.set(this.time * 6, this.time * 7, 0);
    });
  }

  private applyMob(v: MobView, p: Mob, m: Mob, a: number, amount: number, dt: number) {
    const far = Math.abs(p.c - m.c) + Math.abs(p.r - m.r) > 1;
    const x = tileX(far ? m.c : p.c + (m.c - p.c) * a), z = tileZ(far ? m.r : p.r + (m.r - p.r) * a);
    v.root.position.set(x, 0, z);
    const capsule = m.state === 'capsule' || m.state === 'raft';
    v.shell.visible = capsule; v.ring.visible = capsule;
    if (m.state === 'gone' || m.state === 'respawn') {
      v.dissolve = Math.min(1, v.dissolve + dt * 3);
      if (dt === 0) v.dissolve = 1;
      v.root.visible = v.dissolve < 1;
      v.root.scale.setScalar(1 - v.dissolve);
      v.root.position.y = (m.state === 'respawn' && p.state === 'raft') ? -v.dissolve * 0.5 : v.dissolve * 0.6;
      return;
    }
    v.dissolve = 0; v.root.visible = true; v.root.scale.setScalar(1);
    if (capsule) {
      v.model.scale.setScalar(0.55); v.model.position.y = 0.06; v.model.rotation.set(0, 0, 0.4);
      const blink = m.state === 'capsule' && m.t <= BLINK_TICKS;
      const wob = blink && amount > 0 ? Math.sin(this.time * 30) * 0.06 : 0;
      v.shell.rotation.set(0, 0, Math.PI / 2 + wob);
      (v.shell.material as THREE.MeshStandardMaterial).opacity = blink ? (Math.sin(this.time * 18) > 0 ? 0.7 : 0.25) : 0.5;
      if (m.state === 'raft') { v.root.position.y = Math.sin(this.time * 2.2) * 0.025 * amount - (m.t < 6 ? (6 - m.t) * 0.04 : 0); v.root.rotation.z = Math.sin(this.time * 1.7) * 0.04 * amount; }
      else { v.root.position.y = 0; v.root.rotation.z = 0; }
      v.root.rotation.y = 0;
      void CAPSULE_TICKS;
      return;
    }
    v.model.scale.setScalar(v.baseScale); v.model.position.y = 0; v.model.rotation.set(0, 0, 0);
    v.root.rotation.z = 0;
    // facing
    if (m.kind === 'eye') v.root.rotation.y = EYE_YAW[m.facing];
    else if (m.kind === 'zombie') v.root.rotation.y = 0; // always faces the camera
    else if (!(m.kind === 'cron' && m.state === 'asleep')) {
      const target = FACE_YAW[m.facing];
      let d = target - v.root.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      v.root.rotation.y = dt === 0 ? target : v.root.rotation.y + d * Math.min(1, dt * 12);
    }
    if (v.zs) v.zs.visible = m.state === 'asleep';
    if (v.zs && v.zs.visible) v.zs.position.y = 1.0 + Math.sin(this.time * 1.5) * 0.06 * amount;
    if (m.kind === 'cron' && m.state !== 'asleep') v.model.position.y = Math.abs(Math.sin(this.time * 6)) * 0.08 * amount;
    if (v.spin) v.spin.rotation.x = (p.c !== m.c || p.r !== m.r) ? this.time * 12 : v.spin.rotation.x;
    if (v.tip && m.kind === 'bomb') v.tip.scale.setScalar(1 + Math.sin(this.time * 23) * 0.25 * amount * (m.awake ? 2 : 1));
    if (m.kind === 'rootkit') v.model.position.y = m.awake ? Math.abs(Math.sin(this.time * 10)) * 0.04 * amount : -0.05;
    if (m.kind === 'monolith' && m.charging) v.model.rotation.x = 0.08;
  }

  private drawSight(s: State) {
    let beamN = 0, dangerN = 0;
    const live = s.status === 'play';
    if (live) for (const m of s.mobs) {
      if (m.state !== 'active' || (m.kind !== 'eye' && m.kind !== 'daemon')) continue;
      const dirs: Dir[] = m.kind === 'eye' ? this.L.eyeDirs[m.id] ?? ['N', 'E', 'S', 'W'] : [m.facing];
      dirs.forEach((d, di) => {
        const [dx, dy] = DV[d];
        let c = m.c + dx, r = m.r + dy;
        const h = idx(s.hc, s.hr);
        const cells: number[] = [];
        while (c >= 0 && r >= 0 && c < N && r < N && (idx(c, r) === h || !blocksSight(this.L, s, c, r))) { cells.push(idx(c, r)); c += dx; r += dy; }
        const ex = tileX(m.c), ez = tileZ(m.r), bx = tileX(c), bz = tileZ(r);
        const len = Math.abs(ex - bx) + Math.abs(ez - bz) - 0.95;
        if (!this.beams[beamN]) {
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 0.04, 0.1), new THREE.MeshStandardMaterial({ color: '#ff2020', emissive: '#ff2020', emissiveIntensity: 3, transparent: true, opacity: 0.75 }));
          const spark = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), glow('#ffd0d0', 4));
          this.scene.add(mesh, spark);
          this.beams[beamN] = { mesh, spark, light: null };
        }
        const b = this.beams[beamN++];
        const daemon = m.kind === 'daemon';
        (b.mesh.material as THREE.MeshStandardMaterial).color.set(daemon ? '#ffe14a' : '#ff2020');
        (b.mesh.material as THREE.MeshStandardMaterial).emissive.set(daemon ? '#ffe14a' : '#ff2020');
        b.mesh.visible = len > 0; b.spark.visible = len > 0;
        if (len > 0) {
          b.mesh.scale.set(len, 1, 1);
          b.mesh.rotation.y = dx !== 0 ? 0 : Math.PI / 2;
          b.mesh.position.set((ex + bx) / 2, daemon ? 0.78 : 0.62, (ez + bz) / 2);
          b.spark.position.set(bx - dx * 0.47, daemon ? 0.78 : 0.62, bz - dy * 0.47);
        }
        if (di === 0) {
          if (!b.light) { b.light = new THREE.PointLight('#ff2a2a', 4, 3.5, 2); this.scene.add(b.light); }
          b.light.visible = true;
          b.light.color.set(daemon ? '#ffd23a' : '#ff2a2a');
          b.light.position.set(ex + dx * 0.8, 0.8, ez + dy * 0.8);
        } else if (b.light) b.light.visible = false;
        for (const ci of cells) {
          if (!this.danger[dangerN]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.94), this.dangerMat); p.rotation.x = -Math.PI / 2; this.scene.add(p); this.danger[dangerN] = p; }
          const p = this.danger[dangerN++];
          p.visible = true; p.position.set(tileX(col(ci)), 0.014, tileZ(row(ci)));
        }
      });
    }
    for (let i = beamN; i < this.beams.length; i++) { const b = this.beams[i]; b.mesh.visible = false; b.spark.visible = false; if (b.light) b.light.visible = false; }
    for (let i = dangerN; i < this.danger.length; i++) this.danger[i].visible = false;
  }

  /** World position of a cell (for tech-tip pointers). */
  cellWorld(i: number, y = 0.6) { return new THREE.Vector3(tileX(col(i)), y, tileZ(row(i))); }
  hatbotWorld() { return this.hatbot.root.position.clone().setY(1.2); }

  dispose() {
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh || (o as THREE.Sprite).isSprite) {
        mesh.geometry?.dispose();
        for (const mat of ([] as THREE.Material[]).concat(mesh.material)) {
          for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
          mat.dispose();
        }
      }
    });
  }
}
