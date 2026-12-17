export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffcc99, roughness: 0.4 });
  const box = new THREE.Mesh(geo, mat);
  box.position.y = 0;
  scene.add(box);

  // Lid: hinged at rear edge, pivots around Y-
  const lid = new THREE.Mesh(geo.clone(), mat.clone());
  lid.position.y = 0.5;
  lid.rotation.x = -Math.PI / 2;
  lid.userData.floating = true;
  lid.userData.isGround = false;
  box.add(lid);

  // Crank: mounted on right face (X+)
  const crank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x996600 })
  );
  crank.position.set(0.5, 0, 0);
  box.add(crank);

  // Grip: on crank
  const grip = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xcc0000 })
  );
  grip.position.set(0.5, 0, 0.2);
  crank.add(grip);

  // Spring: anchored to box floor center
  const spring = new THREE.Mesh(
    new THREE.CylinderGeometry(0.01, 0.01, 0.8, 16),
    new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.9 })
  );
  spring.position.y = 0.4;
  spring.userData.isGround = true;
  box.add(spring);

  // Jester: attached to spring top
  const jester = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xff6600 })
  );
  jester.position.y = 0.6;
  jester.userData.isGround = true;
  box.add(jester);

  // Cap: on jester
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.15, 8),
    new THREE.MeshStandardMaterial({ color: 0x0000ff })
  );
  cap.position.set(0, 0, 0.15);
  jester.add(cap);

  // Ruff: on jester
  const ruff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.05, 8),
    new THREE.MeshStandardMaterial({ color: 0x00cc00 })
  );
  ruff.position.set(0, 0, 0.05);
  jester.add(ruff);

  // Lighting
  const light = new THREE.HemisphereLight(0xffcc99, 0x333333, 1);
  scene.add(light);

  const dir = new THREE.DirectionalLight(0xffcc00, 1);
  dir.position.set(1, 2, 2);
  dir.castShadow = true;
  dir.shadow.mapSize.set(1024, 1024);
  scene.add(dir);

  // UI
  const slider1 = ui.addSlider('Pop-Out Spring Lift', 0, 100, 80, 5, (v) => {
    spring.position.y = v * 0.008;
    jester.position.y = v * 0.008;
    lid.rotation.x = -Math.PI / 2 + (v * 0.005);
  });

  const slider2 = ui.addSlider('Crank Turn & Wobble', 0, 360, 40, 10, (v) => {
    crank.rotation.z = v * 0.017;
    jester.rotation.x = v * 0.005;
    jester.rotation.y = v * 0.003;
  });

  const button = ui.addButton('Snap Closed / Pop Up!', () => {
    if (lid.rotation.x > -Math.PI / 2) {
      lid.rotation.x = -Math.PI / 2;
      spring.position.y = 0.4;
      jester.position.y = 0.6;
    } else {
      lid.rotation.x = 0;
      spring.position.y = 0.8;
      jester.position.y = 0.9;
    }
  });

  scene.background = new THREE.Color(0xffcc99);
}