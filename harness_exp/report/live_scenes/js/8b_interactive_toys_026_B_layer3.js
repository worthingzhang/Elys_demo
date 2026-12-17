export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const { mainStructure, massGroup, springGroup, guideRodGroup } = registry;
  const rail = mainStructure;
  const railLength = 12;

  // Add millimeter scale markings on rail front fascia
  const scaleMark = new THREE.Mesh(
    new THREE.PlaneGeometry(0.02, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 0.8, roughness: 0.1 })
  );
  scaleMark.rotation.x = -Math.PI / 2;
  scaleMark.position.set(0, 0.1, 0);
  for (let i = -railLength / 2; i <= railLength / 2; i += 0.5) {
    const mark = scaleMark.clone();
    mark.position.z = i;
    mark.position.y = 0.1;
    mainStructure.add(mark);
  }

  // Add emissive spring highlights for physics drama
  const springMat = springGroup.children[0].material;
  springMat.emissive = new THREE.Color(0x8b0000);
  springMat.emissiveIntensity = 0.3;
  springMat.metalness = 0.9;
  springMat.roughness = 0.05;

  // Add polished steel guide rod highlights
  const rod = guideRodGroup.children[0];
  rod.material.metalness = 0.95;
  rod.material.roughness = 0.02;
  rod.material.emissive = new THREE.Color(0x888888);
  rod.material.emissiveIntensity = 0.2;

  // Add phase indicator glow
  const flag1 = massGroup.children[2];
  const flag2 = massGroup.children[3];
  flag1.material.emissive = new THREE.Color(0xff0000);
  flag1.material.emissiveIntensity = 0.5;
  flag2.material.emissive = new THREE.Color(0x0000ff);
  flag2.material.emissiveIntensity = 0.5;

  // Add UI controls for spring pitch adjustment
  ui.addSlider('Spring Pitch (Turns)', 1, 20, 10, 1, (val) => {
    const turns = val;
    springGroup.children.forEach(spring => {
      spring.geometry.dispose();
      spring.geometry = new THREE.CylinderGeometry(0.03 * 2, 0.03 * 2, 1.5, 8, turns);
    });
  });

  ui.addToggle('Emissive Glow', true, (val) => {
    springGroup.children.forEach(spring => {
      spring.material.emissiveIntensity = val ? 0.3 : 0;
    });
    rod.material.emissiveIntensity = val ? 0.2 : 0;
  });

  ui.addButton('Reset Masses', () => {
    massGroup.children[0].position.z = -railLength / 4;
    massGroup.children[1].position.z = railLength / 4;
    flag1.rotation.z = 0;
    flag2.rotation.z = 0;
  });

  // Camera polish: tighter framing, lower angle for drama
  camera.position.set(0, 1.5, 6);
  controls.target.set(0, 0.1, 0);

  // Add ambient occlusion + rim lighting
  const ambient = registry.lights.children[0];
  ambient.intensity = 0.6;
  const dirLight = registry.lights.children[1];
  dirLight.position.set(3, 3, 3);
  dirLight.intensity = 2;
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(2048, 2048);

  // Add update loop for auto-oscillate with phase
  registry.autoUpdate = (dt, elapsed) => {
    if (registry.autoInterval) {
      const t = elapsed / 1000;
      const phase = Math.sin(t * 2) * 0.5;
      massGroup.children[0].position.z = -railLength / 4 + phase;
      massGroup.children[1].position.z = railLength / 4 - phase;
      flag1.rotation.z = phase * 0.5;
      flag2.rotation.z = -phase * 0.5;
    }
  };

  // Return update function for Layer 3 animation
  return { update: registry.autoUpdate };
}