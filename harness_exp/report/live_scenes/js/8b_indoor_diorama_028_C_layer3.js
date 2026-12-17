export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const { ground, mainStructure, lights, cylinderCarriage, inkingTable, dryingRack } = registry;

  // Add emissive poster material for visual pop
  const posterMat = new THREE.MeshStandardMaterial({ color: 0x8B0000, metalness: 0.1, roughness: 0.8, emissive: 0x4B4B4B, emissiveIntensity: 0.5 });
  dryingRack.children.forEach(p => p.material = posterMat);

  // Add pendant lamp focused on press bed
  const pendantLight = new THREE.PointLight(0xFFD700, 2, 3);
  pendantLight.position.set(0, 0.8, 0);
  pendantLight.castShadow = true;
  pendantLight.shadow.mapSize.set(1024, 1024);
  lights.add( pendantLight );

  // UI Controls
  ui.addSlider('Cylinder Carriage', -0.9, 0.9, -0.3, 0.05, (val) => {
    cylinderCarriage.position.x = val;
    cylinderCarriage.rotation.z = val * 0.5; // subtle tilt with movement
  });
  ui.addToggle('Work Pendant Lamp', true, (on) => {
    pendantLight.visible = on;
  });
  ui.addButton('Swap Ink Color', () => {
    const colors = [0x8B0000, 0x00008B, 0xD2691E];
    const current = inkingTable.children[0].material.color.getHex();
    const next = colors[(colors.indexOf(current) + 1) % colors.length];
    inkingTable.children[0].material.color.set(next);
    inkingTable.children[1].material.color.set(next);
    dryingRack.children.forEach(p => p.material.color.set(next));
  });

  // Camera framing for poster rack
  camera.position.set(0, 2.5, 5.2);
  controls.target.set(0, 0.7, 0);

  // Add fine details: brayer roller texture
  inkingTable.children[1].material = new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.1, roughness: 0.9 });

  // Add subtle ambient occlusion for press bed
  const ambient = scene.environment;
  scene.environment = new THREE.TextureLoader().load('https://threejs.org/examples/textures/bricks.jpg');
  scene.environment.mapping = THREE.EquirectangularReflectionMapping;

  return { update: (dt, elapsed) => {
    // Optional: animate cylinder carriage rotation
    if (registry.cylinderCarriage) registry.cylinderCarriage.rotation.y += 0.005 * dt;
  } };
}