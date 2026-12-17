export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  camera.position.set(0, 3.5, 6.5);
  controls.target.set(0, 0.75, 0);

  ui.addSlider('Camshaft Crank Angle', 0, 360, 45, 5, (val) => {
    const rad = val * Math.PI / 180;
    registry.camshaft.rotation.y = rad;
    registry.pulley.rotation.y = rad;
    registry.valveStems.forEach((stem, i) => {
      const phase = (i * Math.PI / 2) + rad;
      stem.position.y = Math.sin(phase) * 0.1;
    });
  });

  ui.addToggle('Auto Firing Cycle', true, (val) => {
    registry.autoCycle = val;
  });

  ui.addToggle('Translucent Head Block', false, (val) => {
    registry.cradle.material.opacity = val ? 0.5 : 1;
    registry.cradle.material.transparent = val;
  });

  // Build camshaft with 5 bearings & 4 lobes
  const camshaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 2, 16),
    new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.9, roughness: 0.1 })
  );
  camshaft.position.y = 0.5;
  registry.mainStructure.add(camshaft);
  registry.camshaft = camshaft;

  // Bearings
  const bearings = [];
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(
      new THREE.SphereGeometry(0.02, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0x444444 })
    );
    b.position.set(i * 0.4 - 0.8, 0, 0);
    camshaft.add(b);
    bearings.push(b);
  }

  // Cam lobes (egg-shaped)
  const lobes = [];
  for (let i = 0; i < 4; i++) {
    const lobe = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 32, 32),
      new THREE.MeshStandardMaterial({ color: 0x884444 })
    );
    lobe.position.set(i * 0.4 - 0.8, 0.2, 0);
    camshaft.add(lobe);
    lobes.push(lobe);
  }

  // Timing pulley
  const pulley = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 0.1, 32),
    new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.9 })
  );
  pulley.position.set(0.3, 0, 0);
  registry.mainStructure.add(pulley);
  registry.pulley = pulley;

  // Add index marks
  const mark = new THREE.Mesh(
    new THREE.CircleGeometry(0.05, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide })
  );
  mark.rotation.x = -Math.PI / 2;
  pulley.add(mark);

  // Valve stems
  const valveStems = [];
  for (let i = 0; i < 4; i++) {
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.5, 16),
      new THREE.MeshStandardMaterial({ color: 0x444444 })
    );
    stem.position.set(i * 0.4 - 0.8, 0.5, 0);
    registry.mainStructure.add(stem);
    valveStems.push(stem);
  }

  // Springs
  const springs = [];
  for (let i = 0; i < 4; i++) {
    const spring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.01, 0.3, 16),
      new THREE.MeshStandardMaterial({ color: 0x0066ff, emissive: 0x0066ff, emissiveIntensity: 0.8 })
    );
    spring.position.set(i * 0.4 - 0.8, 0.25, 0);
    registry.mainStructure.add(spring);
    springs.push(spring);
  }

  // Rocker arms
  const arms = [];
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.1, 16),
      new THREE.MeshStandardMaterial({ color: 0xaaaaaa })
    );
    arm.position.set(i * 0.4 - 0.8, 0.3, 0);
    registry.mainStructure.add(arm);
    arms.push(arm);
  }

  // Valve caps
  valveStems.forEach((stem, i) => {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.02, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0x880000 })
    );
    cap.position.y = 0.05;
    stem.add(cap);
  });

  registry.valveStems = valveStems;
  registry.valveSprings = springs;
  registry.valveArms = arms;

  return {
    update(dt, elapsed) {
      if (registry.autoCycle) {
        const angle = (elapsed * 0.005) % (Math.PI * 2);
        registry.camshaft.rotation.y = angle;
        registry.pulley.rotation.y = angle;
        valveStems.forEach((stem, i) => {
          const phase = (i * Math.PI / 2) + angle;
          stem.position.y = Math.sin(phase) * 0.1;
        });
      }
    }
  };
}