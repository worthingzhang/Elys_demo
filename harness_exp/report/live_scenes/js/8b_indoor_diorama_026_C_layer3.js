export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Refine camera framing for hero view
  camera.position.set(0, 2.2, 4.5);
  controls.target.set(0, 0.6, 0);

  // Add barber pole (red-white-blue helix) on wall
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 3, 16),
    new THREE.MeshBasicMaterial({ color: 0xff0000, transparent: true, opacity: 0.8 })
  );
  pole.position.set(0, 0.5, 0);
  pole.rotation.x = -Math.PI / 2;
  registry.mainStructure.add(pole);

  // Add mirror arch and lights
  const mirror = new THREE.Mesh(
    new THREE.CircleGeometry(1.2, 32),
    new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide })
  );
  mirror.position.set(0, 0.8, 0);
  mirror.rotation.x = -Math.PI / 2;
  registry.mainStructure.add(mirror);

  // Add mirror lights (globe bulbs)
  const light1 = new THREE.PointLight(0xffcc00, 1, 3);
  light1.position.set(0, 1.2, 0);
  light1.castShadow = true;
  scene.add(light1);
  const light2 = new THREE.PointLight(0xffcc00, 1, 3);
  light2.position.set(0, 1.2, 0);
  light2.castShadow = true;
  scene.add(light2);

  // Add UI controls
  ui.addSlider('Chair Swivel & Recline', 0, 100, 25, 5, (val) => {
    registry.chairBase.rotation.z = (val * 0.01) * Math.PI / 180;
    registry.chairBase.rotation.x = (val * 0.01) * Math.PI / 180;
  });
  ui.addToggle('Mirror & Pole Lights', true, (val) => {
    light1.intensity = val ? 1 : 0;
    light2.intensity = val ? 1 : 0;
    pole.material.opacity = val ? 0.8 : 0.2;
  });
  ui.addSlider('Pole Spin Speed', 0, 10, 4, 1, (val) => {
    pole.rotation.y = val * 0.1;
  });

  // Add final materials and polish
  registry.vanity.material.metalness = 0.9;
  registry.vanity.material.roughness = 0.1;
  registry.wall.material.metalness = 0.5;
  registry.wall.material.roughness = 0.3;

  return { update(dt, elapsed) {} };
}