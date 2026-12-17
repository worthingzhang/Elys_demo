export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, CylinderGeometry, MeshStandardMaterial, Mesh, Group, BufferGeometry, Line, LineBasicMaterial, Points, PointsMaterial, Color, Vector3, Math } = THREE;

  // Ground & Table
  const tableFloor = new Mesh(new BoxGeometry(10, 0.1, 10), new MeshStandardMaterial({ color: 0x222222, metalness: 0.8, roughness: 0.1 }));
  tableFloor.position.y = 0; tableFloor.userData.isGround = true; scene.add(tableFloor);

  // Optical Table
  const table = new Group(); table.position.y = 0.05;
  const tableTop = new Mesh(new BoxGeometry(6, 0.05, 6), new MeshStandardMaterial({ color: 0x888888, metalness: 0.9, roughness: 0.1 }));
  table.add(tableTop);

  // Table Legs
  const tableLegs = [];
  for (let i = 0; i < 4; i++) {
    const leg = new Group();
    leg.position.set(-1 + (i % 2) * 2, -0.1, -1 + Math.floor(i / 2) * 2);
    const legCyl = new Mesh(new CylinderGeometry(0.1, 0.1, 0.5), new MeshStandardMaterial({ color: 0x555555 }));
    leg.add(legCyl);
    leg.position.y = -0.1;
    leg.userData.isGround = true;
    scene.add(leg);
    tableLegs.push(leg);
  }
  table.userData.isGround = true;
  scene.add(table);

  // Laser Head
  const laserHead = new Group();
  laserHead.position.set(0, 0.05, 0);
  const laserBase = new Mesh(new BoxGeometry(0.2, 0.1, 0.2), new MeshStandardMaterial({ color: 0x888888, metalness: 0.9 }));
  laserHead.add(laserBase);
  const laserBeam = new Line(new BufferGeometry().setFromPoints([new Vector3(0, 0, 0), new Vector3(0, 0, 2)]), new LineBasicMaterial({ color: 0x00ff00, linewidth: 2 }));
  laserBeam.position.y = 0.05;
  laserHead.add(laserBeam);
  table.add(laserHead);

  // Beam Splitter
  const splitter = new Group();
  splitter.position.set(0, 0.05, 0);
  const splitterCube = new Mesh(new BoxGeometry(0.3, 0.3, 0.3), new MeshStandardMaterial({ color: 0x888888, metalness: 0.9 }));
  splitter.add(splitterCube);
  const splitterBeam = new Line(new BufferGeometry().setFromPoints([new Vector3(0, 0, 0), new Vector3(0, 0, 2)]), new LineBasicMaterial({ color: 0x00ff00, linewidth: 2 }));
  splitterBeam.position.y = 0.05;
  splitter.add(splitterBeam);
  table.add(splitter);

  // Steering Mirrors
  const mirror1 = new Group();
  mirror1.position.set(1.5, 0.05, 0);
  const mirror1Base = new Mesh(new BoxGeometry(0.1, 0.1, 0.1), new MeshStandardMaterial({ color: 0x888888, metalness: 0.9 }));
  mirror1.add(mirror1Base);
  const mirror1Beam = new Line(new BufferGeometry().setFromPoints([new Vector3(1.5, 0, 0), new Vector3(1.5, 0, 2)]), new LineBasicMaterial({ color: 0x00ff00, linewidth: 2 }));
  mirror1Beam.position.y = 0.05;
  mirror1.add(mirror1Beam);
  table.add(mirror1);

  const mirror2 = new Group();
  mirror2.position.set(0, 0.05, 1.5);
  const mirror2Base = new Mesh(new BoxGeometry(0.1, 0.1, 0.1), new MeshStandardMaterial({ color: 0x888888, metalness: 0.9 }));
  mirror2.add(mirror2Base);
  const mirror2Beam = new Line(new BufferGeometry().setFromPoints([new Vector3(0, 0, 1.5), new Vector3(0, 0, 2)]), new LineBasicMaterial({ color: 0x00ff00, linewidth: 2 }));
  mirror2Beam.position.y = 0.05;
  mirror2.add(mirror2Beam);
  table.add(mirror2);

  // Detector Screen
  const screen = new Group();
  screen.position.set(0, 0.05, 0);
  const screenBase = new Mesh(new BoxGeometry(1, 0.05, 1), new MeshStandardMaterial({ color: 0x000000, metalness: 0.9 }));
  screen.add(screenBase);
  const screenTarget = new Mesh(new SphereGeometry(0.05), new MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 2 }));
  screenTarget.position.set(0, 0, 0);
  screen.add(screenTarget);
  table.add(screen);

  // Lights
  const ambient = new THREE.HemisphereLight(0x333333, 0x666666, 0.5);
  scene.add(ambient);
  const keyLight = new THREE.DirectionalLight(0xffffff, 1);
  keyLight.position.set(5, 5, 5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  scene.add(keyLight);

  // Scene Setup
  scene.background = new Color(0x000000);
  camera.position.set(0, 2, 5);
  camera.lookAt(0, 0, 0);
  renderer.setClearColor(0x000000);

  // UI Controls
  ui.addSlider('Mirror 2 Micro-Tilt', -15, 15, 0, 1, (val) => {
    mirror2.rotation.x = val * Math.PI / 180;
    mirror2.position.set(0, 0.05, 1.5 + val * 0.05);
  });
  ui.addButton('Switch Wavelength', () => {
    const colors = [0x00ff00, 0xff0000, 0x00ffff];
    const idx = (screenTarget.material.color.r + 1) % 3;
    screenTarget.material.color.set(colors[idx]);
    laserBeam.material.color.set(colors[idx]);
    mirror1Beam.material.color.set(colors[idx]);
    mirror2Beam.material.color.set(colors[idx]);
  });
  ui.addToggle('Cleanroom Work Lights', false, (val) => {
    ambient.intensity = val ? 1 : 0.5;
    keyLight.intensity = val ? 2 : 1;
  });
}