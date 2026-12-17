export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const { mainStructure, ground } = registry;

  // Curved inrun chute (sweeping concrete + steel)
  const chuteGeo = new THREE.TubeGeometry(
    new THREE.CubicBezierCurve3(
      new THREE.Vector3(-10, 10, 0),
      new THREE.Vector3(0, 8, 0),
      new THREE.Vector3(10, 10, 0),
      new THREE.Vector3(0, 12, 0)
    ),
    20, 1.5, 16, true
  );
  const chuteMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.5, roughness: 0.6 });
  const chute = new THREE.Mesh(chuteGeo, chuteMat);
  chute.rotation.x = -Math.PI / 2;
  chute.position.y = 0;
  mainStructure.add(chute);

  // Ice-track grooves (twin parallel)
  const grooveGeo = new THREE.BoxGeometry(0.5, 0.1, 10);
  const grooveMat = new THREE.MeshStandardMaterial({ color: 0x00BFFF, metalness: 0.9, roughness: 0.1 });
  const leftGroove = new THREE.Mesh(grooveGeo, grooveMat);
  leftGroove.position.set(-0.25, 0.05, 0);
  const rightGroove = new THREE.Mesh(grooveGeo, grooveMat);
  rightGroove.position.set(0.25, 0.05, 0);
  chute.add(leftGroove);
  chute.add(rightGroove);

  // Transparent windshields (bilateral symmetry)
  const windshieldGeo = new THREE.PlaneGeometry(0.8, 2);
  const windshieldMat = new THREE.MeshStandardMaterial({ color: 0x0000FF, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
  const leftWindshield = new THREE.Mesh(windshieldGeo, windshieldMat);
  leftWindshield.rotation.x = -Math.PI / 2;
  leftWindshield.position.set(-0.4, 0, 0);
  const rightWindshield = new THREE.Mesh(windshieldGeo, windshieldMat);
  rightWindshield.rotation.x = -Math.PI / 2;
  rightWindshield.position.set(0.4, 0, 0);
  chute.add(leftWindshield);
  chute.add(rightWindshield);

  // Upper start cabin (glazed, with countdown bar)
  const cabinTopGeo = new THREE.BoxGeometry(8, 4, 12);
  const cabinTopMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.4, roughness: 0.6 });
  const cabinTop = new THREE.Mesh(cabinTopGeo, cabinTopMat);
  cabinTop.position.set(0, 10, 0);
  mainStructure.add(cabinTop);

  // Countdown bar (glowing)
  const barGeo = new THREE.BoxGeometry(2, 0.2, 10);
  const barMat = new THREE.MeshStandardMaterial({ color: 0xffa500, emissive: 0xffa500, emissiveIntensity: 2 });
  const bar = new THREE.Mesh(barGeo, barMat);
  bar.position.set(0, 9.8, 0);
  bar.rotation.x = -Math.PI / 2;
  cabinTop.add(bar);

  // Judges' scoring tower (timber + glass)
  const towerBaseGeo = new THREE.BoxGeometry(4, 2, 4);
  const towerBaseMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.3, roughness: 0.7 });
  const towerBase = new THREE.Mesh(towerBaseGeo, towerBaseMat);
  towerBase.position.set(20, 0, 0);
  towerBase.userData.isGround = true;
  mainStructure.add(towerBase);

  // Tower frame (timber)
  const frameGeo = new THREE.BoxGeometry(2, 6, 2);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.4, roughness: 0.6 });
  const frame = new THREE.Mesh(frameGeo, frameMat);
  frame.position.set(20, 3, 0);
  towerBase.add(frame);

  // Glass panels (transparent)
  const glassGeo = new THREE.PlaneGeometry(2, 2);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0000FF, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
  const glassLeft = new THREE.Mesh(glassGeo, glassMat);
  glassLeft.position.set(-1, 0, 0);
  const glassRight = new THREE.Mesh(glassGeo, glassMat);
  glassRight.position.set(1, 0, 0);
  frame.add(glassLeft);
  frame.add(glassRight);

  // Landing apron (with stripes & floodlights)
  const apronGeo = new THREE.PlaneGeometry(20, 5);
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.2, roughness: 0.9 });
  const apron = new THREE.Mesh(apronGeo, apronMat);
  apron.position.set(0, -2, 0);
  apron.rotation.x = -Math.PI / 2;
  apron.userData.isGround = true;
  mainStructure.add(apron);

  // Red-blue stripes
  const stripeGeo = new THREE.BoxGeometry(0.5, 0.1, 20);
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xff0000, metalness: 0.9, roughness: 0.1 });
  const redStripe = new THREE.Mesh(stripeGeo, stripeMat);
  redStripe.position.set(0, 0.05, 0);
  const blueStripe = new THREE.Mesh(stripeGeo, stripeMat);
  blueStripe.position.set(0, -0.05, 0);
  apron.add(redStripe);
  apron.add(blueStripe);

  // Floodlight stanchions
  const stanchionGeo = new THREE.CylinderGeometry(0.2, 0.2, 3, 8);
  const stanchionMat = new THREE.MeshStandardMaterial({ color: 0xffa500, metalness: 0.8, roughness: 0.3 });
  const stanchionLeft = new THREE.Mesh(stanchionGeo, stanchionMat);
  stanchionLeft.position.set(-10, 0, 0);
  const stanchionRight = new THREE.Mesh(stanchionGeo, stanchionMat);
  stanchionRight.position.set(10, 0, 0);
  apron.add(stanchionLeft);
  apron.add(stanchionRight);

  // Register new components
  registry.chute = chute;
  registry.judgesTower = towerBase;
  registry.landingApron = apron;
  registry.floodlights = { stanchionLeft, stanchionRight };

  // Update camera for hero view
  ui.addButton('Start Gate / Hero View', () => {
    camera.position.set(0, 15, 25);
    controls.target.set(0, 0, 0);
  });

  // Update UI for night mode
  ui.addToggle('Night Stadium Floods', true, () => {
    registry.lights.dirLight.color.set(0xffa500);
    registry.lights.dirLight.intensity = 2;
  });

  // Update UI for pitch adjustment
  ui.addSlider('Start Gate Pitch', 20, 42, 32, 2, (val) => {
    mainStructure.position.y = val * 0.05;
    registry.mainStructure.children[0].rotation.y = -Math.PI / 6 + (val - 32) * 0.01;
    registry.mainStructure.children[1].rotation.y = Math.PI / 6 - (val - 32) * 0.01;
  });
}