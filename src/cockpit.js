import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** cockpit in its own scene/camera so it's drawn on top of the world and doesn't clip into terrain */
export class Cockpit {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.05, 10);
    this.group = new THREE.Group(); this.scene.add(this.group);
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.75));
    const l = new THREE.DirectionalLight(0xffffff, 0.6); l.position.set(0.3, 1, 0.6); this.scene.add(l);

    const dark = new THREE.MeshLambertMaterial({ color: 0x1a1c20 }), mid = new THREE.MeshLambertMaterial({ color: 0x2a2d33 });
    const g = this.group;
    const bar = (a, b, r) => {
      const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), dark);
      m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); g.add(m);
    };
    const box = (w, h, d, x, y, z, m = dark, rx = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.x = rx; g.add(b); };

    // canopy frame
    for (const s of [-1, 1]) {
      bar(V(s * 0.62, -0.25, 0.8), V(s * 0.5, -0.25, -1.2), 0.035);     // sill
      bar(V(s * 0.5, -0.25, -1.2), V(s * 0.2, 0.58, -1.0), 0.035);      // windscreen bow
      bar(V(s * 0.22, 0.6, -1.0), V(s * 0.62, 0.32, 0.7), 0.03);        // top rail
    }
    bar(V(-0.2, 0.58, -1), V(0.2, 0.58, -1), 0.035); bar(V(-0.62, 0.32, 0.7), V(0.62, 0.32, 0.7), 0.03);
    box(1.3, 0.05, 0.6, 0, -0.235, -1.0, dark, 0.08);                    // glare shield
    box(1.3, 0.3, 0.9, 0, -0.55, -0.8);                                  // instrument coaming
    box(0.35, 0.5, 1.3, -0.6, -0.5, -0.2, mid); box(0.35, 0.5, 1.3, 0.6, -0.5, -0.2, mid); // side consoles

    // two MFD screens drawn from canvases
    this.mfd = [0, 1].map(i => {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      const tex = new THREE.CanvasTexture(c);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.27), new THREE.MeshBasicMaterial({ map: tex }));
      p.position.set(i ? 0.2 : -0.2, -0.36, -0.78); p.rotation.x = -0.55; g.add(p);
      const bezel = new THREE.Mesh(new THREE.PlaneGeometry(0.295, 0.295), new THREE.MeshBasicMaterial({ color: 0x05060a }));
      bezel.position.set(p.position.x, p.position.y - 0.002, p.position.z - 0.003); bezel.rotation.x = -0.55; g.add(bezel);
      return { ctx: c.getContext('2d'), tex };
    });

    // stick and throttle (animated)
    this.stick = new THREE.Group(); this.stick.position.set(0, -0.55, -0.5); g.add(this.stick);
    const s1 = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.34, 8), mid); s1.position.y = 0.17; this.stick.add(s1);
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.1, 0.06), dark); s2.position.y = 0.37; this.stick.add(s2);
    this.throttle = new THREE.Group(); this.throttle.position.set(-0.42, -0.52, -0.42); g.add(this.throttle);
    const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 8), mid); t1.position.y = 0.13; this.throttle.add(t1);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.05), dark); t2.position.y = 0.28; this.throttle.add(t2);
  }
  resize(aspect) { this.camera.aspect = aspect; this.camera.updateProjectionMatrix(); }

  update(f, inp) {
    this.stick.rotation.set(inp.pitch * 0.3, 0, -inp.roll * 0.3);
    this.throttle.rotation.x = -(f.thr - 0.3) * 0.9;
    this.group.position.y = -0.012 * (f.g - 1);               // pilot sags under g
    this.drawLeft(f); this.drawRight(f);
    this.mfd.forEach(m => { m.tex.needsUpdate = true; });
  }
  drawLeft(f) {   // attitude indicator
    const c = this.mfd[0].ctx;
    c.fillStyle = '#000'; c.fillRect(0, 0, 256, 256);
    c.save(); c.translate(128, 105); c.beginPath(); c.arc(0, 0, 90, 0, 7); c.clip(); c.rotate(-f.roll);
    const off = f.pitch * 57.2958 * 2.5;
    c.fillStyle = '#3b7bbf'; c.fillRect(-300, off - 600, 600, 600); c.fillStyle = '#6b4a2a'; c.fillRect(-300, off, 600, 600);
    c.fillStyle = '#fff'; c.fillRect(-300, off - 1, 600, 2); c.restore();
    c.strokeStyle = '#ffd23a'; c.lineWidth = 3; c.beginPath();
    c.moveTo(60, 105); c.lineTo(104, 105); c.lineTo(128, 118); c.lineTo(152, 105); c.lineTo(196, 105); c.stroke();
    c.fillStyle = '#9f9'; c.font = '18px monospace'; c.textAlign = 'left';
    c.fillText('G ' + f.g.toFixed(1), 20, 225); c.fillText('AOA ' + (f.aoa * 57.3).toFixed(0), 110, 225); c.fillText('ATT', 20, 24);
  }
  drawRight(f) {  // engine / nav data
    const c = this.mfd[1].ctx;
    c.fillStyle = '#000'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#9f9'; c.strokeStyle = '#9f9'; c.font = '20px monospace'; c.textAlign = 'left';
    c.fillText('ENG', 14, 26); c.strokeRect(14, 40, 228, 22);
    c.fillStyle = f.thr > 0.8 ? '#ff9a2a' : '#7cff8a'; c.fillRect(16, 42, 224 * f.thr, 18); c.fillStyle = '#9f9';
    [['MACH', f.M.toFixed(2)], ['HDG', String(Math.round(f.hdg) % 360).padStart(3, '0')], ['ALT', Math.round(f.p.y) + ' m'],
     ['SPD', Math.round(f.v.length()) + ' m/s'], ['FUEL', Math.round(f.fuel) + ' kg'], ['THRUST', Math.round(f.thrust / 1000) + ' kN']]
      .forEach((r, i) => { c.textAlign = 'left'; c.fillText(r[0], 14, 95 + i * 30); c.textAlign = 'right'; c.fillText(r[1], 242, 95 + i * 30); });
  }
}