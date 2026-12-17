export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const camshaft = new THREE.Group();
  camshaft.position.y = 0;
  registry.mainStructure.add(camshaft);
  registry.camshaft = camshaft;

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 2, 8),
    new THREE.MeshStandardMaterial({ color: 0x8888a0, metalness: 0.9, roughness: 0.1 })
  );
  shaft.position.y = 0;
  camshaft.add(shaft);

  const bearings = [];
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.1, 8),
      new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.8, roughness: 0.1 })
    );
    b.position.x = i * 0.4 - 0.8;
    camshaft.add(b);
    bearings.push(b);
  }

  const lobes = [];
  for (let i = 0; i < 4; i++) {
    const lobe = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 16, 8),
      new THREE.MeshStandardMaterial({ color: 0x8888a0, metalness: 0.9, roughness: 0.1 })
    );
    lobe.position.x = i * 0.4 - 0.8;
    lobe.rotation.y = i * Math.PI / 2;
    camshaft.add(lobe);
    lobes.push(lobe);
  }

  const valves = [];
  for (let i = 0; i < 4; i++) {
    const valve = new THREE.Group();
    valve.position.x = i * 0.4 - 0.8;
    valve.position.y = 0.2;
    camshaft.add(valve);
    valves.push(valve);

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x8888a0, metalness: 0.9, roughness: 0.1 })
    );
    stem.position.y = 0.2;
    valve.add(stem);

    const spring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8),
      new THREE.MeshStandardMaterial({ color: 0x0066ff, metalness: 0.8, roughness: 0.1 })
    );
    spring.position.y = 0.2;
    valve.add(spring);

    const rocker = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.1, 8),
      new THREE.MeshStandardMaterial({ color: 0x8888a0, metalness: 0.9, roughness: 0.1 })
    );
    rocker.position.y = 0.2;
    valve.add(rocker);
  }

  const pulley = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 0.1, 8),
    new THREE.MeshStandardMaterial({ color: 0x8888a0, metalness: 0.9, roughness: 0.1 })
  );
  pulley.position.x = -1.2;
  camshaft.add(pulley);
  registry.pulley = pulley;

  const flywheel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.1, 8),
    new THREE.MeshStandardMaterial({ color: 0x8888a0, metalness: 0.9, roughness: 0.1 })
  );
  flywheel.position.x = 1.2;
  camshaft.add(flywheel);
  registry.flywheel = flywheel;

  registry.valves = valves;
  registry.camshaft = camshaft;

  ui.addSlider('Camshaft Crank Angle', 0, 360, 45, 5, (val) => {
    const rad = (val * Math.PI) / 180;
    camshaft.rotation.z = rad;
    for (let i = 0; i < 4; i++) {
      valves[i].rotation.x = -rad + i * Math.PI / 2;
    }
  });

  ui.addToggle('Auto Firing Cycle', true, (val) => {
    registry.autoFiring = val;
  });

  ui.addToggle('Translucent Head Block', false, (val) => {
    registry.cradle.material.opacity = val ? 0.5 : 1;
    registry.cradle.material.transparent = val;
  });

  return { update: (dt, elapsed) => {
    if (registry.autoFiring) {
      const rad = (elapsed * 0.01 * 2 * Math.PI) % (2 * Math.PI);
      camshaft.rotation.z = rad;
      for (let i = 0; i < 4; i++) {
        valves[i].rotation.x = -rad + i * Math.PI / 2;
      }
    }
  } };
}