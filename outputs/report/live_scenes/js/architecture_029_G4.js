export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (p || scene).add(o); return o; };
  const M = (c, r = 0.9, mt = 0.1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt });
  const ground = add(new THREE.PlaneGeometry(120, 120), M(0x6b6f75, 0.95), 0, 0, 0);
  ground.rotation.x = -Math.PI / 2; ground.userData.isGround = true;

  const amphitheater = new THREE.Group(); amphitheater.userData.isGround = true; scene.add(amphitheater);
  const stageR = 6, tierR = [10, 12, 14, 16, 18], stairA = [-Math.PI/4, 0, Math.PI/4];
  const stage = add(new THREE.CylinderGeometry(stageR, stageR, 1.2, 16), M(0x5a5f66, 0.9, 0.05), 0, 0.6, 0, amphitheater);
  const seatMat = M(0x8a8f96, 0.95, 0.05);
  for (let i = 0; i < 5; i++) {
    const r = tierR[i];
    add(new THREE.CylinderGeometry(r, r, 0.5, 16), seatMat, 0, 0.25, 0, amphitheater);
    add(new THREE.CylinderGeometry(r, r, 0.5, 16), seatMat, 0, 0.75, 0, amphitheater);
    add(new THREE.CylinderGeometry(r, r, 0.5, 16), seatMat, 0, 1.25, 0, amphitheater);
    add(new THREE.CylinderGeometry(r, r, 0.5, 16), seatMat, 0, 1.75, 0, amphitheater);
    add(new THREE.CylinderGeometry(r, r, 0.5, 16), seatMat, 0, 2.25, 0, amphitheater);
  }
  for (const a of stairA) {
    const s = add(new THREE.BoxGeometry(0.5, 0.5, 4), M(0x3a3f46, 0.9, 0.05), Math.cos(a) * 10, 0.25, Math.sin(a) * 10, amphitheater);
    s.rotation.z = -a;
  }

  const shell = new THREE.Group(); shell.userData.floating = true; amphitheater.add(shell);
  const ribMat = M(0x8a8f96, 0.95, 0.05);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    add(new THREE.BoxGeometry(1.6, 1.6, 1.6), ribMat, Math.cos(a) * 9.5, 0.8, Math.sin(a) * 9.5, shell);
  }
  add(new THREE.CylinderGeometry(9.5, 9.5, 0.5, 12), ribMat, 0, 0.25, 0, shell);
  add(new THREE.CylinderGeometry(9.5, 9.5, 0.5, 12), ribMat, 0, 1.75, 0, shell);

  const masts = new THREE.Group(); masts.userData.floating = true; amphitheater.add(masts);
  const mastMat = M(0x141618, 0.3, 0.9);
  for (const s of [-1, 1]) {
    const m = add(new THREE.CylinderGeometry(0.35, 0.35, 14, 8), mastMat, s * 11, 7, 0, masts);
    m.rotation.z = s * 0.12;
    const head = add(new THREE.CylinderGeometry(0.5, 0.5, 1.2, 8), M(0x141618, 0.3, 0.9), s * 11, 15.2, 0, masts);
    head.rotation.z = s * 0.12;
  }

  const spot = new THREE.SpotLight(0xffb060, 1.2, 30, 0.5, 0.4);
  spot.position.set(11, 15, 0); spot.target.position.set(0, 0, 0);
  spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); scene.add(spot); scene.add(spot.target);
  const spot2 = new THREE.SpotLight(0xffb060, 1.2, 30, 0.5, 0.4);
  spot2.position.set(-11, 15, 0); spot2.target.position.set(0, 0, 0);
  spot2.castShadow = true; spot2.shadow.mapSize.set(1024, 1024); scene.add(spot2); scene.add(spot2.target);

  scene.background = new THREE.Color(0x2a2f36);
  scene.add(new THREE.HemisphereLight(0xffd9a0, 0x3a4046, 0.6));
  const key = new THREE.DirectionalLight(0xffd9a0, 1.1);
  key.position.set(14, 22, 10); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -22; key.shadow.camera.right = 22; key.shadow.camera.top = 22; key.shadow.camera.bottom = -22;
  scene.add(key);

  camera.position.set(22, 16, 26); camera.lookAt(0, 4, 0); controls.target.set(0, 4, 0); controls.update();

  ui.addToggle('Stage Spotlights', true, (on) => { spot.intensity = on ? 1.2 : 0; spot2.intensity = on ? 1.2 : 0; });
  ui.addSlider('Canopy Rib Pitch', -12, 12, 0, 2, (v) => { shell.rotation.y = v * Math.PI / 180; });
  ui.addButton('Stage View / Audience View', () => {
    camera.position.set(ui.getValue('Stage View / Audience View') ? 22 : 14, ui.getValue('Stage View / Audience View') ? 16 : 8, ui.getValue('Stage View / Audience View') ? 26 : 10);
    camera.lookAt(ui.getValue('Stage View / Audience View') ? 0 : 0, ui.getValue('Stage View / Audience View') ? 4 : 0, ui.getValue('Stage View / Audience View') ? 0 : 0);
    controls.target.set(ui.getValue('Stage View / Audience View') ? 0 : 0, ui.getValue('Stage View / Audience View') ? 4 : 0, ui.getValue('Stage View / Audience View') ? 0 : 0);
    controls.update();
  });
  return { update() {} };
}