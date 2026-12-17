export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const { mainStructure, ground, judgesTower, landingApron } = registry;
  const { hemiLight, dirLight } = registry.lights;

  // Snow speculars on ground
  ground.material.emissive = 0x808080;
  ground.material.emissiveIntensity = 0.2;

  // Snow on all mainStructure meshes
  mainStructure.traverse(o => {
    if (o.isMesh && o.material) {
      o.material.emissive = 0x808080;
      o.material.emissiveIntensity = 0.1;
    }
  });

  // Snow patches on key surfaces
  const snowMat = new THREE.MeshStandardMaterial({ color: 0x808080, emissive: 0x808080, emissiveIntensity: 0.2 });

  // Landing apron snow
  const apronSnow = new THREE.Mesh(new THREE.PlaneGeometry(20, 1), snowMat);
  apronSnow.rotation.x = -Math.PI / 2;
  landingApron.add(apronSnow);

  // Judges tower base snow
  const towerBaseSnow = new THREE.Mesh(new THREE.PlaneGeometry(4, 2), snowMat);
  towerBaseSnow.rotation.x = -Math.PI / 2;
  judgesTower.add(towerBaseSnow);

  // Takeoff table snow
  const takeoffSnow = new THREE.Mesh(new THREE.PlaneGeometry(10, 2), snowMat);
  takeoffSnow.rotation.x = -Math.PI / 2;
  mainStructure.add(takeoffSnow);

  // Cabin base snow
  const cabinSnow = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), snowMat);
  cabinSnow.rotation.x = -Math.PI / 2;
  mainStructure.add(cabinSnow);

  // Piers snow
  const pierSnow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), snowMat);
  pierSnow.rotation.x = -Math.PI / 2;
  mainStructure.add(pierSnow);

  // Terrace snow
  const terraceSnow = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), snowMat);
  terraceSnow.rotation.x = -Math.PI / 2;
  mainStructure.add(terraceSnow);

  // Windshields snow
  const windshieldSnow = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 10), snowMat);
  windshieldSnow.rotation.x = -Math.PI / 2;
  mainStructure.add(windshieldSnow);

  // Grooves snow
  const grooveSnow = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), snowMat);
  grooveSnow.rotation.x = -Math.PI / 2;
  mainStructure.add(grooveSnow);

  // Distance stripes snow
  const stripeSnow = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), snowMat);
  stripeSnow.rotation.x = -Math.PI / 2;
  landingApron.add(stripeSnow);

  // Stanchions snow
  const stanchionSnow = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), snowMat);
  stanchionSnow.rotation.x = -Math.PI / 2;
  landingApron.add(stanchionSnow);

  // Judges tower plinth snow
  const plinthSnow = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.5), snowMat);
  plinthSnow.rotation.x = -Math.PI / 2;
  judgesTower.add(plinthSnow);

  // Judges tower structure snow
  const towerStructSnow = new THREE.Mesh(new THREE.PlaneGeometry(2, 6), snowMat);
  towerStructSnow.rotation.x = -Math.PI / 2;
  judgesTower.add(towerStructSnow);

  // Judges tower glass snow
  const glassSnow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), snowMat);
  glassSnow.rotation.x = -Math.PI / 2;
  judgesTower.add(glassSnow);

  // Add snow patches on all surfaces without redeclaring vars
  const snowPatch = (geo, mat, parent, pos = [0, 0, 0], rot = -Math.PI / 2) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.rotation.x = rot;
    parent.add(mesh);
  };

  // Reuse snowPatch for remaining surfaces
  snowPatch(new THREE.PlaneGeometry(4, 0.5), snowMat, judgesTower, [0, 0, 0], -Math.PI / 2);
  snowPatch(new THREE.PlaneGeometry(2, 6), snowMat, judgesTower, [0, 0, 0], -Math.PI / 2);
  snowPatch(new THREE.PlaneGeometry(2, 2), snowMat, judgesTower, [0, 0, 0], -Math.PI / 2);
  snowPatch(new THREE.PlaneGeometry(10, 2), snowMat, mainStructure, [0, 0, 0], -Math.PI / 2);
  snowPatch(new THREE.PlaneGeometry(8, 4), snowMat, mainStructure, [0, 0, 0], -Math.PI / 2);
  snowPatch(new THREE.PlaneGeometry(2, 2), snowMat, mainStructure, [0, 0, 0], -Math.PI / 2);
  snowPatch(new THREE.PlaneGeometry(30, 30), snowMat, mainStructure, [0, 0, 0], -Math.PI / 2);
  snowPatch(new THREE.PlaneGeometry(20, 1), snowMat, landingApron, [0, 0, 0], -Math.PI / 2);
}