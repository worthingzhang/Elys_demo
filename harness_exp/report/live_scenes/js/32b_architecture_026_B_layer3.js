export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Refine materials and add details
  const chute = registry.mainStructure.children.find(obj => obj.geometry.type === 'TubeGeometry');
  chute.material = new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 0.6, metalness: 0.4, transparent: true, opacity: 0.9 });

  // Add ice-track grooves (parallel lines along chute)
  const grooveGeometry = new THREE.PlaneGeometry(0.2, 0.2);
  const grooveMaterial = new THREE.MeshStandardMaterial({ color: 0x00ffff, roughness: 0.1, metalness: 0.8 });
  const groove1 = new THREE.Mesh(grooveGeometry, grooveMaterial);
  const groove2 = new THREE.Mesh(grooveGeometry, grooveMaterial);
  groove1.position.set(-0.8, 0, 0);
  groove2.position.set(0.8, 0, 0);
  chute.add(groove1, groove2);

  // Add transparent windshields (left/right)
  const shieldGeometry = new THREE.PlaneGeometry(0.5, 1.5);
  const shieldMaterial = new THREE.MeshStandardMaterial({ color: 0x00ffff, transparent: true, opacity: 0.3, roughness: 0.2 });
  const leftShield = new THREE.Mesh(shieldGeometry, shieldMaterial);
  const rightShield = new THREE.Mesh(shieldGeometry, shieldMaterial);
  leftShield.position.set(-1.5, 0, 0);
  rightShield.position.set(1.5, 0, 0);
  chute.add(leftShield, rightShield);

  // Start Gate Cabin: Add glowing countdown bar
  const cabin = registry.mainStructure.children.find(obj => obj.geometry.type === 'BoxGeometry' && obj.position.x === -10);
  const countdownBar = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.2, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 1.5 })
  );
  countdownBar.position.set(-10, 11.5, 0);
  cabin.add(countdownBar);

  // Judges' Scoring Tower (timber + glass)
  const judgesTower = new THREE.Group();
  const towerBase = new THREE.Mesh(
    new THREE.BoxGeometry(2, 0.5, 2),
    new THREE.MeshStandardMaterial({ color: 0x8b4513, roughness: 0.8 })
  );
  towerBase.position.set(12, 0.25, -1);
  judgesTower.add(towerBase);

  const towerBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 4, 1.8),
    new THREE.MeshStandardMaterial({ color: 0x8b4513, roughness: 0.7 })
  );
  towerBody.position.set(12, 2.25, -1);
  judgesTower.add(towerBody);

  const glassPanels = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 4, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x00ffff, transparent: true, opacity: 0.6, roughness: 0.2 })
  );
  glassPanels.position.set(12, 2.25, -1);
  judgesTower.add(glassPanels);

  registry.mainStructure.add(judgesTower);

  // Lower Landing Apron: Add red-blue stripes
  const stripeGeometry = new THREE.PlaneGeometry(1, 0.5);
  const redStripe = new THREE.Mesh(stripeGeometry, new THREE.MeshStandardMaterial({ color: 0xff0000 }));
  const blueStripe = new THREE.Mesh(stripeGeometry, new THREE.MeshStandardMaterial({ color: 0x0000ff }));
  redStripe.position.set(10, 0.25, -2.5);
  blueStripe.position.set(10, 0.25, -3.5);
  registry.mainStructure.add(redStripe, blueStripe);

  // Floodlight Stanchions
  const lightStanchion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 3, 8),
    new THREE.MeshStandardMaterial({ color: 0x333333 })
  );
  lightStanchion.position.set(10, 1.5, -4);
  registry.mainStructure.add(lightStanchion);

  // UI Controls
  ui.addToggle('Night Stadium Floods', true, (on) => {
    if (on) {
      registry.lights.directional.color.set(0xffffff);
      registry.lights.directional.intensity = 1.2;
      registry.lights.ambient.color.set(0x444444);
    } else {
      registry.lights.directional.color.set(0xffffff);
      registry.lights.directional.intensity = 0.8;
      registry.lights.ambient.color.set(0x888888);
    }
  });

  ui.addSlider('Start Gate Pitch', 20, 42, 32, 2, (pitch) => {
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
    chute.material.needsUpdate = true;
  });

  ui.addButton('Start Gate / Hero View', () => {
    if (camera.position.x > 10) {
      camera.position.set(15, 15, 15);
      controls.target.set(0, 5, -2);
    } else {
      camera.position.set(-12, 8, -5);
      controls.target.set(-10, 10, 0);
    }
    controls.update();
  });

  // Hero Camera Framing
  camera.position.set(15, 15, 15);
  controls.target.set(0, 5, -2);
  controls.update();

  // Optional update loop for smooth motion
  return {
    update(dt, elapsed) {
      // Optional: animate glow or other effects
      const countdownBar = cabin.children.find(obj => obj.material.emissive);
      if (countdownBar) {
        countdownBar.material.emissiveIntensity = 1.5 + Math.sin(elapsed * 0.5) * 0.5;
      }
    }
  };
}