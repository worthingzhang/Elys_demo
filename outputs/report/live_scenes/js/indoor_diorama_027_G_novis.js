export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, CylinderGeometry, SphereGeometry, ConeGeometry, MeshStandardMaterial, Mesh, Group, Color } = THREE;
  const add = (g, m, x, y, z, p) => { const o = new Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (p || scene).add(o); return o; };
  const felt = new MeshStandardMaterial({ color: 0x0d5a2a, roughness: 0.35, metalness: 0.05 });
  const wood = new MeshStandardMaterial({ color: 0x6b3a1a, roughness: 0.6 });
  const brass = new MeshStandardMaterial({ color: 0xc9a027, metalness: 0.9, roughness: 0.25 });
  const glass = new MeshStandardMaterial({ color: 0x1f8a3a, transparent: true, opacity: 0.85, roughness: 0.15, metalness: 0.1 });

  scene.background = new Color(0x14100a);
  const floor = add(new BoxGeometry(12, 0.12, 12), new MeshStandardMaterial({ color: 0x3a2010, roughness: 0.95 }), 0, -0.06, 0);
  floor.userData.isGround = true;

  const table = new Group(); table.position.y = 0; scene.add(table);
  add(new BoxGeometry(2.7, 0.06, 2.7), felt, 0, 0.06, 0, table);
  add(new BoxGeometry(2.7, 0.05, 2.7), new MeshStandardMaterial({ color: 0x1a2a10, roughness: 0.4 }), 0, 0.03, 0, table);
  const legGeo = new CylinderGeometry(0.09, 0.14, 0.55, 10);
  [[-1.15, -1.15], [1.15, -1.15], [-1.15, 1.15], [1.15, 1.15]].forEach(([x, z]) => add(legGeo, wood, x, 0.275, z, table));
  const pocketGeo = new CylinderGeometry(0.06, 0.06, 0.09, 12);
  [[-1.15, -1.15], [1.15, -1.15], [-1.15, 1.15], [1.15, 1.15], [-1.15, 0], [1.15, 0]].forEach(([x, z]) => add(pocketGeo, new MeshStandardMaterial({ color: 0x101010, roughness: 0.5 }), x, 0.06, z, table));

  const rack = new Group(); rack.position.set(0, 0, -1.6); scene.add(rack);
  add(new BoxGeometry(0.9, 1.1, 0.12), wood, 0, 0.55, 0, rack);
  add(new BoxGeometry(0.9, 0.06, 0.12), new MeshStandardMaterial({ color: 0x2a1a0a, roughness: 0.5 }), 0, 0.03, 0, rack);
  add(new BoxGeometry(0.06, 0.06, 0.12), new MeshStandardMaterial({ color: 0x2a1a0a, roughness: 0.5 }), -0.35, 0.03, 0, rack);
  add(new BoxGeometry(0.06, 0.06, 0.12), new MeshStandardMaterial({ color: 0x2a1a0a, roughness: 0.5 }), 0.35, 0.03, 0, rack);
  const cueGeo = new CylinderGeometry(0.035, 0.035, 0.9, 10);
  const cueMats = [0xd8b06a, 0xb08a4a, 0x8a602a, 0x603a0a];
  for (let i = 0; i < 4; i++) {
    const c = add(cueGeo, new MeshStandardMaterial({ color: cueMats[i], metalness: 0.6, roughness: 0.35 }), -0.35 + i * 0.22, 0.45, 0, rack);
    c.rotation.z = Math.PI / 2;
  }

  const balls = [];
  const ballGeo = new SphereGeometry(0.05, 12, 12);
  const ballMats = [0xc9a027, 0x8a5a1a, 0x4a2a0a, 0x2a1a0a, 0x1a2a3a, 0x0a3a2a, 0x3a1a0a, 0x1a0a3a, 0x0a3a1a, 0x3a0a1a, 0x1a3a0a, 0x0a1a3a, 0x2a0a3a, 0x3a2a0a, 0x0a2a3a, 0xffffff];
  for (let i = 0; i < 16; i++) {
    const b = add(ballGeo, new MeshStandardMaterial({ color: ballMats[i], metalness: 0.7, roughness: 0.25 }), 0, 0.06, 0, table);
    b.position.y = 0.06 + 0.05; balls.push(b);
  }

  const lamp = new Group(); lamp.userData.floating = true; lamp.position.set(0, 0.9, 0); scene.add(lamp);
  add(new CylinderGeometry(0.035, 0.035, 0.5, 10), brass, 0, 0.25, 0, lamp);
  const shadeGeo = new ConeGeometry(0.14, 0.18, 12);
  const shadeMats = [glass, new MeshStandardMaterial({ color: 0x2f7a3a, transparent: true, opacity: 0.75, roughness: 0.2 }), glass];
  for (let i = 0; i < 3; i++) {
    const s = add(shadeGeo, shadeMats[i], 0.12 * Math.cos(i * Math.PI / 3), 0.09, 0.12 * Math.sin(i * Math.PI / 3), lamp);
    s.rotation.z = i * Math.PI / 3;
  }

  const spot = new THREE.SpotLight(0xffd9a0, 2.2, 4, 0.5, 0.4, 1.2);
  spot.position.set(0, 1.6, 0.6); spot.target.position.set(0, 0.4, 0); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); scene.add(spot); scene.add(spot.target);
  const hemi = new THREE.HemisphereLight(0x88aaff, 0x221100, 0.55); scene.add(hemi);
  const fill = new THREE.DirectionalLight(0x88aaff, 0.6); fill.position.set(3, 5, 4); scene.add(fill);

  camera.position.set(3.2, 2.6, 4.2); camera.lookAt(0, 0.5, 0); controls.target.set(0, 0.5, 0); controls.update();

  ui.addButton('Break Rack Formation', () => {
    const r = 0.05, h = 0.05;
    balls.forEach((b, i) => {
      const a = i * Math.PI / 8 + Math.random() * 0.4, d = 0.5 + Math.random() * 0.3;
      b.position.set(Math.cos(a) * d, 0.06 + r, Math.sin(a) * d);
    });
  });
  ui.addToggle('Three-Shade Lamp', true, v => {
    spot.intensity = v ? 2.2 : 0;
    shadeMats.forEach(m => m.opacity = v ? 0.85 : 0.15);
  });
  ui.addSlider('Cue Aim Angle', -35, 35, 0, 5, v => {
    const a = v * Math.PI / 180;
    rack.children[3].rotation.z = a;
  });
  return { update() {} };
}