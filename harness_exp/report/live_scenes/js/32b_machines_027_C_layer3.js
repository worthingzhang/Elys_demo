export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Add fine details: degree markings on pulley
  const pulley = registry.pulley;
  const degreeMarks = new THREE.Group();
  for (let i = 0; i < 36; i++) {
    const mark = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.1, 8),
      new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.5, metalness: 0.3 })
    );
    mark.position.set(0, 0.15, 0.8 * Math.cos(i * Math.PI / 18));
    mark.rotation.z = i * Math.PI / 18;
    degreeMarks.add(mark);
  }
  pulley.add(degreeMarks);

  // Add flywheel dial at rear (simple disc)
  const flywheel = new THREE.Mesh(
    new THREE.CircleGeometry(0.6, 32),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.4, metalness: 0.6 })
  );
  flywheel.position.set(2.4, 0.15, 0);
  flywheel.rotation.x = Math.PI / 2;
  registry.camshaftGroup.add(flywheel);

  // Simulate engraved text on pulley with a small black rectangle
  const textRect = new THREE.Mesh(
    new THREE.PlaneGeometry(0.1, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.5, metalness: 0.3 })
  );
  textRect.position.set(0, 0.15, 0.8);
  textRect.rotation.z = Math.PI / 2;
  pulley.add(textRect);

  // Lighting polish: add spot light for accent
  const spotLight = new THREE.SpotLight(0xffffff, 0.8, 10, Math.PI / 4, 1, 1);
  spotLight.position.set(3, 3, 3);
  spotLight.target.position.set(0, 1.5, 0);
  scene.add(spotLight);
  scene.add(spotLight.target);

  // Camera framing: hero 3/4 view
  camera.position.set(4, 3, 4);
  controls.target.set(0, 1, 0);
  controls.update();

  // UI controls
  ui.addSlider('Camshaft Crank Angle', 0, 360, 45, 5, (angle) => {
    const rad = angle * Math.PI / 180;
    registry.camshaftGroup.rotation.y = rad;
    registry.pulley.rotation.y = rad;
    const lobes = registry.camshaftGroup.children.filter(c => c.name === 'lobe');
    const valves = registry.valveTrainGroup.children;
    for (let i = 0; i < 4; i++) {
      const valve = valves[i];
      const valveStem = valve.children[0];
      const spring = valve.children[1];
      const rocker = valve.children[3];
      const lift = 0.3 * Math.sin(rad + i * Math.PI / 2);
      valveStem.position.y = 0.15 + lift;
      spring.position.y = 0.15 + 0.75 + lift;
      rocker.position.y = 0.15 + 0.8 + lift * 0.5;
    }
  });

  ui.addToggle('Auto Firing Cycle', true, (on) => {
    registry.autoCycle = on;
  });

  ui.addToggle('Translucent Head Block', false, (on) => {
    const cradleBody = registry.cradle.children[0];
    cradleBody.material.transparent = on;
    cradleBody.material.opacity = on ? 0.5 : 1;
  });

  // Optional update loop for auto cycle
  return {
    update(dt, elapsed) {
      if (registry.autoCycle) {
        const angle = (elapsed * 0.5) % 360;
        const rad = angle * Math.PI / 180;
        registry.camshaftGroup.rotation.y = rad;
        registry.pulley.rotation.y = rad;
        const lobes = registry.camshaftGroup.children.filter(c => c.name === 'lobe');
        const valves = registry.valveTrainGroup.children;
        for (let i = 0; i < 4; i++) {
          const valve = valves[i];
          const valveStem = valve.children[0];
          const spring = valve.children[1];
          const rocker = valve.children[3];
          const lift = 0.3 * Math.sin(rad + i * Math.PI / 2);
          valveStem.position.y = 0.15 + lift;
          spring.position.y = 0.15 + 0.75 + lift;
          rocker.position.y = 0.15 + 0.8 + lift * 0.5;
        }
      }
    }
  };
}