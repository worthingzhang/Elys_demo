export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const mainStructure = registry.mainStructure;
  const trussLeafL = registry.trussLeafL;
  const trussLeafR = registry.trussLeafR;
  const gearL = registry.gearL;
  const gearR = registry.gearR;
  const barrierL = registry.barrierL;
  const barrierR = registry.barrierR;
  const beaconL = registry.beaconL;
  const beaconR = registry.beaconR;
  const pier1 = mainStructure.children.find(c => c.position.x === -12 && c.position.y === 6);
  const pier2 = mainStructure.children.find(c => c.position.x === 12 && c.position.y === 6);

  // Add marine navigation lights (red/green) on piers
  const navLightGeo = new THREE.SphereGeometry(0.2, 16, 16);
  const redNavMat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 1.0 });
  const greenNavMat = new THREE.MeshStandardMaterial({ color: 0x00ff00, emissive: 0x00ff00, emissiveIntensity: 1.0 });
  const redNavL = new THREE.Mesh(navLightGeo, redNavMat);
  redNavL.position.set(-12, 8, 0);
  mainStructure.add(redNavL);
  registry.navRedL = redNavL;

  const greenNavR = new THREE.Mesh(navLightGeo, greenNavMat);
  greenNavR.position.set(12, 8, 0);
  mainStructure.add(greenNavR);
  registry.navGreenR = greenNavR;

  // Add sodium streetlights on piers
  const streetLightGeo = new THREE.SphereGeometry(0.3, 16, 16);
  const sodiumMat = new THREE.MeshStandardMaterial({ color: 0xffaa00, emissive: 0xffaa00, emissiveIntensity: 1.2 });
  const streetL = new THREE.Mesh(streetLightGeo, sodiumMat);
  streetL.position.set(-12, 7, 0);
  mainStructure.add(streetL);
  registry.streetL = streetL;

  const streetR = new THREE.Mesh(streetLightGeo, sodiumMat);
  streetR.position.set(12, 7, 0);
  mainStructure.add(streetR);
  registry.streetR = streetR;

  // UI Controls
  ui.addSlider('Span Lift Angle', 0, 72, 24, 3, (angle) => {
    const rad = (angle * Math.PI) / 180;
    trussLeafL.rotation.z = Math.PI / 2 - rad;
    trussLeafR.rotation.z = -Math.PI / 2 + rad;
    gearL.rotation.z = Math.PI / 2 - rad;
    gearR.rotation.z = -Math.PI / 2 + rad;
    barrierL.rotation.z = Math.PI / 2 - rad;
    barrierR.rotation.z = -Math.PI / 2 + rad;
    beaconL.position.y = 2.5 + 1.5 * Math.sin(rad);
    beaconR.position.y = 2.5 + 1.5 * Math.sin(rad);
  });

  ui.addToggle('Channel Night Beacons', true, (on) => {
    [beaconL, beaconR, redNavL, greenNavR, registry.streetL, registry.streetR].forEach(m => {
      m.material.emissiveIntensity = on ? 1.5 : 0;
    });
  });

  ui.addButton('Close / Open Span', () => {
    const angle = (registry.mainStructure.children.find(c => c.userData.isDeckLeaf)?.rotation.z || 0) === Math.PI / 2 ? 0 : 72;
    ui.get('Span Lift Angle').setValue(angle);
  });

  // Hero camera framing
  camera.position.set(20, 15, 20);
  controls.target.set(0, 6, 0);

  // Optional update loop for smooth motion
  return {
    update(dt, elapsed) {
      // No animation needed for now; UI controls handle state
    }
  };
}