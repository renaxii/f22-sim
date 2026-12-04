import * as THREE from 'three';
import { vn, fbm, getSeed } from './noise.js';
import { WORLD } from './config.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** Terrain height in metres at world (x, z). Sea level = 0. */
export function heightAt(x, z) {
  const sd = getSeed(); x += sd; z += sd * 0.7;
  const c = fbm(x * 0.00011, z * 0.00011, 4); // continents
  const mm = clamp((c - 0.5) * 5, 0, 1); // mountain mask
  const r = 1 - Math.abs(2 * fbm(x * 0.00042 + 40, z * 0.00042, 5) - 1); // ridged noise
  return (c - 0.5) * 2800 + Math.pow(r, 2.2) * mm * 2900 + fbm(x * 0.004, z * 0.004, 3) * 70 * mm;
}

const lerp3 = (a, b, t) => { t = clamp(t, 0, 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
function shade(h, slope, x, z) {
  const n = 0.82 + 0.36 * vn(x * 0.03, z * 0.03);
  let c;
  if (h < -2) c = [0.1, 0.28, 0.36]; // sea floor
  else if (h < 9) c = [0.78, 0.72, 0.52]; // beach
  else {
    c = lerp3([0.2, 0.4, 0.14], [0.34, 0.32, 0.2], (h - 150) / 700); // grass -> scrub
    c = lerp3(c, [0.46, 0.43, 0.4], (h - 900) / 700); // rock
    c = lerp3(c, [0.44, 0.4, 0.37], (slope - 0.25) * 5); // steep = rock
    c = lerp3(c, [0.96, 0.97, 1], (h - 2100 - vn(x * 0.01, z * 0.01) * 400) / 250 * (1 - clamp(slope * 1.6, 0, 1))); // snow
  }
  return [c[0] * n, c[1] * n, c[2] * n];
}

/** Streams a square of terrain chunks around the player. */
export class Terrain {
  constructor(scene) {
    this.scene = scene;
    this.chunks = new Map();
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  }
  build(cx, cz) {
    const { chunkSize: CS, chunkRes: N } = WORLD, st = CS / N, x0 = cx * CS, z0 = cz * CS, M = N + 3, n1 = N + 1;
    const hh = new Float32Array(M * M);                    // heights incl. 1-sample border -> seamless normals
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) hh[j * M + i] = heightAt(x0 + (i - 1) * st, z0 + (j - 1) * st);
    const pos = new Float32Array(n1 * n1 * 3), nor = new Float32Array(pos.length), col = new Float32Array(pos.length), idx = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const a = (j + 1) * M + i + 1, h = hh[a], nx = hh[a - 1] - hh[a + 1], nz = hh[a - M] - hh[a + M], ny = 2 * st, l = Math.hypot(nx, ny, nz), k = (j * n1 + i) * 3;
      pos.set([i * st, h, j * st], k); nor.set([nx / l, ny / l, nz / l], k); col.set(shade(h, 1 - ny / l, x0 + i * st, z0 + j * st), k);
      if (i < N && j < N) { const p = j * n1 + i, q = p + n1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, this.mat);
    m.position.set(x0, 0, z0); m.userData = { cx, cz };
    this.scene.add(m); this.chunks.set(cx + ',' + cz, m);
  }
  /** Builds a square of terrain chunks around the player. */
  update(px, pz, budget = 3) {
    const { chunkSize: CS, chunkRadius: RAD } = WORLD;
    const cx = Math.floor(px / CS), cz = Math.floor(pz / CS), need = [];
    for (let dz = -RAD; dz <= RAD; dz++) for (let dx = -RAD; dx <= RAD; dx++) {
      const d = dx * dx + dz * dz;
      if (d <= RAD * RAD + 1 && !this.chunks.has((cx + dx) + ',' + (cz + dz))) need.push([d, cx + dx, cz + dz]);
    }
    need.sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < Math.min(budget, need.length); i++) this.build(need[i][1], need[i][2]);
    for (const [k, m] of this.chunks) if (Math.abs(m.userData.cx - cx) > RAD + 1 || Math.abs(m.userData.cz - cz) > RAD + 1) {
      this.scene.remove(m); m.geometry.dispose(); this.chunks.delete(k);
    }
  }
}