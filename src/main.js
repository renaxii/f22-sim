import * as THREE from 'three';
import { setSeed } from './noise.js';
import { heightAt, Terrain } from './terrain.js';
import { World } from './world.js';
import { FlightModel } from './flight.js';
import { Input } from './input.js';
import { Cockpit } from './cockpit.js';
import { Hud } from './hud.js';
import { EngineAudio } from './audio.js';

// Match classic (non colour-managed) look so the palettes read as authored.
THREE.ColorManagement.enabled = false;

setSeed(Math.random() * 5000);   // new world every load

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.autoClear = false;
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, 1, 0.5, 30000);
const world = new World(scene), terrain = new Terrain(scene), cockpit = new Cockpit();
const flight = new FlightModel(heightAt), input = new Input(), hud = new Hud(document.getElementById('hud')), audio = new EngineAudio();

// ---- UI state ----
const ov = document.getElementById('ov'), ovc = document.getElementById('ovc'), startHTML = ovc.innerHTML;
let running = false, paused = false;
const showOverlay = (title, sub) => { ovc.innerHTML = `<h1>${title}</h1><p>${sub}</p>`; ov.style.display = 'flex'; };
const begin = () => { running = true; audio.start(); ov.style.display = 'none'; };
input.onPress = code => {
  if (!running) return begin();
  if (code === 'Enter') { flight.reset(); ovc.innerHTML = startHTML; ov.style.display = 'none'; paused = false; }
  if (code === 'KeyP' && !flight.crashed) { paused = !paused; paused ? showOverlay('PAUSED', 'Press P to resume') : (ov.style.display = 'none'); }
  if (code === 'KeyH') hud.show = !hud.show;
};
addEventListener('pointerdown', () => { if (!running) begin(); });

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  cockpit.resize(camera.aspect); hud.resize();
}
addEventListener('resize', resize); resize();
terrain.update(0, 0, 1e9);   // build the whole starting area before the first frame

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), eye = new THREE.Vector3(0, 0.9, -3);
let last = performance.now(), wasCrashed = false;

function loop(t) {
  requestAnimationFrame(loop);
  const dt = Math.min((t - last) / 1000, 0.05); last = t;
  input.update(dt);
  if (running && !paused && !flight.crashed) { flight.step(dt / 2, input); flight.step(dt / 2, input); }
  flight.updateDerived();
  if (flight.crashed && !wasCrashed) showOverlay('CRASHED', `Impact at ${Math.round(flight.v.length() * 1.944)} kt · press Enter to try again`);
  wasCrashed = flight.crashed;

  // ground-proximity / stall warnings
  const ahead = flight.p.clone().addScaledVector(flight.v, 4);
  hud.warn = '';
  if (running && !flight.crashed) {
    if (ahead.y < Math.max(0, heightAt(ahead.x, ahead.z)) + 120 && flight.v.y < -5) hud.warn = 'PULL UP';
    else if (Math.abs(flight.aoa) > 0.55) hud.warn = 'STALL';
  }

  terrain.update(flight.p.x, flight.p.z, 3);

  // pilot's eye + buffet shake
  camera.position.copy(flight.p).add(eye.clone().applyQuaternion(flight.q));
  camera.quaternion.copy(flight.q);
  if (flight.buf > 0 && !flight.crashed) {
    const b = flight.buf * 0.004;
    camera.quaternion.multiply(_q.setFromEuler(_e.set((Math.random() - .5) * b, (Math.random() - .5) * b, (Math.random() - .5) * b)));
  }
  camera.updateMatrixWorld();

  world.update(camera.position);
  cockpit.update(flight, input);
  hud.draw(flight, camera);
  audio.update(flight);

  renderer.clear(); renderer.render(scene, camera);
  renderer.clearDepth(); renderer.render(cockpit.scene, cockpit.camera);
}
requestAnimationFrame(loop);