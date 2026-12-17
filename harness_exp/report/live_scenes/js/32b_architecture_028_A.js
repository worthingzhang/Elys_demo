export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (geo, mat, x, y, z, parent = scene) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  // Ground
  const ground = new THREE.PlaneGeometry(50, 50, 100, 100);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8, metalness: 0.1 });
  add(ground, groundMat, 0, 0, 0, scene);
  groundMat.userData.isGround = true;

  // Tarmac markings
  const line = new THREE.LineBasicMaterial({ color: 0xffff00 });
  const lineGeo = new THREE.BufferGeometry();
  const pos = new Float32Array([0, 0, -25, 0, 0, 25]);
  lineGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  add(lineGeo, line, 0, 0.01, 0, scene);

  // Hangar vault (parabolic shell)
  const vault = new THREE.ExtrudeGeometry(
    new THREE.Path().quadraticCurveTo(0, 10, 0, 20),
    { steps: 32, depth: 40, bevelEnabled: false }
  );
  const vaultMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.7, metalness: 0.2 });
  const vaultGroup = new THREE.Group();
  vaultGroup.position.set(0, 0, 0);
  add(vault, vaultMat, 0, 0, 0, vaultGroup);
  scene.add(vaultGroup);

  // Arch ribs (7, symmetric)
  for (let i = 0; i < 7; i++) {
    const rib = new THREE.CylinderGeometry(0.3, 0.3, 20, 16);
    const ribMat = new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 0.6 });
    const ribMesh = add(rib, ribMat, 0, 0, 0, vaultGroup);
    ribMesh.position.z = -18 + i * 6;
    ribMesh.rotation.x = Math.PI / 2;
  }

  // Sliding doors (4 leaves, steel)
  const door = new THREE.BoxGeometry(2, 8, 1.5);
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.5, metalness: 0.8 });
  const doorGroup = new THREE.Group();
  doorGroup.position.set(0, 0, -20);
  for (let i = 0; i < 4; i++) {
    const d = add(door, doorMat, -6 + i * 3, 0, 0, doorGroup);
    d.userData.index = i;
  }
  vaultGroup.add(doorGroup);

  // Operations annex (2-story, glass)
  const annex = new THREE.BoxGeometry(8, 8, 4);
  const annexMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, roughness: 0.6 });
  const annexGlass = new THREE.MeshStandardMaterial({ color: 0x888888, transparent: true, opacity: 0.5 });
  const annexGroup = new THREE.Group();
  annexGroup.position.set(12, 0, 0);
  add(annex, annexMat, 0, 0, 0, annexGroup);
  add(new THREE.BoxGeometry(7, 2, 3), annexGlass, 0, 6, 0, annexGroup);
  add(new THREE.BoxGeometry(7, 2, 3), annexGlass, 0, 4, 0, annexGroup);
  vaultGroup.add(annexGroup);

  // Aircraft (stylized twin-engine)
  const plane = new THREE.Group();
  const fuselage = new THREE.CylinderGeometry(1, 1, 6, 16);
  const wing = new THREE.BoxGeometry(8, 1, 1);
  const engine = new THREE.SphereGeometry(0.8, 16, 16);
  const tail = new THREE.BoxGeometry(1, 3, 1);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  add(fuselage, mat, 0, 0.5, 0, plane);
  add(wing, mat, -4, 0.5, 2, plane);
  add(wing, mat, 4, 0.5, 2, plane);
  add(engine, mat, -4, 0.5, 2, plane);
  add(engine, mat, 4, 0.5, 2, plane);
  add(tail, mat, 0, 0.5, 6, plane);
  plane.position.set(0, 0.5, -15);
  vaultGroup.add(plane);

  // Roof beacons
  const beacon = new THREE.CylinderGeometry(0.2, 0.2, 2, 16);
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 0 });
  const beaconGroup = new THREE.Group();
  beaconGroup.position.set(0, 20, 0);
  for (let i = 0; i < 2; i++) {
    const b = add(beacon, beaconMat, -5 + i * 10, 0, 0, beaconGroup);
    b.userData.active = true;
  }
  vaultGroup.add(beaconGroup);

  // Interior lights
  const light = new THREE.PointLight(0x00ffff, 1, 15);
  light.position.set(0, 10, -10);
  vaultGroup.add(light);
  light.visible = true;

  // UI
  ui.addSlider('Hangar Doors Open', 0, 100, 65, 5, (v) => {
    const offset = (v - 50) * 0.05;
    doorGroup.children.forEach((d, i) => {
      d.position.x = -6 + i * 3 + offset * (i % 2 ? 1 : -1);
    });
  });

  ui.addToggle('Interior Bay Lights', true, (on) => {
    light.visible = on;
    beaconGroup.children.forEach(b => b.material.emissiveIntensity = on ? 0.8 : 0);
  });

  ui.addSlider('Aircraft Rollout', -2.0, 2.5, 0.0, 0.25, (v) => {
    plane.position.z = -15 + v * 5;
  });

  // Lighting
  scene.background = new THREE.Color(0x87CEEB);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.5);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 1);
  dir.position.set(10, 10, 5);
  dir.castShadow = true;
  dir.shadow.mapSize.set(1024, 1024);
  scene.add(dir);

  // Camera
  camera.position.set(15, 10, 20);
  camera.lookAt(0, 5, -15);
}