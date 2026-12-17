export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (geo, mat, x, y, z, parent = scene) => {
    const obj = new THREE.Mesh(geo, mat);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  };

  // Grounding: octagonal bunker on y=0
  const bunker = new THREE.Group();
  bunker.userData.isGround = true;
  scene.add(bunker);

  // Bunker: sloped octagonal reinforced concrete casemate
  const octagon = new THREE.OctahedronGeometry(10, 0);
  const concrete = new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.8, metalness: 0.1 });
  add(octagon, concrete, 0, 0, 0, bunker);

  // Bunker roof deck (flat top)
  const roof = new THREE.PlaneGeometry(20, 20);
  add(roof, concrete, 0, 0.5, 0, bunker);

  // Perimeter catwalk rail (steel)
  const rail = new THREE.CylinderGeometry(0.2, 0.2, 0.5, 16);
  const steel = new THREE.MeshStandardMaterial({ color: 0x404040, roughness: 0.3, metalness: 0.7 });
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI * 2) / 8;
    const x = Math.cos(angle) * 9.5;
    const z = Math.sin(angle) * 9.5;
    add(rail, steel, x, 0.6, z, bunker);
  }

  // Blast bulkhead vents (recessed)
  const vent = new THREE.BoxGeometry(0.5, 0.5, 0.5);
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI * 2) / 8;
    const x = Math.cos(angle) * 8;
    const z = Math.sin(angle) * 8;
    add(vent, concrete, x, 0.2, z, bunker);
  }

  // Turret base: geared steel azimuth bearing ring
  const bearing = new THREE.TorusGeometry(9, 0.5, 32, 16);
  add(bearing, steel, 0, 0.5, 0, bunker);

  // Armored turret: chamfered gunmetal
  const turret = new THREE.Group();
  bunker.add(turret);

  const turretBody = new THREE.CylinderGeometry(6, 6, 4, 16);
  const gunmetal = new THREE.MeshStandardMaterial({ color: 0x303030, roughness: 0.4, metalness: 0.8 });
  add(turretBody, gunmetal, 0, 0.5, 0, turret);

  // Chamfered top
  const chamfer = new THREE.CylinderGeometry(5, 5, 0.5, 16);
  add(chamfer, gunmetal, 0, 0.5, 0, turret);

  // Twin electromagnetic accelerator barrels
  const barrel = new THREE.CylinderGeometry(0.5, 0.5, 12, 32);
  const copper = new THREE.MeshStandardMaterial({ color: 0xC08000, roughness: 0.3, metalness: 0.9 });
  const leftBarrel = add(barrel, copper, -2.5, 0.5, 0, turret);
  const rightBarrel = add(barrel, copper, 2.5, 0.5, 0, turret);

  // Induction coils (evenly spaced, exposed)
  const coil = new THREE.TorusGeometry(0.3, 0.1, 16, 32);
  const coils = [];
  for (let i = 0; i < 12; i++) {
    const y = 0.5 + i * 1.0;
    const c1 = add(coil, copper, -2.5, y, 0, turret);
    const c2 = add(coil, copper, 2.5, y, 0, turret);
    coils.push(c1, c2);
  }

  // Plasma busbars (glowing cyan)
  const busbar = new THREE.CylinderGeometry(0.1, 0.1, 12, 32);
  const plasma = new THREE.MeshStandardMaterial({ color: 0x00FFFF, roughness: 0.1, metalness: 0.9, emissive: 0x00FFFF, emissiveIntensity: 0 });
  const leftBusbar = add(busbar, plasma, -2.5, 0.5, 0, turret);
  const rightBusbar = add(busbar, plasma, 2.5, 0.5, 0, turret);

  // Capacitor banks (4 side cylinders)
  const cap = new THREE.CylinderGeometry(1, 1, 3, 32);
  const capMat = new THREE.MeshStandardMaterial({ color: 0x0080FF, roughness: 0.2, metalness: 0.8, emissive: 0x0000FF, emissiveIntensity: 0 });
  add(cap, capMat, -4, 0.5, -2, turret);
  add(cap, capMat, -4, 0.5, 2, turret);
  add(cap, capMat, 4, 0.5, -2, turret);
  add(cap, capMat, 4, 0.5, 2, turret);

  // Hydraulic elevation cylinders (twin)
  const hyd = new THREE.CylinderGeometry(0.5, 0.5, 2, 16);
  add(hyd, steel, -1, 0.5, 0, turret);
  add(hyd, steel, 1, 0.5, 0, turret);

  // Lighting
  scene.background = new THREE.Color(0x1A1A3A);
  const hemi = new THREE.HemisphereLight(0x333333, 0x111111, 1);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xFFFFFF, 1.5);
  key.position.set(5, 10, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key);

  // UI Controls
  let azimuth = 25, elevation = 28, charge = 75;

  ui.addSlider('Turret Azimuth', -135, 135, 25, 5, (v) => {
    azimuth = v;
    turret.rotation.y = THREE.MathUtils.degToRad(azimuth);
  });

  ui.addSlider('Barrel Elevation', 5, 65, 28, 3, (v) => {
    elevation = v;
    leftBarrel.rotation.x = THREE.MathUtils.degToRad(elevation);
    rightBarrel.rotation.x = THREE.MathUtils.degToRad(elevation);
    leftBusbar.rotation.x = THREE.MathUtils.degToRad(elevation);
    rightBusbar.rotation.x = THREE.MathUtils.degToRad(elevation);
  });

  ui.addSlider('Capacitor Charge', 0, 100, 75, 5, (v) => {
    charge = v;
    const intensity = charge / 100;
    plasma.emissiveIntensity = intensity * 2;
    capMat.emissiveIntensity = intensity;
    for (let i = 0; i < coils.length; i++) {
      coils[i].material.emissiveIntensity = intensity * 0.5;
    }
  });

  // Camera framing
  camera.position.set(0, 10, 20);
  camera.lookAt(0, 2, 0);
}