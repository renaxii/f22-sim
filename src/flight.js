import * as THREE from 'three';
import { AIRCRAFT as A } from './config.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const _dq = new THREE.Quaternion(), _t = V(0, 0, 0);

/**
 * Point-mass 6-DOF-lite flight model.
 * Body axes: +x right, +y up, -z forward. Forces: lift, drag, side force, thrust, gravity.
 * Rotation is rate-commanded (fly-by-wire) with a g-limiter and aerodynamic weathervane stability.
 */
export class FlightModel {
  constructor(groundAt) {
    this.groundAt = groundAt;
    this.p = V(0, 0, 0); this.v = V(0, 0, 0); this.q = new THREE.Quaternion(); this.w = V(0, 0, 0);
    this.reset();
  }
  reset() {
    this.p.set(0, A.startAlt, 0); this.q.setFromAxisAngle(V(1, 0, 0), 0.03);
    this.v.set(0, 0, -A.startSpeed); this.w.set(0, 0, 0);
    Object.assign(this, { thr: 0.7, fuel: A.fuelStart, g: 1, aoa: 0, beta: 0, M: 0, rho: 1, brk: 0, buf: 0, thrust: 0,
      crashed: false, pitch: 0, roll: 0, hdg: 0, agl: A.startAlt });
  }
  /** Pitch / roll / heading for HUD and instruments. */
  updateDerived() {
    const q = this.q, fwd = V(0, 0, -1).applyQuaternion(q), up = V(0, 1, 0).applyQuaternion(q), rt = V(1, 0, 0).applyQuaternion(q);
    this.pitch = Math.asin(clamp(fwd.y, -1, 1));
    this.hdg = (Math.atan2(fwd.x, -fwd.z) * 57.2958 + 360) % 360;
    this.roll = Math.atan2(-rt.y, up.y);
    this.agl = this.p.y - Math.max(0, this.groundAt(this.p.x, this.p.z));
  }
  step(dt, inp) {
    const q = this.q;
    const fwd = V(0, 0, -1).applyQuaternion(q), up = V(0, 1, 0).applyQuaternion(q), rt = V(1, 0, 0).applyQuaternion(q);
    const sp = Math.max(this.v.length(), 0.5), vh = this.v.clone().divideScalar(sp);
    const vb = this.v.clone().applyQuaternion(q.clone().invert());
    const aoa = Math.atan2(-vb.y, -vb.z), beta = Math.atan2(vb.x, Math.hypot(vb.y, vb.z));

    // atmosphere
    const alt = this.p.y, rho = 1.225 * Math.exp(-alt / 8500), qd = 0.5 * rho * sp * sp;
    const a = Math.max(295, 340 - 0.004 * alt), M = sp / a, mass = A.emptyMass + this.fuel, qS = qd * A.wingArea;
    Object.assign(this, { aoa, beta, M, rho });

    // controls
    this.brk += (inp.brake - this.brk) * clamp(dt * 3, 0, 1);
    this.thr = clamp(this.thr + inp.throttle * dt * 0.5, 0, 1);

    // engines (thrust falls with density, rises slightly with ram effect)
    const dens = Math.pow(clamp(rho / 1.225, 0.05, 1.2), 0.7);
    const t0 = this.thr <= 0.8 ? A.idleThrust + (this.thr / 0.8) * (A.milThrust - A.idleThrust)
                               : A.milThrust + ((this.thr - 0.8) / 0.2) * (A.abThrust - A.milThrust);
    const thrust = this.fuel > 0 ? t0 * dens * (1 + 0.2 * Math.min(M, 1.8)) : 0;
    this.thrust = thrust;
    this.fuel = Math.max(0, this.fuel - thrust * 2.2e-5 * (this.thr > 0.8 ? 1.8 : 1) * dt);

    // aerodynamics: lift curve with stall, parasite + induced + wave + separation drag
    const al = clamp(aoa, -1.4, 1.4), aa = Math.abs(al);
    const clk = aa < 0.5 ? 2.2 : Math.max(0.9, 2.2 - (aa - 0.5) * 3), CL = clk * Math.sin(2 * al);
    const wave = M < 0.9 ? 0 : M < 1.1 ? (M - 0.9) * 2.5 : Math.max(0.25, 0.5 - (M - 1.1) * 0.3);
    const CD = 0.022 * (1 + 3 * wave) + 0.1 * CL * CL + 0.9 * Math.sin(al) ** 2 + 0.09 * this.brk;
    const liftDir = up.clone().addScaledVector(vh, -up.dot(vh));
    if (liftDir.lengthSq() > 1e-6) liftDir.normalize();
    const acc = new THREE.Vector3()
      .addScaledVector(liftDir, CL * qS)
      .addScaledVector(vh, -CD * qS)
      .addScaledVector(rt, 2 * clamp(-beta, -0.5, 0.5) * qS)
      .addScaledVector(fwd, thrust)
      .divideScalar(mass);
    this.g += (acc.dot(up) / 9.81 - this.g) * clamp(dt * 8, 0, 1);   // load factor (felt g)
    this.v.addScaledVector(acc, dt); this.v.y -= 9.81 * dt;

    // rotation: commanded rates, authority scales with dynamic pressure (TVC floor at low speed)
    const e = clamp(qd / 9000, 0, 1), eff = Math.max(e, 0.3);
    const gl = Math.min(A.maxPitchRate, A.gLimit * 9.81 / Math.max(sp, 70));
    const tgt = _t.set(
      inp.pitch * gl * eff - al * 0.6 * e - (aa > 0.7 ? 0.3 : 0),   // pitch (+ = nose up), stability, deep-stall nose drop
      -inp.yaw * A.maxYawRate * eff - beta * e,                      // yaw (+ = nose left), weathervane
      -inp.roll * A.maxRollRate * Math.max(e, 0.45));                // roll (+z = left wing down)
    this.w.lerp(tgt, 1 - Math.exp(-dt / 0.18));
    const ang = this.w.length() * dt;
    if (ang > 1e-7) { _dq.setFromAxisAngle(V(this.w.x, this.w.y, this.w.z).normalize(), ang); q.multiply(_dq).normalize(); }
    this.p.addScaledVector(this.v, dt);

    this.buf = clamp((aa - 0.3) * 3, 0, 1) + wave * 0.4 + this.brk * 0.3;   // buffet intensity
    if (this.p.y < Math.max(0, this.groundAt(this.p.x, this.p.z)) + 2.5) this.crashed = true;
  }
}