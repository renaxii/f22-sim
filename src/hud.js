const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const G = '#7cff8a', FONT = 'ui-monospace,Menlo,monospace';

// 2D canvas head-up display drawn over the 3D view.
export class Hud {
  constructor(canvas) { this.canvas = canvas; this.h = canvas.getContext('2d'); this.show = true; this.warn = ''; this.resize(); }
  resize() { this.canvas.width = innerWidth; this.canvas.height = innerHeight; }

  draw(f, cam) {
    const h = this.h, W = this.canvas.width, Hh = this.canvas.height, cx = W / 2, cy = Hh / 2, fs = clamp(Hh / 46, 12, 19), ppd = Hh / 72;
    h.clearRect(0, 0, W, Hh);
    // g-force vignette (grey-out / red-out)
    if (f.g > 6 || f.g < -2) {
      const a = f.g > 6 ? clamp((f.g - 6) / 4, 0, 0.85) : clamp((-2 - f.g) / 3, 0, 0.7), gr = h.createRadialGradient(cx, cy, Hh * 0.2, cx, cy, Hh * 0.85);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, f.g > 0 ? `rgba(0,0,0,${a})` : `rgba(130,0,0,${a})`);
      h.fillStyle = gr; h.fillRect(0, 0, W, Hh);
    }
    if (!this.show) return;
    h.strokeStyle = h.fillStyle = G; h.lineWidth = 2; h.font = fs + 'px ' + FONT; h.shadowColor = G; h.shadowBlur = 4; h.textBaseline = 'middle';

    // pitch ladder (rolls with the horizon)
    const pd = f.pitch * 57.2958, w = Hh * 0.075, gp = Hh * 0.035;
    h.save(); h.beginPath(); h.rect(cx - Hh * 0.3, cy - Hh * 0.3, Hh * 0.6, Hh * 0.6); h.clip(); h.translate(cx, cy); h.rotate(-f.roll);
    for (let L = -80; L <= 80; L += 10) {
      const y = -(L - pd) * ppd; if (Math.abs(y) > Hh * 0.6) continue;
      h.setLineDash(L < 0 ? [6, 6] : []); h.beginPath();
      if (L === 0) { h.moveTo(-Hh * 0.45, y); h.lineTo(-gp, y); h.moveTo(gp, y); h.lineTo(Hh * 0.45, y); }
      else { const t = L > 0 ? 8 : -8; h.moveTo(-w, y + t); h.lineTo(-w, y); h.lineTo(-gp, y); h.moveTo(gp, y); h.lineTo(w, y); h.lineTo(w, y + t); }
      h.stroke();
      if (L) { h.textAlign = 'right'; h.fillText(Math.abs(L), -w - 6, y); h.textAlign = 'left'; h.fillText(Math.abs(L), w + 6, y); }
    }
    h.restore(); h.setLineDash([]);

    // boresight + velocity vector
    h.beginPath(); h.arc(cx, cy, 3, 0, 7); h.stroke();
    const pv = f.v.clone().normalize().multiplyScalar(1000).add(cam.position).project(cam);
    if (pv.z < 1) {
      const x = (pv.x * 0.5 + 0.5) * W, y = (-pv.y * 0.5 + 0.5) * Hh;
      h.beginPath(); h.arc(x, y, 9, 0, 7); h.moveTo(x - 9, y); h.lineTo(x - 22, y); h.moveTo(x + 9, y); h.lineTo(x + 22, y); h.moveTo(x, y - 9); h.lineTo(x, y - 18); h.stroke();
    }

    // heading tape
    const ty = Hh * 0.07; h.textAlign = 'center'; h.beginPath();
    for (let d = Math.floor(f.hdg) - 30; d <= f.hdg + 30; d++) {
      if (d % 5) continue;
      const x = cx + (d - f.hdg) * 9, big = d % 10 === 0;
      h.moveTo(x, ty); h.lineTo(x, ty + (big ? 12 : 6));
      if (big && Math.abs(d - f.hdg) > 4) { const n = ((d % 360) + 360) % 360; h.fillText(n === 0 ? 'N' : n === 90 ? 'E' : n === 180 ? 'S' : n === 270 ? 'W' : String(n).padStart(3, '0'), x, ty - 10); }
    }
    h.stroke(); h.strokeRect(cx - 28, ty - 28, 56, 22); h.fillText(String(Math.round(f.hdg) % 360).padStart(3, '0'), cx, ty - 17);

    // speed / altitude / vertical speed
    const kt = f.v.length() * 1.944, ft = f.p.y * 3.281, bx = Hh * 0.42;
    h.textAlign = 'right'; h.fillText('KT  ' + Math.round(kt), cx - bx, cy - fs); h.fillText('M ' + f.M.toFixed(2), cx - bx, cy + fs * 0.6);
    h.textAlign = 'left'; h.fillText('ALT ' + Math.round(ft / 10) * 10 + ' ft', cx + bx, cy - fs); h.fillText('AGL ' + Math.round(f.agl * 3.281 / 10) * 10, cx + bx, cy + fs * 0.6);
    h.fillText('VS  ' + Math.round(f.v.y * 196.85 / 10) * 10, cx + bx, cy + fs * 2.2);
    h.strokeRect(cx - bx - Hh * 0.16, cy - fs * 2, Hh * 0.16, fs * 4.6); h.strokeRect(cx + bx - 6, cy - fs * 2, Hh * 0.24, fs * 5.4);

    // status block
    const lx = Math.max(20, cx - Hh * 0.8), ly = Hh * 0.78; h.textAlign = 'left';
    h.fillText('G    ' + f.g.toFixed(1), lx, ly); h.fillText('AOA  ' + (f.aoa * 57.2958).toFixed(0) + '°', lx, ly + fs * 1.3);
    h.fillText('THR  ' + Math.round(f.thr * 100) + '%' + (f.thr > 0.8 && f.fuel > 0 ? ' AB' : ''), lx, ly + fs * 2.6);
    h.fillText('FUEL ' + Math.round(f.fuel) + ' kg', lx, ly + fs * 3.9);

    // flashing warning
    if (this.warn && performance.now() % 600 < 350) {
      h.fillStyle = h.strokeStyle = h.shadowColor = '#ff4040'; h.textAlign = 'center'; h.font = 'bold ' + fs * 1.5 + 'px ' + FONT; h.fillText(this.warn, cx, cy + Hh * 0.2);
    }
    h.shadowBlur = 0; h.fillStyle = 'rgba(124,255,138,.45)'; h.font = fs * 0.75 + 'px ' + FONT; h.textAlign = 'center';
    h.fillText('W/S pitch · A/D roll · Q/E rudder · R/F throttle · B brake · H hud · P pause', cx, Hh - 14);
  }
}