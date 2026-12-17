export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, CylinderGeometry, SphereGeometry, MeshStandardMaterial, Mesh, Group, Line, LineBasicMaterial, Color, Vector3 } = THREE;
  const add = (geo, mat, x, y, z, parent) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; (parent || scene).add(m); return m; };
  const steel = new MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.9, roughness: 0.25 });
  const alu = new MeshStandardMaterial({ color: 0xb8bcc0, metalness: 0.95, roughness: 0.15 });
  const dark = new MeshStandardMaterial({ color: 0x141618, metalness: 0.6, roughness: 0.35 });

  scene.background = new Color(0x0a0c10);
  scene.add(new THREE.HemisphereLight(0x334455, 0x111118, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(6, 9, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -6; key.shadow.camera.right = 6; key.shadow.camera.top = 6; key.shadow.camera.bottom = -6;
  scene.add(key);

  const table = new Group(); scene.add(table);
  add(new BoxGeometry(6.2, 0.12, 6.2), steel, 0, 0.06, 0, table);
  add(new BoxGeometry(5.6, 0.06, 5.6), steel, 0, 0.14, 0, table);
  for (let i = 0; i < 4; i++) {
    const r = i % 2, s = Math.floor(i / 2);
    add(new CylinderGeometry(0.09, 0.09, 0.55, 12), steel, r * 2.5, 0.275, s * 2.5, table);
    add(new CylinderGeometry(0.16, 0.16, 0.04, 12), steel, r * 2.5, 0.55, s * 2.5, table);
  }

  const laser = new Group(); laser.position.set(-1.6, 0.14, 0.9); table.add(laser);
  add(new BoxGeometry(0.5, 0.18, 0.5), alu, 0, 0.24, 0, laser);
  add(new BoxGeometry(0.42, 0.06, 0.42), dark, 0, 0.36, 0, laser);
  const beam = new Line(new THREE.BufferGeometry().setFromPoints([new Vector3(0, 0.36, 0.42), new Vector3(0, 0.36, 3.2)]), new LineBasicMaterial({ color: 0x00ff44, linewidth: 2 }));
  beam.position.set(0, 0.36, 0.42); laser.add(beam);

  const splitter = new Group(); splitter.position.set(1.6, 0.14, 0.9); table.add(splitter);
  add(new BoxGeometry(0.5, 0.18, 0.5), alu, 0, 0.24, 0, splitter);
  add(new BoxGeometry(0.42, 0.06, 0.42), dark, 0, 0.36, 0, splitter);
  const split = new Line(new THREE.BufferGeometry().setFromPoints([new Vector3(0, 0.36, 0.42), new Vector3(0, 0.36, 3.2)]), new LineBasicMaterial({ color: 0xff0044, linewidth: 2 }));
  split.position.set(0, 0.36, 0.42); splitter.add(split);

  const mirror1 = new Group(); mirror1.position.set(-1.6, 0.14, -1.6); table.add(mirror1);
  add(new BoxGeometry(0.5, 0.18, 0.5), alu, 0, 0.24, 0, mirror1);
  add(new BoxGeometry(0.42, 0.06, 0.42), dark, 0, 0.36, 0, mirror1);
  const m1 = new Line(new THREE.BufferGeometry().setFromPoints([new Vector3(0, 0.36, 0.42), new Vector3(0, 0.36, 3.2)]), new LineBasicMaterial({ color: 0x00ff44, linewidth: 2 }));
  m1.position.set(0, 0.36, 0.42); mirror1.add(m1);

  const mirror2 = new Group(); mirror2.position.set(1.6, 0.14, -1.6); table.add(mirror2);
  add(new BoxGeometry(0.5, 0.18, 0.5), alu, 0, 0.24, 0, mirror2);
  add(new BoxGeometry(0.42, 0.06, 0.42), dark, 0, 0.36, 0, mirror2);
  const m2 = new Line(new THREE.BufferGeometry().setFromPoints([new Vector3(0, 0.36, 0.42), new Vector3(0, 0.36, 3.2)]), new LineBasicMaterial({ color: 0xff0044, linewidth: 2 }));
  m2.position.set(0, 0.36, 0.42); mirror2.add(m2);

  const target = new Group(); target.position.set(0, 0.14, 3.2); table.add(target);
  add(new BoxGeometry(1.6, 0.06, 1.6), dark, 0, 0.09, 0, target);
  const bull = new SphereGeometry(0.14, 20, 16);
  const spot = new Mesh(bull, new MeshStandardMaterial({ color: 0x00ff44, emissive: 0x00ff44, emissiveIntensity: 2.2, metalness: 0.1, roughness: 0.3 }));
  spot.position.set(0, 0.09, 0); target.add(spot);

  const colors = [0x00ff44, 0xff0044, 0x00ffff];
  let idx = 0;
  const apply = () => {
    const c = colors[idx];
    beam.material.color.set(c); split.material.color.set(c); m1.material.color.set(c); m2.material.color.set(c);
    spot.material.color.set(c); spot.material.emissive.set(c);
  };
  apply();

  ui.addSlider('Mirror 2 Micro-Tilt', -15, 15, 0, 1, (v) => { mirror2.rotation.x = v * Math.PI / 180; });
  ui.addButton('Switch Wavelength', () => { idx = (idx + 1) % 3; apply(); });
  ui.addToggle('Cleanroom Work Lights', false, (v) => { key.intensity = v ? 2.2 : 1.1; scene.background.set(v ? 0x1a1c22 : 0x0a0c10); });

  camera.position.set(5.5, 4.2, 6.5); camera.lookAt(0, 0.6, 1.2);
  controls.target.set(0, 0.6, 1.2); controls.update();
  return { update() {} };
}