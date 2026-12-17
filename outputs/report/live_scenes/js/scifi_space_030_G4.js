export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, CylinderGeometry, ConeGeometry, SphereGeometry, MeshStandardMaterial, Mesh, Group, Color, Vector3, MathUtils } = THREE;
  const add = (geo, mat, x, y, z, parent) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; (parent || scene).add(m); return m; };
  const M = (c, o) => new MeshStandardMaterial(Object.assign({ color: c, roughness: 0.6, metalness: 0.4 }, o));

  const baseSize = 12, spireH = 18, bayD = 4, lidarR = 2.2, droneS = 1.4, rotorR = 0.9, coneH = 3.2, coneR = 0.55;
  const cols = { plaza: 0x2a2f35, gun: 0x3a4047, white: 0xf2f4f6, cyan: 0x00c8ff, emerald: 0x1fbf6a, amber: 0xffaa00 };

  // Grounded hex plaza ring (y=0)
  const plaza = new Group(); plaza.userData.isGround = true; scene.add(plaza);
  add(new CylinderGeometry(baseSize, baseSize, 0.4, 6), M(cols.plaza, { metalness: 0.7, roughness: 0.35 }), 0, 0.2, 0, plaza);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    add(new CylinderGeometry(0.35, 0.35, 0.5, 6), M(cols.cyan, { emissive: cols.cyan, emissiveIntensity: 1.2 }), Math.cos(a) * 5.4, 0.3, Math.sin(a) * 5.4, plaza);
  }

  // Grounded hive spire (nested tiers + six bays)
  const spire = new Group(); spire.userData.isGround = true; scene.add(spire);
  add(new CylinderGeometry(baseSize * 0.7, baseSize * 0.7, 3, 6), M(cols.gun, { metalness: 0.9, roughness: 0.25 }), 0, 1.5, 0, spire);
  add(new CylinderGeometry(baseSize * 0.55, baseSize * 0.55, spireH - 3, 6), M(cols.white, { metalness: 0.1, roughness: 0.55 }), 0, spireH / 2 + 1.5, 0, spire);
  const bayMat = M(cols.gun, { metalness: 0.9, roughness: 0.25 });
  const bayAlcoves = [];
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    const b = add(new CylinderGeometry(1.6, 1.6, bayD, 6), bayMat, Math.cos(a) * 4.2, bayD / 2 + 1.5, Math.sin(a) * 4.2, spire);
    b.rotation.x = -Math.PI / 2;
    add(new CylinderGeometry(0.12, 0.12, bayD, 6), M(cols.emerald, { emissive: cols.emerald, emissiveIntensity: 1.4 }), Math.cos(a) * 4.2, bayD / 2 + 1.5, Math.sin(a) * 4.2, spire);
    bayAlcoves.push(b);
  }
  add(new CylinderGeometry(lidarR, lidarR, 0.5, 16), M(cols.cyan, { emissive: cols.cyan, emissiveIntensity: 1.4, metalness: 0.9, roughness: 0.2 }), 0, spireH + 0.25, 0, spire);

  // Parked drones (inside four bays)
  const parked = [];
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 3;
    const g = new Group(); g.position.set(Math.cos(a) * 4.2, bayD / 2 + 1.5, Math.sin(a) * 4.2); spire.add(g);
    add(new CylinderGeometry(droneS, droneS, 0.3, 4), M(cols.cyan, { emissive: cols.cyan, emissiveIntensity: 1.2 }), 0, 0.15, 0, g);
    add(new CylinderGeometry(0.18, 0.18, 0.5, 4), M(cols.white, { metalness: 0.6, roughness: 0.35 }), 0, 0.55, 0, g);
    add(new CylinderGeometry(0.12, 0.12, 0.5, 4), M(cols.gun, { metalness: 0.9, roughness: 0.25 }), 0, 0.55, 0, g);
    parked.push(g);
  }

  // Active drones (floating, tag floating=true)
  const active = [];
  for (let i = 0; i < 2; i++) {
    const g = new Group(); g.userData.floating = true; g.position.set(0, 0, 0); scene.add(g);
    add(new CylinderGeometry(droneS, droneS, 0.3, 4), M(cols.cyan, { emissive: cols.cyan, emissiveIntensity: 1.2 }), 0, 0.15, 0, g);
    add(new CylinderGeometry(0.18, 0.18, 0.5, 4), M(cols.white, { metalness: 0.6, roughness: 0.35 }), 0, 0.55, 0, g);
    add(new CylinderGeometry(0.12, 0.12, 0.5, 4), M(cols.gun, { metalness: 0.9, roughness: 0.25 }), 0, 0.55, 0, g);
    const rotor = add(new CylinderGeometry(rotorR, rotorR, 0.2, 16), M(cols.cyan, { transparent: true, opacity: 0.85 }), 0, 0.15, 0, g);
    rotor.rotation.x = Math.PI / 2;
    const cone = add(new ConeGeometry(coneR, coneH, 16), M(cols.cyan, { transparent: true, opacity: 0.55 }), 0, coneH / 2, 0, g);
    cone.rotation.x = Math.PI / 2;
    g.rotation.y = i * Math.PI;
    active.push(g);
  }

  // Lidar dome + spinning lidar
  const lidar = new Group(); lidar.position.set(0, spireH + 0.25, 0); scene.add(lidar);
  add(new CylinderGeometry(lidarR, lidarR, 0.3, 16), M(cols.cyan, { emissive: cols.cyan, emissiveIntensity: 1.4, metalness: 0.9, roughness: 0.2 }), 0, 0, 0, lidar);
  const lidarSpin = new THREE.Group(); lidarSpin.position.set(0, lidarR, 0); lidar.add(lidarSpin);
  const lidarTip = add(new SphereGeometry(0.35, 12, 10), M(cols.cyan, { emissive: cols.cyan, emissiveIntensity: 1.6, metalness: 0.9, roughness: 0.15 }), 0, 0, 0, lidarSpin);
  lidarSpin.rotation.y = Math.PI / 2;

  // Lights
  scene.background = new Color(0x0a0f14);
  scene.add(new HemisphereLight(0x102030, 0x05080c, 0.6));
  const key = new THREE.SpotLight(0xffffff, 1.4, 30, 0.5, 0.4, 1.2);
  key.position.set(8, 12, 6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005; scene.add(key);

  // UI
  ui.addSlider('Swarm Deploy Radius', 0.0, 2.2, 1.1, 0.1, (v) => {
    active.forEach((g, i) => { g.position.set(Math.cos(i * Math.PI) * v * 2.2, 0, Math.sin(i * Math.PI) * v * 2.2); });
  });
  ui.addToggle('Lidar Scan Cones', true, (v) => { lidarSpin.visible = v; });
  ui.addToggle('Bay Launch Alert', false, (v) => { bayAlcoves.forEach((b) => { b.children[0].material.emissiveIntensity = v ? 1.6 : 1.4; }); });

  camera.position.set(16, 12, 18); camera.lookAt(0, 8, 0);
  controls.target.set(0, 8, 0); controls.update();

  return { update(dt, t) { lidarSpin.rotation.y += dt * 0.5; } };
}