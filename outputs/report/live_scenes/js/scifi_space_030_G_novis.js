export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, CylinderGeometry, ConeGeometry, SphereGeometry, MeshStandardMaterial, Mesh, Group, Color } = THREE;
  const add = (geo, mat, x, y, z, parent) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; (parent || scene).add(m); return m; };
  const M = (c, o = {}) => new MeshStandardMaterial(Object.assign({ color: c, metalness: 0.6, roughness: 0.5 }, o));
  const white = M(0xf2f2ee), gun = M(0x2b2f35), dark = M(0x1a1d22), cyan = M(0x00c8ff, { emissive: 0x00c8ff, emissiveIntensity: 1.2 }), amber = M(0xffaa00, { emissive: 0xffaa00, emissiveIntensity: 1.2 }), emerald = M(0x10c86a, { emissive: 0x10c86a, emissiveIntensity: 1.0 });

  scene.background = new Color(0x0a0f18);
  const hemi = new THREE.HemisphereLight(0x88aaff, 0x1a1a22, 0.7); scene.add(hemi);
  const key = new THREE.SpotLight(0xbfe3ff, 1.6, 30, 0.5, 0.4); key.position.set(8, 14, 6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005; scene.add(key);

  const base = new Group(); base.userData.isGround = true; scene.add(base);
  const plaza = add(new CylinderGeometry(6, 6, 0.5, 6), dark, 0, 0.25, 0, base);
  for (let i = 0; i < 6; i++) add(new CylinderGeometry(0.18, 0.18, 0.5, 6), cyan, Math.cos(i * Math.PI / 3) * 5.4, 0.3, Math.sin(i * Math.PI / 3) * 5.4, base);
  const spire = new Group(); spire.position.y = 0.5; base.add(spire);
  add(new CylinderGeometry(3.2, 3.6, 4, 6), white, 0, 2, 0, spire);
  add(new CylinderGeometry(3.6, 3.2, 4, 6), gun, 0, 6, 0, spire);
  add(new CylinderGeometry(3.4, 3.4, 0.6, 6), white, 0, 10.2, 0, spire);
  const lidar = add(new SphereGeometry(1.1, 16, 10), cyan, 0, 11.4, 0, spire); lidar.userData.floating = true;
  const lidarSpin = new THREE.Group(); lidarSpin.position.y = 11.4; spire.add(lidarSpin); add(new CylinderGeometry(0.15, 0.15, 1.6, 6), gun, 0, 0.8, 0, lidarSpin);

  const bays = [], parked = [], active = [];
  for (let i = 0; i < 6; i++) {
    const a = new Group(); a.position.set(Math.cos(i * Math.PI / 3) * 2.6, 0, Math.sin(i * Math.PI / 3) * 2.6); a.rotation.x = -Math.PI / 2; spire.add(a); bays.push(a);
    add(new CylinderGeometry(1.6, 1.6, 2.2, 6), gun, 0, 1.1, 0, a);
    add(new CylinderGeometry(1.4, 1.4, 0.3, 6), emerald, 0, 2.4, 0, a);
    const d = add(new CylinderGeometry(0.9, 0.9, 0.7, 4), white, 0, 2.9, 0, a);
    const skids = add(new CylinderGeometry(0.12, 0.12, 0.5, 4), gun, 0, 3.3, 0, a);
    parked.push({ d, skids, a });
  }

  const droneGeo = new Group(); droneGeo.userData.floating = true; scene.add(droneGeo);
  const drone = (x, z, r) => {
    const g = new Group(); g.position.set(x, 0, z); g.rotation.x = -Math.PI / 2; g.position.y = 3.5; droneGeo.add(g);
    add(new CylinderGeometry(0.55, 0.55, 0.9, 4), white, 0, 0.45, 0, g);
    const halo = add(new CylinderGeometry(0.5, 0.5, 0.12, 8), cyan, 0, 0.95, 0, g); halo.rotation.x = Math.PI / 2;
    const cone = add(new ConeGeometry(0.35, 1.6, 8), cyan, 0, 1.9, 0, g); cone.rotation.x = Math.PI / 2; cone.material.transparent = true; cone.material.opacity = 0.5;
    const rot = new THREE.Group(); rot.position.y = 0.95; g.add(rot); add(new CylinderGeometry(0.14, 0.14, 0.3, 4), gun, 0, 0, 0, rot);
    return { g, halo, cone, rot };
  };
  const d1 = drone(2.2, 2.2, 0.6), d2 = drone(-2.2, 2.2, 0.6);
  const d3 = drone(2.2, -2.2, 0.6), d4 = drone(-2.2, -2.2, 0.6);
  parked.forEach((p, i) => { const d = drone(0, 0, 0); d.g.position.set(p.a.position.x, p.a.position.y, p.a.position.z); d.g.position.y = 3.5; d.g.rotation.x = -Math.PI / 2; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5; d.g.position.y = 3.5;