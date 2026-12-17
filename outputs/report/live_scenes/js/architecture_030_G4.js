export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const rock = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.95, metalness: 0.1 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x2b2f33, roughness: 0.35, metalness: 0.9 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x00e0ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, roughness: 0.15, metalness: 0.1 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.5 });
  const amber = new THREE.MeshStandardMaterial({ color: 0xffb040, emissive: 0xff8800, emissiveIntensity: 1.2 });

  scene.background = new THREE.Color(0x0a1020);
  scene.add(new THREE.HemisphereLight(0xffd9a0, 0x2a2a30, 0.7));
  const sun = new THREE.DirectionalLight(0xffb060, 1.6);
  sun.position.set(16, 24, 12); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -30; sun.shadow.camera.right = 30; sun.shadow.camera.top = 30; sun.shadow.camera.bottom = -30;
  scene.add(sun);

  // Grounded cliff massif (layered stratified)
  const cliff = new THREE.Group(); cliff.userData.isGround = true; scene.add(cliff);
  for (let i = 0; i < 5; i++) {
    const r = 12 - i * 1.5, h = 2.2 - i * 0.35;
    add(new THREE.BoxGeometry(r * 2, h, r * 2), rock, 0, h / 2, 0, cliff);
  }
  add(new THREE.BoxGeometry(24, 1.6, 16), rock, 0, 11.3, 0, cliff);

  // Twin concrete piers flush on upper ledge
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x8a8f95, roughness: 0.9, metalness: 0.2 });
  const piers = new THREE.Group(); piers.position.y = 11.3; scene.add(piers);
  [-10, 10].forEach(x => add(new THREE.BoxGeometry(4.2, 8.5, 4.2), pierMat, x, 4.25, 0, piers));

  // Horseshoe steel girder loop (box, spans piers, projects beyond drop-off)
  const loop = new THREE.Group(); loop.position.y = 11.3; scene.add(loop);
  add(new THREE.BoxGeometry(24, 1.4, 2.6), steel, 0, 0.7, 0, loop);
  add(new THREE.BoxGeometry(24, 0.3, 2.6), steel, 0, 1.55, 0, loop);
  add(new THREE.BoxGeometry(2.6, 1.4, 2.6), steel, -11.2, 0.7, 0, loop);
  add(new THREE.BoxGeometry(2.6, 1.4, 2.6), steel, 11.2, 0.7, 0, loop);

  // Glass walkway panels flush inside box
  const glassMat = glass.clone();
  const panels = new THREE.Group(); panels.position.y = 11.3; scene.add(panels);
  for (let i = 0; i < 24; i++) {
    const x = -11.2 + i * 1.1;
    add(new THREE.BoxGeometry(1.1, 1.0, 2.6), glassMat, x, 0.5, 0, panels);
  }

  // Railing stanchions on outer rim
  const stanchions = new THREE.Group(); stanchions.position.y = 11.3; scene.add(stanchions);
  for (let i = 0; i < 24; i++) {
    const x = -11.2 + i * 1.1;
    add(new THREE.CylinderGeometry(0.09, 0.09, 1.4), railMat, x, 1.4, 0, stanchions);
  }

  // Diagonal tension tie-back rods from rear masts to rim
  const rods = new THREE.Group(); rods.position.y = 11.3; scene.add(rods);
  const mastMat = new THREE.MeshStandardMaterial({ color: 0x3a3f44, roughness: 0.7 });
  add(new THREE.CylinderGeometry(0.35, 0.35, 10, 12), mastMat, 0, 5, 13, rods);
  add(new THREE.CylinderGeometry(0.35, 0.35, 10, 12), mastMat, 0, 5, -13, rods);
  for (let s = -1; s <= 1; s++) {
    const x = s * 13, z = s * 13;
    add(new THREE.CylinderGeometry(0.06, 0.06, 14, 8), steel, x, 5, z, rods);
    add(new THREE.CylinderGeometry(0.06, 0.06, 14, 8), steel, x, 5, -z, rods);
  }

  // Rim safety LEDs
  const leds = new THREE.Group(); leds.position.y = 11.3; scene.add(leds);
  const ledMat = new THREE.PointLight(0xffb040, 0.9, 6);
  for (let i = 0; i < 24; i++) {
    const x = -11.2 + i * 1.1;
    const l = new THREE.PointLight(0xffb040, 0.9, 6);
    l.position.set(x, 1.4, 0); scene.add(l); leds.add(l);
  }

  camera.position.set(32, 22, 36); camera.lookAt(0, 6, 0);
  controls.target.set(0, 6, 0); controls.update();

  ui.addSlider('Glass Tint Clarity', 0.15, 0.85, 0.35, 0.05, v => { glassMat.opacity = v; });
  ui.addToggle('Rim Safety Lights', true, v => { leds.visible = v; });
  ui.addSlider('Sun Elevation', 8, 65, 24, 3, v => { sun.position.y = v; });

  return { update() {} };
}