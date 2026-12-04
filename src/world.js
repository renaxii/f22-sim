import * as THREE from 'three';
import { WORLD } from './config.js';

function glowTexture(rgb, a) {
  const k = document.createElement('canvas'); k.width = k.height = 128;
  const g = k.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, `rgba(${rgb},${a})`); r.addColorStop(0.55, `rgba(${rgb},${a * 0.45})`); r.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(k);
}

export class World {
  constructor(scene) {
    const horizon = new THREE.Color(0xcfe3f2), zenith = new THREE.Color(0x2a69b2);
    scene.fog = new THREE.Fog(horizon, WORLD.fogNear, WORLD.fogFar);
    scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x6a6a55, 0.85));
    const sun = new THREE.DirectionalLight(0xfff2d6, 0.95); sun.position.set(0.5, 0.55, -0.67); scene.add(sun);

    // sky dome (vertex-colour gradient) follows the camera
    const geo = new THREE.SphereGeometry(20000, 24, 16), p = geo.attributes.position, cols = [];
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 20000, c = y > 0 ? horizon.clone().lerp(zenith, Math.pow(y, 0.55)) : horizon;
      cols.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    this.sky = new THREE.Group(); scene.add(this.sky);
    this.sky.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));
    const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('255,244,214', 1), fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    sunSprite.position.copy(sun.position).normalize().multiplyScalar(18000); sunSprite.scale.set(5000, 5000, 1);
    this.sky.add(sunSprite);

    this.water = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000), new THREE.MeshPhongMaterial({ color: 0x1d5a85, specular: 0xaabbcc, shininess: 90 }));
    this.water.rotation.x = -Math.PI / 2; scene.add(this.water);

    // clouds = clusters of soft sprites that warp around the player
    const tex = glowTexture('255,255,255', 0.9); this.clouds = [];
    for (let i = 0; i < 45; i++) {
      const g = new THREE.Group(), s = 500 + Math.random() * 900;
      for (let j = 0; j < 5; j++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, opacity: 0.8 }));
        sp.position.set((Math.random() - 0.5) * s * 2, (Math.random() - 0.5) * s * 0.3, (Math.random() - 0.5) * s * 2);
        const k = s * (0.8 + Math.random() * 0.8); sp.scale.set(k, k, 1); g.add(sp);
      }
      g.position.set((Math.random() - 0.5) * 14000, 2600 + Math.random() * 1800, (Math.random() - 0.5) * 14000);
      scene.add(g); this.clouds.push(g);
    }
  }
  update(camPos) {
    this.sky.position.copy(camPos);
    this.water.position.set(camPos.x, 0, camPos.z);
    for (const c of this.clouds) {
      const dx = c.position.x - camPos.x, dz = c.position.z - camPos.z;
      if (Math.abs(dx) > 7000) c.position.x -= Math.sign(dx) * 14000;
      if (Math.abs(dz) > 7000) c.position.z -= Math.sign(dz) * 14000;
    }
  }
}