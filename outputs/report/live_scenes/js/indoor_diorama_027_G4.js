export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, CylinderGeometry, SphereGeometry, ConeGeometry, MeshStandardMaterial, Mesh, Group, Color, Vector3 } = THREE;
  const add = (g, m, x, y, z, p) => { const o = new Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (p || scene).add(o); return o; };
  const felt = new MeshStandardMaterial({ color: 0x0a6a2a, roughness: 0.35 });
  const wood = new MeshStandardMaterial({ color: 0x5a2a14, roughness: 0.6 });
  const brass = new MeshStandardMaterial({ color: 0xb08d3a, metalness: 0.9, roughness: 0.25 });
  const glass = new MeshStandardMaterial({ color: 0x1e8f3a, metalness: 0.1, roughness: 0.15, transparent: true, opacity: 0.9 });

  scene.background = new Color(0x0a0a10);
  scene.add(new THREE.HemisphereLight(0x8899bb, 0x111122, 0.55));
  const key = new THREE.DirectionalLight(0xffd9a0, 1.6);
  key.position.set(3, 6, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -4; key.shadow.camera.right = 4; key.shadow.camera.top = 4; key.shadow.camera.bottom = -4;
  scene.add(key);

  const table = new Group(); table.userData.isGround = true; scene.add(table);
  add(new BoxGeometry(2.6, 0.06, 2.6), felt, 0, 0.03, 0, table);
  add(new BoxGeometry(2.6, 0.05, 2.6), wood, 0, 0.06, 0, table);
  add(new BoxGeometry(2.6, 0.05, 0.05), wood, 0, 0.06, 0.95, table);
  add(new BoxGeometry(2.6, 0.05, 0.05), wood, 0, 0.06, -0.95, table);
  add(new BoxGeometry(0.05, 0.05, 2.6), wood, -1.15, 0.06, 0, table);
  add(new BoxGeometry(0.05, 0.05, 2.6), wood, 1.15, 0.06, 0, table);
  const pockets = [];
  const pocketMat = new MeshStandardMaterial({ color: 0x111111, roughness: 0.4 });
  [[-1.15, -1.15], [1.15, -1.15], [-1.15, 1.15], [1.15, 1.15], [-1.15, 0], [1.15, 0]].forEach(([x, z]) => {
    const p = add(new CylinderGeometry(0.05, 0.05, 0.09, 12), pocketMat, x, 0.03, z, table);
    pockets.push(p);
  });
  const legGeo = new CylinderGeometry(0.06, 0.09, 0.75, 10);
  [[-1.15, -1.15], [1.15, -1.15], [-1.15, 1.15], [1.15, 1.15]].forEach(([x, z]) => {
    add(legGeo, wood, x, 0.375, z, table);
  });

  const rack = new Group(); rack.position.set(0, 0.06, -1.6); scene.add(rack);
  add(new BoxGeometry(0.9, 0.9, 0.12), wood, 0, 0.45, 0, rack);
  add(new BoxGeometry(0.9, 0.06, 0.12), wood, 0, 0.93, 0, rack);
  add(new BoxGeometry(0.06, 0.9, 0.12), wood, -0.42, 0.45, 0, rack);
  add(new BoxGeometry(0.06, 0.9, 0.12), wood, 0.42, 0.45, 0, rack);
  const cueGeo = new CylinderGeometry(0.025, 0.025, 1.1, 8);
  const cueMats = [0x8a5a2a, 0x7a4a22, 0x6a3a18, 0x5a2a12];
  const cues = [];
  for (let i = 0; i < 4; i++) {
    const c = add(cueGeo, cueMats[i], 0.15 * (i % 2 ? -1 : 1), 0.55, 0.06, rack);
    c.rotation.z = Math.PI / 2; cues.push(c);
  }
  const chalk = add(new BoxGeometry(0.12, 0.05, 0.12), new MeshStandardMaterial({ color: 0xd9d9d9 }), 0, 0.96, 0.06, rack);

  const balls = [];
  const ballMats = [0xffffff, 0x0d0d0d, 0x0a2a5a, 0x2a0a0a, 0x0a5a2a, 0x5a2a0a, 0x2a5a0a, 0x0a0a5a, 0x8a2a0a, 0x2a8a0a, 0x8a0a2a, 0x0a8a2a, 0x2a0a8a, 0x8a2a8a, 0x2a8a8a, 0x8a8a2a];
  const ballGeo = new SphereGeometry(0.05, 12, 12);
  for (let i = 0; i < 16; i++) {
    const b = add(ballGeo, ballMats[i], 0, 0.05, 0, table);
    b.userData.idx = i; balls.push(b);
  }

  const lamp = new Group(); lamp.userData.floating = true; lamp.position.set(0, 0.9, -1.6); scene.add(lamp);
  add(new CylinderGeometry(0.05, 0.05, 0.9, 8), brass, 0, 0.45, 0, lamp);
  const shadeGeo = new ConeGeometry(0.12, 0.18, 10);
  const shades = [];
  for (let i = 0; i < 3; i++) {
    const s = add(shadeGeo, glass, 0.12 * (i % 2 ? -1 : 1), 0.9, 0.06, lamp);
    s.rotation.y = i * Math.PI / 3; shades.push(s);
  }

  const spot = new THREE.SpotLight(0xffd9a0, 2.2, 6, 0.5, 0.4, 1.2);
  spot.position.set(0, 1.6, -1.6); spot.target.position.set(0, 0.06, 0); scene.add(spot); scene.add(spot.target);

  camera.position.set(3.2, 2.4, 3.6); camera.lookAt(0, 0.3, 0);
  controls.target.set(0, 0.3, 0); controls.update();

  let scatter = true;
  ui.addButton('Break Rack Formation', () => {
    scatter = true;
    const r = 0.55, cx = 0, cz = 0;
    balls.forEach((b, i) => {
      const a = i * 0.35, d = r * (i < 10 ? 0.95 : 0.9);
      b.position.set(Math.cos(a) * d, 0.05, Math.sin(a) * d);
    });
  });
  ui.addToggle('Three-Shade Lamp', true, v => {
    lamp.visible = v;
    spot.intensity = v ? 2.2 : 0;
    shades.forEach(s => s.material.opacity = v ? 0.9 : 0.1);
  });
  ui.addSlider('Cue Aim Angle', -35, 35, 0, 5, v => {
    cues[0].rotation.x = -v * Math.PI / 180;
  });

  return { update(dt, t) {
    if (scatter) {
      const r = 0.55, cx = 0, cz = 0;
      balls.forEach((b, i) => {
        const a = i * 0.35, d = r * (i < 10 ? 0.95 : 0.9);
        b.position.set(Math.cos(a) * d, 0.05, Math.sin(a) * d);
      });
      scatter = false;
    }
    cues[0].rotation.x = -ui.value * Math.PI / 180;
  } };
}