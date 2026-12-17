export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const mainStructure = registry.mainStructure;
  const takeoffTable = registry.takeoffTable;
  const chute = mainStructure.children.find(obj => obj.geometry instanceof THREE.TubeGeometry);
  const leftShield = registry.leftShield;
  const rightShield = registry.rightShield;
  const signalBar = registry.signalBar;
  const judgesTower = registry.judgesTower;
  const stanchion1 = registry.stanchion1;
  const stanchion2 = registry.stanchion2;

  // Polish materials: add snow texture to ground, enhance chute with ice specular
  registry.ground.material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.1, flatShading: true });
  chute.material = new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 0.4, metalness: 0.6, emissive: 0x000000, emissiveIntensity: 0.1 });

  // Add snow particles (optional visual detail)
  const snowParticles = new THREE.Points(
    new THREE.BoxGeometry(100, 0.1, 100, 10, 1, 10),
    new THREE.PointsMaterial({ color: 0xffffff, size: 0.1, transparent: true, opacity: 0.3 })
  );
  snowParticles.position.y = 0.05;
  scene.add(snowParticles);

  // Add floodlights (white-amber beams)
  const floodlight1 = new THREE.SpotLight(0xffff80, 1.5, 20, Math.PI / 6, 1, 0);
  floodlight1.position.set(10, 5, -4);
  floodlight1.target.position.set(10, 0, -2);
  scene.add(floodlight1, floodlight1.target);
  const floodlight2 = new THREE.SpotLight(0xffff80, 1.5, 20, Math.PI / 6, 1, 0);
  floodlight2.position.set(10, 5, -1);
  floodlight2.target.position.set(10, 0, -2);
  scene.add(floodlight2, floodlight2.target);
  registry.floodlights = { floodlight1, floodlight2 };

  // UI Controls
  ui.addToggle('Night Stadium Floods', true, (on) => {
    if (on) {
      registry.lights.directional.intensity = 0.3;
      floodlight1.intensity = 1.5;
      floodlight2.intensity = 1.5;
      signalBar.material.emissiveIntensity = 1.5;
    } else {
      registry.lights.directional.intensity = 1.2;
      floodlight1.intensity = 0.1;
      floodlight2.intensity = 0.1;
      signalBar.material.emissiveIntensity = 0.5;
    }
  });

  ui.addSlider('Start Gate Pitch', 20, 42, 32, 2, (pitch) => {
    const rad = pitch * Math.PI / 180;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-10, 10, 0),
      new THREE.Vector3(-5, 8, -2),
      new THREE.Vector3(0, 5, -4),
      new THREE.Vector3(5, 3, -2),
      new THREE.Vector3(10, 2, 0)
    ]);
    const tube = new THREE.TubeGeometry(curve, 64, 0.8, 8, false);
    chute.geometry.dispose();
    chute.geometry = tube;
    chute.geometry.computeVertexNormals();

    // Update shields and grooves to follow curve
    const points = curve.getPoints(64);
    leftShield.position.copy(points[0]);
    leftShield.position.y += 0.75;
    rightShield.position.copy(points[0]);
    rightShield.position.y += 0.75;
    rightShield.position.z -= 1.5;
    leftShield.rotation.y = Math.PI / 2;
    rightShield.rotation.y = Math.PI / 2;

    // Update takeoff table pitch
    takeoffTable.rotation.x = -rad;
    takeoffTable.position.y = 2 + Math.sin(rad) * 2;
  });

  ui.addButton('Start Gate / Hero View', () => {
    if (camera.position.z > 10) {
      // Switch to start gate view
      camera.position.set(-10, 12, 5);
      controls.target.set(-10, 10, 0);
    } else {
      // Switch to hero 3/4 view
      camera.position.set(15, 15, 15);
      controls.target.set(0, 5, -2);
    }
    controls.update();
  });

  // Final camera framing
  camera.position.set(15, 15, 15);
  controls.target.set(0, 5, -2);
  controls.update();

  // Optional update loop for smooth animation
  return {
    update(dt, elapsed) {
      // Optional: animate snow particles or lights
      snowParticles.rotation.x += 0.001;
      snowParticles.rotation.y += 0.001;
    }
  };
}