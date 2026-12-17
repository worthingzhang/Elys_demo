export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const { mainStructure, ground } = registry;
  const { hemiLight, dirLight } = registry.lights;

  // Curved inrun chute
  const chuteGeo = new THREE.CylinderGeometry(10, 10, 20, 16);
  const chuteMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.4, roughness: 0.7 });
  const chute = new THREE.Mesh(chuteGeo, chuteMat);
  chute.position.set(0, 5, 0);
  chute.rotation.x = -Math.PI / 2;
  mainStructure.add(chute);

  // Ice-track grooves
  const grooveGeo = new THREE.BoxGeometry(0.5, 0.5, 10);
  const grooveMat = new THREE.MeshStandardMaterial({ color: 0x0000ff, transparent: true, opacity: 0.3 });
  const leftGroove = new THREE.Mesh(grooveGeo, grooveMat);
  leftGroove.position.set(-2, 0, 0);
  leftGroove.rotation.x = -Math.PI / 2;
  mainStructure.add(leftGroove);

  const rightGroove = new THREE.Mesh(grooveGeo, grooveMat);
  rightGroove.position.set(2, 0, 0);
  rightGroove.rotation.x = -Math.PI / 2;
  mainStructure.add(rightGroove);

  // Windshields (left & right)
  const windshieldGeo = new THREE.BoxGeometry(0.2, 10, 2);
  const windshieldMat = new THREE.MeshStandardMaterial({ color: 0x0000ff, transparent: true, opacity: 0.3 });
  const leftWindshield = new THREE.Mesh(windshieldGeo, windshieldMat);
  leftWindshield.position.set(-2.5, 0, 0);
  leftWindshield.rotation.x = -Math.PI / 2;
  mainStructure.add(leftWindshield);

  const rightWindshield = new THREE.Mesh(windshieldGeo, windshieldMat);
  rightWindshield.position.set(2.5, 0, 0);
  rightWindshield.rotation.x = -Math.PI / 2;
  mainStructure.add(rightWindshield);

  // Glowing countdown bar
  const barGeo = new THREE.BoxGeometry(2, 0.5, 10);
  const barMat = new THREE.MeshStandardMaterial({ color: 0xffa500, emissive: 0xffa500, emissiveIntensity: 2 });
  const bar = new THREE.Mesh(barGeo, barMat);
  bar.position.set(0, 4.5, 0);
  mainStructure.add(bar);

  // Judges' tower (freestanding)
  const towerBaseGeo = new THREE.BoxGeometry(4, 2, 4);
  const towerBaseMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.3, roughness: 0.7 });
  const towerBase = new THREE.Mesh(towerBaseGeo, towerBaseMat);
  towerBase.position.set(12, 0, 0);
  towerBase.userData.isGround = true;

  const tower = new THREE.Group();
  tower.add(towerBase);

  const plinthGeo = new THREE.BoxGeometry(4, 0.5, 4);
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.2, roughness: 0.9 });
  const plinth = new THREE.Mesh(plinthGeo, plinthMat);
  plinth.position.set(12, 0, 0);
  plinth.userData.isGround = true;
  tower.add(plinth);

  const towerStructGeo = new THREE.BoxGeometry(2, 6, 2);
  const towerStructMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.4, roughness: 0.6 });
  const towerStruct = new THREE.Mesh(towerStructGeo, towerStructMat);
  towerStruct.position.set(0, 3, 0);
  tower.add(towerStruct);

  const glassGeo = new THREE.BoxGeometry(2, 2, 2);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0000ff, transparent: true, opacity: 0.7 });
  const glassLeft = new THREE.Mesh(glassGeo, glassMat);
  glassLeft.position.set(-1, 1, 0);
  tower.add(glassLeft);

  const glassRight = new THREE.Mesh(glassGeo, glassMat);
  glassRight.position.set(1, 1, 0);
  tower.add(glassRight);

  registry.judgesTower = tower;

  // Landing apron
  const apronGeo = new THREE.BoxGeometry(20, 1, 10);
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.2, roughness: 0.9 });
  const apron = new THREE.Mesh(apronGeo, apronMat);
  apron.position.set(0, 0, 0);
  apron.rotation.x = -Math.PI / 2;
  apron.userData.isGround = true;
  mainStructure.add(apron);

  // Distance stripes
  const stripeGeo = new THREE.BoxGeometry(0.2, 0.2, 10);
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xff0000, transparent: true, opacity: 0.8 });
  const stripe1 = new THREE.Mesh(stripeGeo, stripeMat);
  stripe1.position.set(-9, 0, 0);
  stripe1.rotation.x = -Math.PI / 2;
  apron.add(stripe1);

  const stripe2 = new THREE.Mesh(stripeGeo, stripeMat);
  stripe2.position.set(9, 0, 0);
  stripe2.rotation.x = -Math.PI / 2;
  apron.add(stripe2);

  // Floodlight stanchions
  const stanchionGeo = new THREE.CylinderGeometry(0.2, 0.2, 3);
  const stanchionMat = new THREE.MeshStandardMaterial({ color: 0x0000ff, metalness: 0.5, roughness: 0.7 });
  const stanchion1 = new THREE.Mesh(stanchionGeo, stanchionMat);
  stanchion1.position.set(-10, 0, 0);
  apron.add(stanchion1);

  const stanchion2 = new THREE.Mesh(stanchionGeo, stanchionMat);
  stanchion2.position.set(10, 0, 0);
  apron.add(stanchion2);

  registry.landingApron = apron;

  ui.addButton('Skier Start Gate View', () => {
    camera.position.set(0, 5, 10);
    controls.target.set(0, 0, 0);
  });
}