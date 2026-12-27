import * as THREE from '/vendor/three/three.module.js';
import { KINDS } from './shared.js';

const WOOD = '#dcb88c';
const std = (color, roughness = 0.82) => new THREE.MeshStandardMaterial({ color, roughness });

function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

const lathe = (points) =>
  new THREE.LatheGeometry(new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(24), 32);

// Perfis de peças torneadas, com altura 1 até ao pescoço.
const BODIES = {
  saia: [[0.001, 0], [0.33, 0], [0.32, 0.06], [0.22, 0.42], [0.16, 0.62], [0.2, 0.78], [0.13, 0.92], [0.06, 1]],
  direito: [[0.001, 0], [0.22, 0], [0.225, 0.08], [0.21, 0.4], [0.24, 0.72], [0.21, 0.88], [0.1, 0.97], [0.06, 1]],
  neutro: [[0.001, 0], [0.27, 0], [0.265, 0.08], [0.22, 0.45], [0.2, 0.72], [0.17, 0.88], [0.08, 0.98], [0.06, 1]],
};

const PEOPLE = {
  mulher: { body: 'saia', neck: 0.86, head: 0.185, hair: '#4b2f22', long: true },
  homem: { body: 'direito', neck: 0.96, head: 0.185, hair: '#35281f' },
  menina: { body: 'saia', neck: 0.54, head: 0.17, wide: 0.78, hair: '#7a4b28', long: true },
  menino: { body: 'direito', neck: 0.58, head: 0.17, wide: 0.8, hair: '#5a3a22' },
  bebe: { body: 'neutro', neck: 0.25, head: 0.135, wide: 0.62, hair: null },
  pessoa: { body: 'neutro', neck: 0.9, head: 0.185, hair: null },
};

function person(kind, cloth) {
  const p = PEOPLE[kind];
  const root = new THREE.Group();
  const w = p.wide ?? 1;
  const body = mesh(lathe(BODIES[p.body]), cloth);
  body.scale.set(w, p.neck, w);
  root.add(body);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.y = p.neck;
  const r = p.head;
  const wood = std(WOOD);
  head.add(mesh(new THREE.SphereGeometry(r, 28, 20), wood, 0, r * 0.85, 0));
  const dark = std('#2a211b', 0.5);
  for (const side of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(r * 0.11, 10, 8), dark, side * r * 0.36, r * 0.95, r * 0.9));
  }
  head.add(mesh(new THREE.SphereGeometry(r * 0.14, 10, 8), wood, 0, r * 0.75, r * 1.0));
  if (p.hair) {
    const hair = std(p.hair, 0.95);
    // Calote inclinada para trás: vista de cima, mostra logo para onde a figura olha.
    const cap = mesh(new THREE.SphereGeometry(r * 1.09, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), hair, 0, r * 0.87, -r * 0.03);
    cap.rotation.x = -0.72;
    head.add(cap);
    if (p.long) {
      const back = mesh(new THREE.SphereGeometry(r * 0.86, 20, 16), hair, 0, r * 0.3, -r * 0.5);
      back.scale.set(1.05, 1.25, 0.72);
      head.add(back);
    }
  }
  root.add(head);
  return root;
}

const SYMBOLS = {
  pedra(cloth) {
    const g = new THREE.IcosahedronGeometry(0.4, 3);
    const pos = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const k = 1 + 0.09 * Math.sin(v.x * 9 + 1) + 0.08 * Math.sin(v.z * 8 + v.y * 6);
      pos.setXYZ(i, v.x * k, v.y * k * 0.62, v.z * k * 0.85);
    }
    g.computeVertexNormals();
    return [mesh(g, cloth, 0, 0.2, 0)];
  },
  esfera: (cloth) => [
    mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.08, 28), std(WOOD), 0, 0.04, 0),
    mesh(new THREE.SphereGeometry(0.28, 32, 24), cloth, 0, 0.34, 0),
  ],
  vela(cloth) {
    const flame = mesh(new THREE.SphereGeometry(0.055, 14, 12), new THREE.MeshBasicMaterial({ color: '#ffd37a' }), 0, 0.71, 0);
    flame.scale.y = 1.9;
    flame.castShadow = false;
    return [
      mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.07, 28), std(WOOD), 0, 0.035, 0),
      mesh(new THREE.CylinderGeometry(0.13, 0.135, 0.55, 24), cloth, 0, 0.33, 0),
      flame,
    ];
  },
  casa(cloth) {
    const roof = mesh(new THREE.ConeGeometry(0.47, 0.34, 4), cloth, 0, 0.67, 0);
    roof.rotation.y = Math.PI / 4;
    return [
      mesh(new THREE.BoxGeometry(0.54, 0.5, 0.54), std(WOOD), 0, 0.25, 0),
      mesh(new THREE.BoxGeometry(0.15, 0.28, 0.03), std('#4a3527'), 0, 0.14, 0.27),
      roof,
    ];
  },
  arvore: (cloth) => [
    mesh(new THREE.CylinderGeometry(0.07, 0.13, 0.62, 16), std('#7a573a'), 0, 0.31, 0),
    mesh(new THREE.SphereGeometry(0.36, 24, 18), cloth, 0, 0.86, 0),
    mesh(new THREE.SphereGeometry(0.25, 20, 16), cloth, 0.22, 0.7, 0.08),
    mesh(new THREE.SphereGeometry(0.24, 20, 16), cloth, -0.2, 0.74, -0.06),
    mesh(new THREE.SphereGeometry(0.23, 20, 16), cloth, 0.03, 1.15, 0),
  ],
  caixa: (cloth) => [
    mesh(new THREE.BoxGeometry(0.6, 0.32, 0.44), cloth, 0, 0.16, 0),
    mesh(new THREE.BoxGeometry(0.65, 0.08, 0.49), std(WOOD), 0, 0.36, 0),
    mesh(new THREE.BoxGeometry(0.1, 0.12, 0.03), std('#4a3527'), 0, 0.28, 0.235),
  ],
  bandeira: (cloth) => [
    mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.08, 28), std(WOOD), 0, 0.04, 0),
    mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.22, 12), std(WOOD), 0, 0.65, 0),
    mesh(new THREE.BoxGeometry(0.5, 0.32, 0.03), cloth, 0.26, 1.06, 0),
  ],
  muro: (cloth) => [0, 1, 2].flatMap((row) => (row % 2 ? [-0.22, 0.22] : [-0.4, 0, 0.4]).map((x) => (
    mesh(new THREE.BoxGeometry(row % 2 ? 0.42 : 0.38, 0.18, 0.24), cloth, x, 0.1 + row * 0.2, 0)))),
  porta: (cloth) => [
    mesh(new THREE.BoxGeometry(0.09, 1.1, 0.12), std(WOOD), -0.34, 0.55, 0),
    mesh(new THREE.BoxGeometry(0.09, 1.1, 0.12), std(WOOD), 0.34, 0.55, 0),
    mesh(new THREE.BoxGeometry(0.77, 0.09, 0.12), std(WOOD), 0, 1.12, 0),
    mesh(new THREE.BoxGeometry(0.58, 1.04, 0.05), cloth, 0, 0.53, 0),
    mesh(new THREE.SphereGeometry(0.04, 12, 10), std(WOOD), 0.2, 0.55, 0.05),
  ],
};

/** Figura virada para +z, com a base no chão. */
export function buildFigure(kind, color) {
  const cloth = std(color);
  const figure = new THREE.Group();
  if (KINDS[kind].person) figure.add(person(kind, cloth));
  else figure.add(...SYMBOLS[kind](cloth));
  figure.userData.cloth = cloth;
  return figure;
}

/** Aplica a postura e devolve a altura a que o nome deve ficar. */
export function applyPose(figure, kind, pose) {
  const { person: isPerson, height } = KINDS[kind];
  const head = figure.getObjectByName('head');
  const lying = isPerson && pose === 'deitado';
  figure.rotation.x = lying ? -Math.PI / 2 : 0;
  figure.position.set(0, lying ? 0.24 : 0, lying ? height * 0.45 : 0);
  if (head) {
    const down = pose === 'baixo';
    head.rotation.x = down ? 0.75 : 0;
    head.position.z = down ? 0.05 : 0;
  }
  return lying ? 0.5 : height;
}

export function disposeTree(root) {
  root.traverse((o) => {
    o.geometry?.dispose();
    for (const m of [].concat(o.material ?? [])) {
      m.map?.dispose();
      m.dispose();
    }
  });
}
