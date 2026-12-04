const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** Keyboard -> smoothed control axes. pitch +1 = stick back (nose up), roll/yaw +1 = right. */
export class Input {
  constructor() {
    this.keys = {}; this.pitch = 0; this.roll = 0; this.yaw = 0; this.throttle = 0; this.brake = 0;
    this.onPress = () => {};
    addEventListener('keydown', e => {
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      this.keys[e.code] = true; this.onPress(e.code);
    });
    addEventListener('keyup', e => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = {}; });
  }
  update(dt) {
    const k = this.keys, f = clamp(dt * 7, 0, 1);
    const pi = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0);
    const ri = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    const yi = (k.KeyE ? 1 : 0) - (k.KeyQ ? 1 : 0);
    this.pitch += (pi - this.pitch) * f; this.roll += (ri - this.roll) * f; this.yaw += (yi - this.yaw) * f;
    this.throttle = (k.KeyR || k.ShiftLeft ? 1 : 0) - (k.KeyF ? 1 : 0);
    this.brake = k.KeyB ? 1 : 0;
  }
}