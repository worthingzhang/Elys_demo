export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const mainStructure = registry.mainStructure;
  const trussLeafGroupL = registry.trussLeafGroupL;
  const trussLeafGroupR = registry.trussLeafGroupR;
  const gearL = registry.gearL;
  const gearR = registry.gearR;
  const beaconL = registry.beaconL;
  const beaconR = registry.beaconR;

  // Refine materials for visual polish
  const waterMat = registry.water.material;
  waterMat.roughness = 0.05;
  waterMat.metalness = 0.9;
  waterMat.color.setHex(0x001122);

  // Add sodium streetlights on piers
  const pierLight = new THREE.PointLight(0xffaa00, 1.5, 15);
  pierLight.position.set(-12, 10, 0);
  mainStructure.add(pierLight);
  const pierLight2 = new THREE.PointLight(0xffaa00, 1.5, 15);
  pierLight2.position.set(12, 10, 0);
  mainStructure.add(pierLight2);

  // Add marine navigation lights (red/green) on piers
  const navLightR = new THREE.PointLight(0xff0000, 1, 10);
  navLightR.position.set(-12, 12, 0);
  mainStructure.add(navLightR);
  const navLightG = new THREE.PointLight(0x00ff00, 1, 10);
  navLightG.position.set(12, 12, 0);
  mainStructure.add(navLightG);

  // UI: Span Lift Angle Slider
  ui.addSlider('Span Lift Angle', 0, 72, 24, 3, (angle) => {
    const rad = (angle * Math.PI) / 180;
    trussLeafGroupL.rotation.z = rad;
    trussLeafGroupR.rotation.z = -rad;
    gearL.rotation.z = rad;
    gearR.rotation.z = -rad;
    // Counterweights: swing down as leaves rise
    const counterHeight = 3 - (angle * 0.05); // 3m at 0°, ~1.5m at 72°
    gearL.position.y = counterHeight;
    gearR.position.y = counterHeight;
    // Barrier arms: close when angle > 0
    const barrierAngle = Math.max(0, 90 - angle * 0.5); // 90° at 0°, 0° at 72°
    const barrierRad = (barrierAngle * Math.PI) / 180;
    const barrierL = mainStructure.children.find(c => c.position.x === -10 && c.position.y === 0.5 && c.rotation.z === Math.PI / 2);
    const barrierR = mainStructure.children.find(c => c.position.x === 10 && c.position.y === 0.5 && c.rotation.z === -Math.PI / 2);
    if (barrierL) barrierL.rotation.z = Math.PI / 2 - barrierRad;
    if (barrierR) barrierR.rotation.z = -Math.PI / 2 + barrierRad;
  });

  // UI: Channel Night Beacons Toggle
  ui.addToggle('Channel Night Beacons', true, (on) => {
    beaconL.material.emissiveIntensity = on ? 2 : 0;
    beaconR.material.emissiveIntensity = on ? 2 : 0;
    pierLight.intensity = on ? 1.5 : 0.1;
    pierLight2.intensity = on ? 1.5 : 0.1;
    navLightR.intensity = on ? 1 : 0;
    navLightG.intensity = on ? 1 : 0;
  });

  // UI: Close / Open Span Button
  ui.addButton('Close / Open Span', () => {
    const angle = (mainStructure.children.find(c => c === trussLeafGroupL)?.rotation.z * 180 / Math.PI) || 0;
    if (angle < 0.1) {
      // Open to 72°
      trussLeafGroupL.rotation.z = Math.PI * 0.4;
      trussLeafGroupR.rotation.z = -Math.PI * 0.4;
      gearL.rotation.z = Math.PI * 0.4;
      gearR.rotation.z = -Math.PI * 0.4;
      gearL.position.y = 3 - 72 * 0.05;
      gearR.position.y = 3 - 72 * 0.05;
      // Barrier arms: open
      const barrierL = mainStructure.children.find(c => c.position.x === -10 && c.position.y === 0.5 && c.rotation.z === Math.PI / 2);
      const barrierR = mainStructure.children.find(c => c.position.x === 10 && c.position.y === 0.5 && c.rotation.z === -Math.PI / 2);
      if (barrierL) barrierL.rotation.z = Math.PI / 2 - (Math.PI / 2);
      if (barrierR) barrierR.rotation.z = -Math.PI / 2 + (Math.PI / 2);
    } else {
      // Close to 0°
      trussLeafGroupL.rotation.z = 0;
      trussLeafGroupR.rotation.z = 0;
      gearL.rotation.z = 0;
      gearR.rotation.z = 0;
      gearL.position.y = 3;
      gearR.position.y = 3;
      // Barrier arms: close
      const barrierL = mainStructure.children.find(c => c.position.x === -10 && c.position.y === 0.5 && c.rotation.z === Math.PI / 2);
      const barrierR = mainStructure.children.find(c => c.position.x === 10 && c.position.y === 0.5 && c.rotation.z === -Math.PI / 2);
      if (barrierL) barrierL.rotation.z = Math.PI / 2;
      if (barrierR) barrierR.rotation.z = -Math.PI / 2;
    }
  });

  // Hero camera framing
  camera.position.set(15, 15, 15);
  controls.target.set(0, 6, 0);

  // Optional: smooth update for animation
  return {
    update(dt, elapsed) {
      // No continuous animation needed; UI controls handle state
    }
  };
}