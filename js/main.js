import * as THREE from 'three';

const mount = document.querySelector('#stage');
const loading = document.querySelector('#loading');
const errorBox = document.querySelector('#error');

let renderer, scene, camera, tree, snow, starLight;
let lightsOn = true, snowOn = true, autoRotate = true, dragging = false;
let rotY = 0, rotX = 0, lastX = 0, lastY = 0;
let introStart = performance.now(), introDuration = 9200, introProgress = 0;
let growthParts = [], bulbs = [], ornaments = [], lightMaterials = [];
const clock = new THREE.Clock();

try { init(); } catch (err) {
  console.error(err);
  errorBox.hidden = false;
  loading.classList.add('done');
}

function init() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050914);
  scene.fog = new THREE.FogExp2(0x050914, .027);

  camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, .1, 100);
  camera.position.set(0, 4.2, 15.5);
  camera.lookAt(0, 3.35, 0);

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;
  mount.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0x9baacb, .72));
  const moon = new THREE.DirectionalLight(0xb9cbed, 1.65);
  moon.position.set(-5, 9, -4);
  moon.castShadow = true;
  scene.add(moon);
  const warm = new THREE.PointLight(0xffbd68, 38, 15);
  warm.position.set(0, 2.2, 3);
  scene.add(warm);
  const rim = new THREE.PointLight(0x4a83bf, 32, 18);
  rim.position.set(4, 5, -4);
  scene.add(rim);

  buildGround();
  buildTree();
  buildSnow();
  buildStars();
  wireControls();
  setTimeout(() => loading.classList.add('done'), 700);
  animate();
}

function buildGround() {
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(6, 80),
    new THREE.MeshStandardMaterial({ color: 0x111a28, roughness: .92, metalness: .05 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -.08;
  floor.receiveShadow = true;
  scene.add(floor);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(2.7, 5.5, 96),
    new THREE.MeshBasicMaterial({ color: 0xc6b78e, transparent: true, opacity: .12, side: THREE.DoubleSide })
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = -.065;
  scene.add(halo);
}

function makeBranch(start, end, radius, material, parent) {
  const direction = new THREE.Vector3().subVectors(end, start);
  const length = direction.length();
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * .12, radius, length, 7),
    material
  );
  mesh.position.copy(start).add(end).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addNeedleCluster(parent, origin, direction, count, length, material, seed) {
  // Individual tapered needles create the recognizable fine, feathery fir silhouette.
  const needleGeo = new THREE.ConeGeometry(.014, length, 5);
  const needleMesh = new THREE.InstancedMesh(needleGeo, material, count);
  needleMesh.castShadow = true;
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  const baseDir = direction.clone().normalize();

  for (let i = 0; i < count; i++) {
    const spread = (i / Math.max(1, count - 1) - .5) * 2.25;
    const angle = seed * 2.17 + i * 2.399;
    const outward = new THREE.Vector3(Math.cos(angle), spread * .48 - .32, Math.sin(angle));
    const dir = baseDir.clone().multiplyScalar(.36).add(outward.multiplyScalar(.9)).normalize();
    const pos = origin.clone().add(new THREE.Vector3(
      Math.cos(angle) * (i % 3) * .025,
      (i % 4) * .018,
      Math.sin(angle) * (i % 3) * .025
    ));
    dummy.position.copy(pos);
    dummy.quaternion.setFromUnitVectors(up, dir);
    dummy.scale.setScalar(.72 + ((i * 17) % 7) * .07);
    dummy.updateMatrix();
    needleMesh.setMatrixAt(i, dummy.matrix);
  }
  needleMesh.instanceMatrix.needsUpdate = true;
  parent.add(needleMesh);
}

function buildTree() {
  tree = new THREE.Group();
  scene.add(tree);

  const trunkGroup = new THREE.Group();
  tree.add(trunkGroup);
  const bark = new THREE.MeshStandardMaterial({ color: 0x513321, roughness: .96 });
  // A single continuous tapered trunk runs from the ground almost to the crown.
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.055, .34, 7.12, 16), bark);
  trunk.position.y = 3.53;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  trunkGroup.add(trunk);
  // Small bark ridges add a more organic silhouette without making the trunk noisy.
  for (let i = 0; i < 7; i++) {
    const ridge = new THREE.Mesh(
      new THREE.CylinderGeometry(.012, .035, 6.65 - i * .16, 5),
      new THREE.MeshStandardMaterial({ color: i % 2 ? 0x68442b : 0x3f2a1d, roughness: 1 })
    );
    ridge.position.set(Math.cos(i * 2.4) * .075, 3.5, Math.sin(i * 2.4) * .075);
    ridge.rotation.z = (i - 3) * .006;
    trunkGroup.add(ridge);
  }
  growthParts.push({ object: trunkGroup, start: .02, end: .38, mode: 'scale' });

  const branchMat = new THREE.MeshStandardMaterial({ color: 0x493d29, roughness: .92 });
  const needleMats = [
    new THREE.MeshStandardMaterial({ color: 0x123b2b, roughness: .88 }),
    new THREE.MeshStandardMaterial({ color: 0x1b5037, roughness: .84 }),
    new THREE.MeshStandardMaterial({ color: 0x285d40, roughness: .86 }),
    new THREE.MeshStandardMaterial({ color: 0x356b49, roughness: .9 })
  ];

  // Dense, overlapping whorls of natural fir boughs.
  // More tiers and more radial branches create a full Christmas-tree silhouette.
  const layers = 19;
  for (let layer = 0; layer < layers; layer++) {
    const tierT = layer / (layers - 1);
    const y = 1.02 + tierT * 5.95;
    const radius = 2.55 * Math.pow(1 - tierT, .82) + .045;
    const branchGroup = new THREE.Group();
    tree.add(branchGroup);

    const branchCount = 13 + (layer % 3);
    for (let b = 0; b < branchCount; b++) {
      const a = (b / branchCount) * Math.PI * 2 + layer * .235;
      const jitter = .92 + .08 * Math.sin(b * 4.7 + layer * 1.8);
      const len = radius * jitter;
      const root = new THREE.Vector3(Math.cos(a) * .105, y, Math.sin(a) * .105);
      const tip = new THREE.Vector3(Math.cos(a) * len, y - (.30 + (1 - tierT) * .18), Math.sin(a) * len);

      // Main bough tapers outward and slightly downward like a real fir branch.
      makeBranch(root, tip, .068 * (1 - tierT * .52), branchMat, branchGroup);

      // Several side shoots grow from each bough, alternating around its axis.
      const sideCount = 6;
      for (let s = 0; s < sideCount; s++) {
        const q = .22 + s * .115;
        const p = root.clone().lerp(tip, q);
        const side = s % 2 === 0 ? 1 : -1;
        const shootAngle = a + side * (.38 + (s % 3) * .13);
        const shootLen = len * (.19 + (s % 3) * .025);
        const shootTip = p.clone().add(new THREE.Vector3(
          Math.cos(shootAngle) * shootLen,
          .055 + (s % 2) * .025,
          Math.sin(shootAngle) * shootLen
        ));
        makeBranch(p, shootTip, .021 * (1 - tierT * .35), branchMat, branchGroup);

        // Fine needle sprays along the side shoots, not just at their tips.
        for (let n = 0; n < 3; n++) {
          const np = p.clone().lerp(shootTip, .28 + n * .27);
          addNeedleCluster(
            branchGroup, np,
            new THREE.Vector3(Math.cos(shootAngle), .22, Math.sin(shootAngle)),
            24, .22 + (1 - tierT) * .12,
            needleMats[(layer + s + n) % needleMats.length],
            layer * 97 + b * 11 + s * 3 + n
          );
        }
        addNeedleCluster(
          branchGroup, shootTip,
          new THREE.Vector3(Math.cos(shootAngle), .12, Math.sin(shootAngle)),
          30, .27 + (1 - tierT) * .13,
          needleMats[(layer + s + 1) % needleMats.length],
          layer * 131 + b * 13 + s
        );
      }

      // Dense sprays around the outer end soften the branch tips into a continuous bough.
      addNeedleCluster(
        branchGroup, tip,
        new THREE.Vector3(Math.cos(a), -.12, Math.sin(a)),
        42, .31 + (1 - tierT) * .13,
        needleMats[(layer + b) % needleMats.length],
        layer * 173 + b
      );
    }
    growthParts.push({ object: branchGroup, start: .18 + tierT * .22, end: .76 + tierT * .15, mode: 'scale' });
  }

  // Fine luminous particles remain as a subtle magical finish, not the tree's main structure.
  const count = 4200;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const c1 = new THREE.Color(0x8da77b), c2 = new THREE.Color(0xe0c98e);
  for (let i = 0; i < count; i++) {
    const t = Math.random();
    const y = .9 + t * 6.25;
    const r = 2.2 * Math.pow(1 - t, .86) * (.72 + Math.random() * .28);
    const a = Math.random() * Math.PI * 2;
    positions.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
    const c = Math.random() > .9 ? c2 : c1;
    colors.set([c.r, c.g, c.b], i * 3);
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  particleGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const particleMat = new THREE.PointsMaterial({ size: .028, vertexColors: true, transparent: true, opacity: .42, depthWrite: false });
  const particles = new THREE.Points(particleGeo, particleMat);
  tree.add(particles);
  growthParts.push({ object: particles, start: .55, end: .83, mode: 'fade' });

  buildLightString();
  buildOrnaments();
  buildTopper();
  buildGifts();
}

function buildLightString() {
  const points = [];
  const turns = 10.8, steps = 800;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = 1.18 + t * 5.72;
    const r = 2.28 * Math.pow(1 - t, .86) + .08;
    const a = t * Math.PI * 2 * turns;
    points.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  const wire = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color: 0xb99a5e, transparent: true, opacity: .58 })
  );
  tree.add(wire);

  const palette = [0xffc76b, 0xffe4a1, 0xffa94f, 0xffd58a];
  for (let i = 0; i < 190; i++) {
    const t = .025 + (i / 190) * .95;
    const y = 1.18 + t * 5.72;
    const r = 2.28 * Math.pow(1 - t, .86) + .085;
    const a = t * Math.PI * 2 * turns;
    const color = palette[i % palette.length];
    const mat = new THREE.MeshStandardMaterial({
      color, emissive: color, emissiveIntensity: 2.2, roughness: .22,
      transparent: true
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.035 + (i % 3) * .006, 10, 8), mat);
    bulb.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    tree.add(bulb);
    bulbs.push(bulb);
    lightMaterials.push(mat);
  }
}

function buildOrnaments() {
  const palette = [0x9d2639, 0xc59a4e, 0x1d7770, 0x7650a3, 0xe8ddc6];
  for (let i = 0; i < 42; i++) {
    const t = .13 + Math.random() * .77;
    const y = 1.28 + t * 5.55;
    const r = 2.22 * Math.pow(1 - t, .85);
    const a = Math.random() * Math.PI * 2;
    const rr = r * (.86 + Math.random() * .12);
    const color = palette[i % palette.length];
    const mat = new THREE.MeshStandardMaterial({ color, metalness: .72, roughness: .2, emissive: color, emissiveIntensity: .12 });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(.075 + Math.random() * .035, 16, 12), mat);
    ball.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
    ball.castShadow = true;
    tree.add(ball);
    ornaments.push(ball);
    growthParts.push({ object: ball, start: .68 + t * .08, end: .88 + t * .08, mode: 'pop' });
  }
}

function buildTopper() {
  const group = new THREE.Group();
  group.position.set(0, 7.42, 0);
  tree.add(group);

  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + i * Math.PI / 5;
    const r = i % 2 === 0 ? .39 : .17;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  const star = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: .09, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: .035, bevelThickness: .035 }),
    new THREE.MeshStandardMaterial({ color: 0xffd77d, emissive: 0xffad35, emissiveIntensity: 3, metalness: .55, roughness: .2 })
  );
  group.add(star);
  starLight = new THREE.PointLight(0xffd17b, 60, 9);
  starLight.position.set(0, 7.55, 0);
  tree.add(starLight);

  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: 0xffd18a, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  glow.position.set(0, 7.5, 0);
  glow.scale.set(2.5, 2.5, 1);
  tree.add(glow);
  growthParts.push({ object: group, start: .82, end: .94, mode: 'pop' });
  growthParts.push({ object: glow, start: .82, end: .94, mode: 'fade' });
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,250,220,1)');
  g.addColorStop(.16, 'rgba(255,210,130,.7)');
  g.addColorStop(1, 'rgba(255,170,60,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function buildGifts() {
  const colors = [0x8c1d35, 0x174d43, 0xb28b4d, 0x263d70, 0x6e274f];
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const r = .78 + Math.random() * .55;
    const w = .42 + Math.random() * .28;
    const h = .38 + Math.random() * .25;
    const g = new THREE.Group();
    g.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    g.rotation.y = -a;

    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: .38, metalness: .15 }));
    box.position.y = h / 2;
    box.castShadow = true;
    g.add(box);

    const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xe6c77e, metalness: .65, roughness: .24 });
    const ribbon1 = new THREE.Mesh(new THREE.BoxGeometry(w + .02, .035, .07), ribbonMat);
    ribbon1.position.y = h + .018;
    g.add(ribbon1);
    const ribbon2 = new THREE.Mesh(new THREE.BoxGeometry(.07, .035, w + .02), ribbonMat);
    ribbon2.position.y = h + .018;
    g.add(ribbon2);

    const bow = new THREE.Group();
    for (const side of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(.09, .025, 6, 12, Math.PI * 1.55), ribbonMat);
      loop.rotation.z = side * .55;
      loop.position.set(side * .07, h + .09, 0);
      bow.add(loop);
    }
    g.add(bow);
    tree.add(g);
    growthParts.push({ object: g, start: .86, end: .98, mode: 'pop' });
  }
}

function buildSnow() {
  const count = 1250;
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - .5) * 17;
    positions[i * 3 + 1] = Math.random() * 12;
    positions[i * 3 + 2] = (Math.random() - .5) * 13;
    speeds[i] = .35 + Math.random() * 1.1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  snow = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xe5efff, size: .035, transparent: true, opacity: .8 }));
  snow.userData.speeds = speeds;
  scene.add(snow);
}

function buildStars() {
  const arr = [];
  for (let i = 0; i < 350; i++) arr.push((Math.random() - .5) * 34, Math.random() * 18 - 1, -7 - Math.random() * 14);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xb9c9e8, size: .018, transparent: true, opacity: .7 })));
}

function smooth(t) { return t * t * (3 - 2 * t); }

function applyGrowth(progress) {
  for (const part of growthParts) {
    const local = THREE.MathUtils.clamp((progress - part.start) / (part.end - part.start), 0, 1);
    const p = smooth(local);
    if (part.mode === 'scale') {
      part.object.scale.set(.001 + .999 * p, .001 + .999 * p, .001 + .999 * p);
    } else if (part.mode === 'fade') {
      part.object.material.transparent = true;
      part.object.material.opacity = p;
    } else if (part.mode === 'pop') {
      const s = .001 + p * (1.04 - .04 * p);
      part.object.scale.setScalar(s);
    }
  }
  bulbs.forEach((b, i) => { b.visible = lightsOn && progress > .58; });
  ornaments.forEach(o => { o.visible = progress > .7; });
  if (starLight) starLight.intensity = progress > .84 ? (lightsOn ? 60 : 9) : 0;
}

function wireControls() {
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', e => {
    dragging = true; lastX = e.clientX; lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!dragging) return;
    rotY += (e.clientX - lastX) * .008;
    rotX = THREE.MathUtils.clamp(rotX + (e.clientY - lastY) * .003, -.2, .2);
    lastX = e.clientX; lastY = e.clientY;
  });
  canvas.addEventListener('pointerup', () => dragging = false);
  canvas.addEventListener('pointercancel', () => dragging = false);
  canvas.addEventListener('wheel', e => {
    camera.position.z = THREE.MathUtils.clamp(camera.position.z + e.deltaY * .009, 9, 19);
  }, { passive: true });

  document.querySelector('#soundless').onclick = e => {
    lightsOn = !lightsOn;
    bulbs.forEach(b => b.visible = lightsOn && introProgress > .58);
    lightMaterials.forEach(m => m.emissiveIntensity = lightsOn ? 2.2 : .08);
    if (starLight) starLight.intensity = lightsOn && introProgress > .84 ? 60 : 0;
    e.currentTarget.classList.toggle('active', lightsOn);
  };
  document.querySelector('#snow-toggle').onclick = e => {
    snowOn = !snowOn; snow.visible = snowOn;
    e.currentTarget.classList.toggle('active', snowOn);
  };
  document.querySelector('#auto-toggle').onclick = e => {
    autoRotate = !autoRotate;
    e.currentTarget.classList.toggle('active', autoRotate);
  };
  document.querySelector('#replay').onclick = () => {
    introStart = performance.now();
    introProgress = 0;
    camera.position.set(0, 4.2, 15.5);
    camera.lookAt(0, 3.35, 0);
  };
  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
  });
}

function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  introProgress = THREE.MathUtils.clamp((performance.now() - introStart) / introDuration, 0, 1);
  applyGrowth(introProgress);

  if (autoRotate && !dragging) rotY += .00135;
  tree.rotation.y = rotY;
  tree.rotation.x = rotX;

  // Subtle independent flicker: warm, gentle and never strobing.
  lightMaterials.forEach((m, i) => {
    const pulse = .5 + .5 * Math.sin(t * 2.2 + i * 1.71);
    m.emissiveIntensity = lightsOn ? 1.45 + pulse * 1.15 : .06;
  });

  if (snowOn) {
    const p = snow.geometry.attributes.position;
    const speeds = snow.userData.speeds;
    for (let i = 0; i < speeds.length; i++) {
      let y = p.getY(i) - speeds[i] * .012;
      if (y < -.2) y = 12;
      p.setY(i, y);
      p.setX(i, p.getX(i) + Math.sin(t + i) * .0012);
    }
    p.needsUpdate = true;
  }
  renderer.render(scene, camera);
}
