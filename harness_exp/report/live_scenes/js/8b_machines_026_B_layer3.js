export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const { leftLeaf, rightLeaf, gearRacks, barriers, beacon } = registry;
  const { mainStructure } = registry;

  // Add red/white striped barrier texture
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
  const stripeGeo = new THREE.BoxGeometry(0.2, 1, 10);
  const stripe = new THREE.Mesh(stripeGeo, stripeMat);
  stripe.position.set(0, 0, 0);
  stripe.rotation.x = -Math.PI / 2;
  stripe.userData.isStripe = true;

  // Add to barriers
  const barrierGroup = barriers;
  barrierGroup.add(stripe);
  stripe.position.set(0, 0, 0);
  stripe.rotation.x = -Math.PI / 2;

  // Add glowing beacon light
  const beaconLight = new THREE.PointLight(0xff0000, 2, 10);
  beaconLight.position.copy(beacon.position);
  beaconLight.castShadow = true;
  scene.add(beaconLight);

  // Add pier streetlights (warm sodium)
  const streetLightGeo = new THREE.SphereGeometry(0.3, 16, 16);
  const streetLightMat = new THREE.MeshBasicMaterial({ color: 0xff6600, transparent: true, opacity: 0.8 });
  const streetLight = new THREE.Mesh(streetLightGeo, streetLightMat);
  streetLight.position.set(-10, 0, 0);
  streetLight.userData.isStreetLight = true;
  mainStructure.add(streetLight);

  const streetLight2 = streetLight.clone();
  streetLight2.position.set(10, 0, 0);
  mainStructure.add(streetLight2);

  // Add marine navigation lights (red/green toggle)
  const navLightGeo = new THREE.SphereGeometry(0.2, 16, 16);
  const navLightMat = new THREE.MeshBasicMaterial({ color: 0xff0000, transparent: true, opacity: 0.8 });
  const navLight = new THREE.Mesh(navLightGeo, navLightMat);
  navLight.position.set(-10, 0, 0);
  navLight.userData.isNavLight = true;
  mainStructure.add(navLight);

  const navLight2 = navLight.clone();
  navLight2.position.set(10, 0, 0);
  navLight2.material.color.set(0x00ff00);
  mainStructure.add(navLight2);

  // UI: Toggle navigation lights
  ui.addToggle('Channel Night Beacons', true, (val) => {
    const lights = scene.children.filter(c => c.userData.isBeacon || c.userData.isStreetLight || c.userData.isNavLight);
    lights.forEach(l => l.material.color.set(val ? 0xff0000 : 0x00ff00));
  });

  // UI: Add beacon glow effect
  ui.addToggle('Beacon Glow', true, (val) => {
    beaconLight.intensity = val ? 2 : 0;
  });

  // UI: Add pier streetlight toggle
  ui.addToggle('Pier Streetlights', true, (val) => {
    const streetLights = scene.children.filter(c => c.userData.isStreetLight);
    streetLights.forEach(l => l.visible = val);
  });

  // UI: Add beacon rotation for drama
  ui.addSlider('Beacon Rotation', 0, 360, 0, 15, (val) => {
    beacon.rotation.y = val * Math.PI / 180;
    beaconLight.position.copy(beacon.position);
  });

  // Camera framing
  camera.position.set(0, 25, 35);
  controls.target.set(0, 0, 0);

  // Add subtle motion to barriers for realism
  const update = (dt, elapsed) => {
    const angle = (elapsed * 0.005) % Math.PI;
    barriers.rotation.y = angle;
    beacon.rotation.y = angle * 0.5;
    beaconLight.position.set(0, 0, 0);
  };

  return { update };
}