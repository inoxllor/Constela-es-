import * as THREE from '/vendor/three/three.module.js';
import { CLIENT_COLOR, FIELD_RADIUS, KINDS, MAX_OBJECTS } from './shared.js';
import { CARDINALS, roleOf } from './leitura.js';
import { applyPose, buildFigure, disposeTree } from './figures.js';

const GROUND = '#d5ded6';
const MAT_RADIUS = FIELD_RADIUS + 0.55;
const FOV = 38;
const HANDLE_DISTANCE = 1.02;
const LABEL_PX = 25;
const SELF_RING = '#ffffff';
const PEER_RING = '#f3b53f';

const matVertex = `
  varying vec2 vP;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vP = w.xz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

// Cada representante soma uma influência alongada para onde olha. As curvas de
// nível dessa soma são as linhas do campo: aproximam-se e fundem-se com as figuras.
const matFragment = `
  precision highp float;
  varying vec2 vP;
  uniform int uCount;
  uniform vec4 uItem[${MAX_OBJECTS}];
  uniform vec3 uColor[${MAX_OBJECTS}];
  uniform float uTime;
  uniform vec3 uFelt;
  uniform float uRadius;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  void main() {
    float f = 0.0;
    vec3 tint = vec3(0.0);
    for (int i = 0; i < ${MAX_OBJECTS}; i++) {
      if (i >= uCount) break;
      vec4 it = uItem[i];
      if (it.w <= 0.001) continue;
      vec2 d = vP - it.xy;
      vec2 fwd = vec2(sin(it.z), cos(it.z));
      float along = dot(d, fwd);
      float side = dot(d, vec2(fwd.y, -fwd.x));
      along *= along > 0.0 ? 0.6 : 1.12;
      float sigma = 0.42 + 0.75 * it.w;
      float w = (0.35 + 0.65 * it.w) * exp(-(along * along + side * side) / (2.0 * sigma * sigma));
      f += w;
      tint += w * uColor[i];
    }
    tint = f > 0.0001 ? tint / f : vec3(0.0);
    vec3 light = mix(tint, vec3(1.0, 0.97, 0.88), 0.5);
    float v = f * 7.0 - uTime * 0.16;
    float edge = abs(fract(v) - 0.5);
    float line = 1.0 - smoothstep(0.0, 1.5, (0.5 - edge) / max(fwidth(f * 7.0), 0.0001));
    float presence = smoothstep(0.03, 0.22, f);
    vec3 col = uFelt * (0.965 + 0.07 * hash(floor(vP * 90.0)));
    col = mix(col, tint, 0.42 * smoothstep(0.0, 1.3, f));
    col = mix(col, light, line * presence * 0.62);
    float r = length(vP) / uRadius;
    col *= 1.0 - 0.22 * smoothstep(0.55, 1.0, r);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

function gazeGeometry() {
  const steps = 18;
  const spread = 0.5;
  const pos = [0, 0, 0.18];
  const col = [1, 1, 1, 0.6];
  const index = [];
  for (let i = 0; i <= steps; i++) {
    const t = -spread + (2 * spread * i) / steps;
    pos.push(Math.sin(t) * 1.45, 0, 0.18 + Math.cos(t) * 1.45);
    col.push(1, 1, 1, 0);
    if (i) index.push(0, i, i + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(index);
  return g;
}

function labelTexture(text) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = '500 44px "Alegreya Sans", sans-serif';
  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(text).width) + 48;
  canvas.height = 72;
  ctx.font = font;
  ctx.fillStyle = 'rgba(250, 251, 247, 0.94)';
  ctx.beginPath();
  ctx.roundRect(0, 4, canvas.width, 64, 14);
  ctx.fill();
  ctx.fillStyle = '#1d2c2b';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 24, 37);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, ratio: canvas.width / canvas.height };
}

/** Contorno duplo do cliente no chão, na forma do seu sexo: quadrado, círculo ou losango, como no curso. */
function clientMark(kind) {
  const sides = KINDS[kind].person && (kind === 'mulher' || kind === 'menina') ? 48 : 4;
  const k = sides === 4 ? 1.25 : 1;
  const mark = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ color: CLIENT_COLOR });
  for (const r of [0.36, 0.45]) {
    const line = new THREE.Mesh(new THREE.RingGeometry(r * k, (r + 0.04) * k, sides).rotateX(-Math.PI / 2), material);
    if (kind === 'homem' || kind === 'menino') line.rotation.y = Math.PI / 4;
    mark.add(line);
  }
  mark.position.y = 0.012;
  return mark;
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/**
 * Campo 3D partilhado. Não sabe nada de rede: recebe objetos e avisa, por
 * callbacks, o que a pessoa fez.
 */
export function createField(canvas, {
  interactive = true, pace = 12, canMove = () => true, onSelect = () => {}, onChange = () => {}, onPlace = () => {}, onLookEnd = () => {}, onRelease = () => {}, labelOf = (o) => o.label,
} = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(GROUND);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 80);

  scene.add(new THREE.HemisphereLight('#ffffff', '#93a398', 2.1));
  const sun = new THREE.DirectionalLight('#fff3dc', 2.4);
  sun.position.set(-4.5, 9, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 20 });
  sun.shadow.radius = 5;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const uniforms = {
    uCount: { value: 0 },
    uItem: { value: Array.from({ length: MAX_OBJECTS }, () => new THREE.Vector4()) },
    uColor: { value: Array.from({ length: MAX_OBJECTS }, () => new THREE.Color()) },
    uTime: { value: 0 },
    uFelt: { value: new THREE.Color('#2f5552') },
    uRadius: { value: MAT_RADIUS },
  };
  const rug = new THREE.Mesh(
    new THREE.CylinderGeometry(MAT_RADIUS, MAT_RADIUS + 0.04, 0.07, 120),
    new THREE.MeshStandardMaterial({ color: '#274744', roughness: 1 }),
  );
  rug.position.y = -0.04;
  const felt = new THREE.Mesh(
    new THREE.CircleGeometry(MAT_RADIUS, 120).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({ uniforms, vertexShader: matVertex, fragmentShader: matFragment }),
  );
  const shadows = new THREE.Mesh(
    new THREE.CircleGeometry(14, 64).rotateX(-Math.PI / 2),
    new THREE.ShadowMaterial({ opacity: 0.3 }),
  );
  shadows.position.y = 0.004;
  shadows.receiveShadow = true;
  scene.add(rug, felt, shadows);

  // Pontos cardeais na orla do campo, sempre direitos para quem olha.
  const cardinals = CARDINALS.map(({ text, x, z }) => {
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const ctx = c.getContext('2d');
    ctx.font = `${text === 'N' ? 700 : 500} 72px "Alegreya Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = text === 'N' ? '#f3b53f' : '#e6eee7';
    ctx.fillText(text, 48, 52);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
    const k = (FIELD_RADIUS + 0.22) / FIELD_RADIUS;
    s.position.set(x * k, 0.12, z * k);
    s.visible = interactive;
    scene.add(s);
    return s;
  });

  const ring = (color, inner, outer) => {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(inner, outer, 64).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false }),
    );
    m.visible = false;
    scene.add(m);
    return m;
  };
  const selfRing = ring(SELF_RING, 0.5, 0.545);
  selfRing.position.y = 0.016;
  const peerRing = ring(PEER_RING, 0.57, 0.615);
  peerRing.position.y = 0.014;

  const handle = new THREE.Group();
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 16), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 }));
  knob.position.set(0, 0.13, HANDLE_DISTANCE);
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.01, HANDLE_DISTANCE - 0.54), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  stem.position.set(0, 0.016, (HANDLE_DISTANCE + 0.54) / 2);
  const grip = new THREE.Mesh(new THREE.SphereGeometry(0.34), new THREE.MeshBasicMaterial());
  grip.position.copy(knob.position);
  grip.visible = false;
  handle.add(knob, stem, grip);
  handle.visible = false;
  scene.add(handle);

  const gazeGeo = gazeGeometry();
  const items = new Map();
  let selected = null;
  let peerSelected = null;
  let placing = null;
  let looking = null;
  let drag = null;

  // ---------- Objetos ----------

  function upsert(obj, { snap = false } = {}) {
    let it = items.get(obj.id);
    if (!it) {
      const root = new THREE.Group();
      const figure = buildFigure(obj.kind, obj.color);
      const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1, 12), new THREE.MeshBasicMaterial());
      hit.visible = false;
      hit.userData.id = obj.id;
      const gaze = new THREE.Mesh(gazeGeo, new THREE.MeshBasicMaterial({
        vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      }));
      gaze.position.y = 0.01;
      root.add(figure, hit, gaze);
      scene.add(root);
      it = { obj: {}, root, figure, hit, gaze, label: null, mark: null, top: 1, strength: 0 };
      items.set(obj.id, it);
      snap = true;
    }
    const prev = it.obj;
    it.obj = { ...obj };
    if (snap) {
      it.root.position.set(obj.x, 0, obj.z);
      it.root.rotation.y = obj.a;
    }
    if (prev.color !== obj.color) it.figure.userData.cloth.color.set(obj.color);
    if (prev.pose !== obj.pose) {
      it.top = applyPose(it.figure, obj.kind, obj.pose);
      it.gaze.visible = obj.pose !== 'deitado';
      it.gaze.scale.setScalar(obj.pose === 'baixo' ? 0.5 : 1);
      it.hit.scale.y = it.top + 0.2;
      it.hit.position.y = (it.top + 0.2) / 2;
    }
    if (prev.label !== obj.label) {
      const client = KINDS[obj.kind].person && roleOf(obj) === 'cliente';
      if (it.mark && !client) { it.root.remove(it.mark); disposeTree(it.mark); it.mark = null; }
      if (client && !it.mark) it.root.add(it.mark = clientMark(obj.kind));
      if (it.label) { scene.remove(it.label); disposeTree(it.label); it.label = null; }
      if (obj.label) {
        const { map, ratio } = labelTexture(labelOf(obj));
        it.label = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false }));
        it.label.userData.ratio = ratio;
        it.label.renderOrder = 10;
        scene.add(it.label);
      }
    }
  }

  function remove(id) {
    const it = items.get(id);
    if (!it) return;
    scene.remove(it.root);
    it.root.remove(it.gaze);
    it.gaze.material.dispose();
    disposeTree(it.root);
    if (it.label) { scene.remove(it.label); disposeTree(it.label); }
    items.delete(id);
    if (selected === id) select(null);
    if (peerSelected === id) peerSelected = null;
    if (looking === id) lookFrom(null);
    if (drag?.id === id) drag = null;
  }

  function setObjects(list) {
    const keep = new Set(list.map((o) => o.id));
    for (const id of [...items.keys()]) if (!keep.has(id)) remove(id);
    for (const o of list) upsert(o);
  }

  function select(id) {
    const next = id && items.has(id) ? id : null;
    if (next === selected) return;
    selected = next;
    onSelect(selected);
  }

  // ---------- Câmara ----------

  const home = { theta: 0, phi: 0.86, zoom: 1, x: 0, z: 0, shift: 0, lift: 0 };
  const goal = { ...home };
  const now = { ...home };
  const look = { yaw: 0, pitch: 0 };
  let fit = 10;
  let insets = { top: 0, bottom: 0 };

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // Em ecrãs altos olha-se mais de cima, para o campo aproveitar a altura.
    const phi = w < h ? 0.52 : 0.86;
    if (goal.phi === home.phi) goal.phi = now.phi = phi;
    home.phi = phi;
    fitMat(w, h);
  }

  /** Distância e desvio para o tapete caber entre os vídeos e a barra. */
  function fitMat(w, h) {
    const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const room = h - insets.top - insets.bottom;
    const c = Math.cos(home.phi);
    const s = Math.sin(home.phi);
    const extent = (d) => {
      let x = 0;
      let top = -Infinity;
      let bottom = Infinity;
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const px = MAT_RADIUS * Math.sin(a);
        const pz = MAT_RADIUS * Math.cos(a);
        const depth = d - pz * s;
        const y = (-pz * c / depth / t) * (h / 2);
        x = Math.max(x, (Math.abs(px) / depth / (t * camera.aspect)) * (w / 2));
        top = Math.max(top, y);
        bottom = Math.min(bottom, y);
      }
      return { x, top, bottom };
    };
    let lo = MAT_RADIUS * 1.2;
    let hi = 60;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      const e = extent(mid);
      if (e.x > w / 2 - 6 || e.top - e.bottom > room) lo = mid;
      else hi = mid;
    }
    fit = hi;
    const e = extent(fit);
    home.shift = goal.shift = now.shift = (insets.top - insets.bottom) / 2 + (e.top + e.bottom) / 2;
  }

  function lens(fov, shift) {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (camera.fov === fov && camera.view?.offsetY === -shift && camera.view.fullHeight === h) return;
    camera.fov = fov;
    camera.setViewOffset(w, h, 0, -shift, w, h);
  }

  function placeCamera() {
    const it = looking && items.get(looking);
    if (it) {
      const o = it.root;
      const lying = it.obj.pose === 'deitado';
      const yaw = o.rotation.y + look.yaw;
      const pitch = look.pitch + (lying ? 0.9 : it.obj.pose === 'baixo' ? -0.6 : -0.06);
      camera.position.set(o.position.x, lying ? 0.3 : Math.max(0.35, KINDS[it.obj.kind].height * 0.9), o.position.z);
      camera.lookAt(
        camera.position.x + Math.sin(yaw) * Math.cos(pitch),
        camera.position.y + Math.sin(pitch),
        camera.position.z + Math.cos(yaw) * Math.cos(pitch),
      );
      lens(62, 0);
      return;
    }
    lens(FOV, Math.round(now.shift - now.lift));
    const d = fit * now.zoom;
    camera.position.set(
      now.x + d * Math.sin(now.phi) * Math.sin(now.theta),
      d * Math.cos(now.phi),
      now.z + d * Math.sin(now.phi) * Math.cos(now.theta),
    );
    camera.up.set(0, 1, 0);
    camera.lookAt(now.x, 0, now.z);
  }

  function lookFrom(id) {
    const it = items.get(id);
    const was = looking;
    if (was && items.has(was)) items.get(was).root.visible = true;
    looking = it ? id : null;
    look.yaw = 0;
    look.pitch = 0;
    if (it) it.root.visible = false;
    else if (was) onLookEnd();
  }

  // ---------- Toque e rato ----------

  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const pointers = new Map();
  let pinch = null;

  function aim(e) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(
      ((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1,
    ), camera);
  }
  const groundPoint = () => ray.ray.intersectPlane(plane, new THREE.Vector3());

  function inField(p) {
    const d = Math.hypot(p.x, p.z);
    const k = d > FIELD_RADIUS ? FIELD_RADIUS / d : 1;
    return { x: p.x * k, z: p.z * k };
  }

  function change(id, patch, last = false) {
    const it = items.get(id);
    if (!it) return;
    upsert({ ...it.obj, ...patch }, { snap: true });
    onChange(id, patch, last);
  }

  function down(e) {
    if (e.button > 0) return;
    canvas.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      endDrag();
      if (looking) return;
      pinch = pinchState();
      return;
    }
    if (pointers.size > 2) return;
    if (looking) { drag = { mode: 'look' }; return; }

    aim(e);
    const p = groundPoint();
    if (placing) {
      if (!p || Math.hypot(p.x, p.z) > MAT_RADIUS) { drag = { mode: 'orbit' }; return; }
      const at = inField(p);
      const a = Math.hypot(at.x, at.z) < 0.4 ? 0 : Math.atan2(-at.x, -at.z);
      upsert({ field: 0.5, pose: 'pe', ...placing, ...at, a, id: '_novo' });
      drag = { mode: 'place', id: '_novo' };
      return;
    }
    if (handle.visible && canMove(selected) && ray.intersectObject(grip).length) {
      drag = { mode: 'turn', id: selected };
      return;
    }
    const hit = ray.intersectObjects([...items.values()].map((it) => it.hit))[0];
    if (hit) {
      const id = hit.object.userData.id;
      const o = items.get(id).obj;
      drag = canMove(id) && p ? { mode: 'move', id, dx: o.x - p.x, dz: o.z - p.z, moved: false, sx: e.clientX, sy: e.clientY } : { mode: 'none' };
      select(id);
      return;
    }
    drag = { mode: 'orbit', tap: true };
  }

  function move(e) {
    const last = pointers.get(e.pointerId);
    if (!last) return;
    const dx = e.clientX - last.x;
    const dy = e.clientY - last.y;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2 && pinch) return movePinch();
    if (!drag) return;

    if (drag.mode === 'look') {
      look.yaw = wrap(look.yaw + dx * 0.005);
      look.pitch = clamp(look.pitch + dy * 0.004, -0.9, 0.9);
    } else if (drag.mode === 'orbit') {
      if (drag.tap && Math.hypot(dx, dy) < 2) return;
      drag.tap = false;
      goal.theta -= dx * 0.0065;
      goal.phi = clamp(goal.phi - dy * 0.005, 0.02, 1.42);
    } else if (drag.id) {
      aim(e);
      const p = groundPoint();
      if (!p) return;
      const o = items.get(drag.id)?.obj;
      if (!o) return;
      if (drag.mode === 'move') {
        if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) return;
        drag.moved = true;
        change(drag.id, inField({ x: p.x + drag.dx, z: p.z + drag.dz }));
      } else if (Math.hypot(p.x - o.x, p.z - o.z) > 0.35) {
        const a = Math.atan2(p.x - o.x, p.z - o.z);
        if (drag.mode === 'turn') { drag.moved = true; change(drag.id, { a }); }
        else upsert({ ...o, a }, { snap: true });
      }
    }
  }

  function endDrag(cancelled = false) {
    const d = drag;
    drag = null;
    if (!d) return;
    if (d.id || d.mode === 'none') onRelease();
    if (d.mode === 'place') {
      const o = items.get('_novo')?.obj;
      remove('_novo');
      if (o && !cancelled && pointers.size < 2) onPlace({ x: o.x, z: o.z, a: o.a });
    } else if (d.mode === 'orbit' && d.tap) {
      select(null);
    } else if (d.moved) {
      const { x, z, a } = items.get(d.id).obj;
      onChange(d.id, d.mode === 'move' ? { x, z } : { a }, true);
    }
  }

  function up(e) {
    if (!pointers.has(e.pointerId)) return;
    endDrag(e.type === 'pointercancel');
    pointers.delete(e.pointerId);
    pinch = null;
  }

  function pinchState() {
    const [a, b] = [...pointers.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  function movePinch() {
    const n = pinchState();
    zoomBy(pinch.d / n.d);
    const k = (fit * goal.zoom * 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2))) / canvas.clientHeight;
    const dx = (n.x - pinch.x) * k;
    const dz = (n.y - pinch.y) * k;
    const c = Math.cos(goal.theta);
    const s = Math.sin(goal.theta);
    goal.x = clamp(goal.x - dx * c - dz * s, -FIELD_RADIUS, FIELD_RADIUS);
    goal.z = clamp(goal.z + dx * s - dz * c, -FIELD_RADIUS, FIELD_RADIUS);
    pinch = n;
  }

  const zoomBy = (k) => { goal.zoom = clamp(goal.zoom * k, 0.3, 1.6); };

  if (interactive) {
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(Math.exp(e.deltaY * 0.001)); }, { passive: false });
  }

  // ---------- Desenho ----------

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const v = new THREE.Vector3();

  function update(dt) {
    const k = 1 - Math.exp(-dt * pace);
    const slow = 1 - Math.exp(-dt * 7);
    for (const key of Object.keys(now)) now[key] += (goal[key] - now[key]) * slow;

    let i = 0;
    for (const it of items.values()) {
      const { x, z, a, field, color } = it.obj;
      const p = it.root.position;
      p.x += (x - p.x) * k;
      p.z += (z - p.z) * k;
      it.root.rotation.y += wrap(a - it.root.rotation.y) * k;
      it.strength += (field - it.strength) * slow;
      if (i < MAX_OBJECTS) {
        uniforms.uItem.value[i].set(p.x, p.z, it.root.rotation.y, it.strength);
        uniforms.uColor.value[i].set(color);
        i++;
      }
    }
    uniforms.uCount.value = i;
    if (!still.matches) uniforms.uTime.value += dt;

    const sel = items.get(selected);
    selfRing.visible = !!sel && !looking;
    handle.visible = !!sel && !looking && canMove(selected);
    if (sel) {
      selfRing.position.x = handle.position.x = sel.root.position.x;
      selfRing.position.z = handle.position.z = sel.root.position.z;
      handle.rotation.y = sel.root.rotation.y;
    }
    const peer = items.get(peerSelected);
    peerRing.visible = !!peer && peerSelected !== looking;
    if (peer) {
      peerRing.position.x = peer.root.position.x;
      peerRing.position.z = peer.root.position.z;
    }

    placeCamera();
    camera.updateMatrixWorld();
    const perPx = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / (canvas.clientHeight || 1);
    for (const s of cardinals) {
      const depth = -v.copy(s.position).applyMatrix4(camera.matrixWorldInverse).z;
      s.scale.setScalar(Math.max(0.3, Math.min(0.75, depth * perPx * 26)));
    }
    for (const [id, it] of items) {
      if (!it.label) continue;
      it.label.visible = id !== looking;
      it.label.position.set(it.root.position.x, it.top + 0.12, it.root.position.z);
      const depth = -v.copy(it.label.position).applyMatrix4(camera.matrixWorldInverse).z;
      const h = Math.max(0.01, depth) * perPx * LABEL_PX;
      it.label.scale.set(h * it.label.userData.ratio, h, 1);
      // Vista de cima, o nome afasta-se para não tapar a cabeça.
      it.label.center.set(0.5, looking ? 0 : -0.9 * Math.max(0, Math.cos(now.phi) - 0.6));
    }
  }

  let last = 0;
  let running = true;
  function frame(t) {
    if (!running) return;
    requestAnimationFrame(frame);
    // 30 imagens por segundo chegam para um campo calmo e poupam bateria durante a chamada.
    if (t - last < 30) return;
    const dt = Math.min(0.1, (t - last) / 1000);
    last = t;
    if (!canvas.clientWidth) return;
    update(dt);
    renderer.render(scene, camera);
  }

  new ResizeObserver(resize).observe(canvas);
  resize();
  requestAnimationFrame(frame);

  return {
    upsert, remove, setObjects, select, lookFrom, zoomBy,
    selected: () => selected,
    looking: () => looking,
    dragging: () => drag?.id ?? null,
    list: () => [...items.values()].map((it) => it.obj).filter((o) => o.id !== '_novo'),
    get: (id) => items.get(id)?.obj ?? null,
    setPeerSelection(id) { peerSelected = id; },
    setPlacing(value) { placing = value; if (value) { select(null); lookFrom(null); } },
    isFromAbove: () => goal.phi < 0.3,
    viewFromAbove(on) { Object.assign(goal, home, { lift: goal.lift }, on ? { phi: 0.02 } : {}); },
    /** Espaço ocupado por cima e por baixo do campo, em píxeis. */
    setInsets(value) { insets = value; resize(); },
    /** Sobe o campo enquanto um painel lhe tapa a parte de baixo. */
    setLift(px) { goal.lift = px; },
    setView(view) { Object.assign(goal, view); Object.assign(now, view); },
    /** Posição de um objeto no ecrã, em píxeis da janela. */
    screenPosition(id, height = 0.3) {
      const it = items.get(id);
      if (!it) return null;
      const p = new THREE.Vector3(it.obj.x, height, it.obj.z).project(camera);
      const r = canvas.getBoundingClientRect();
      return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
    },
    snapshot() {
      selfRing.visible = handle.visible = peerRing.visible = false;
      renderer.render(scene, camera);
      return new Promise((ok) => canvas.toBlob(ok, 'image/png'));
    },
    stop() { running = false; renderer.dispose(); },
  };
}
