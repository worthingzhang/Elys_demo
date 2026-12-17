export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Agate rim liners inside geode cavities
  const agateMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 0.3, roughness: 0.2 });
  const agateGeo = new THREE.CylinderGeometry(3.8, 3.8, 0.2, 32);
  const agateRim = new THREE.Mesh(agateGeo, agateMat);
  agateRim.position.y = 0;
  registry.mainStructure.children[1].add(agateRim);
  const agateRim2 = agateRim.clone();
  agateRim2.position.set(0, 0, 0);
  registry.mainStructure.children[2].add(agateRim2);

  // Amethyst hex prisms (radiating inward)
  const amethystMat = new THREE.MeshStandardMaterial({ color: 0x8a00ff, transparent: true, opacity: 0.7, metalness: 0.1, roughness: 0.4 });
  const quartzMat = new THREE.MeshStandardMaterial({ color: 0xf0f0f0, transparent: true, opacity: 0.6, metalness: 0.2, roughness: 0.3 });
  const prismGeo = new THREE.CylinderGeometry(0.2, 0.2, 1.5, 8);
  prismGeo.rotateX(Math.PI / 2);
  const prism = new THREE.Mesh(prismGeo, amethystMat);
  prism.position.y = 0.5;

  // Add 35+ amethyst crystals inside left cavity
  for (let i = 0; i < 35; i++) {
    const c = prism.clone();
    c.position.set(
      Math.cos(i * 0.2) * 2.5,
      0.5,
      Math.sin(i * 0.2) * 2.5
    );
    c.rotation.z = Math.random() * Math.PI * 0.5;
    registry.mainStructure.children[1].add(c);
  }

  // Add 35+ amethyst crystals inside right cavity (mirror)
  for (let i = 0; i < 35; i++) {
    const c = prism.clone();
    c.position.set(
      Math.cos(i * 0.2) * 2.5,
      0.5,
      Math.sin(i * 0.2) * 2.5
    );
    c.rotation.z = Math.random() * Math.PI * 0.5;
    c.position.x *= -1;
    registry.mainStructure.children[2].add(c);
  }

  // Add 3 satellite smokey quartz clusters
  const quartzClusterGeo = new THREE.SphereGeometry(0.5, 16, 8);
  const quartzClusterMat = new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.3, roughness: 0.6 });
  const cluster = new THREE.Mesh(quartzClusterGeo, quartzClusterMat);
  cluster.position.y = 0;
  cluster.position.x = -6;
  cluster.position.z = -2;
  registry.mainStructure.add(cluster);

  const cluster2 = cluster.clone();
  cluster2.position.set(6, 0, -2);
  registry.mainStructure.add(cluster2);

  const cluster3 = cluster.clone();
  cluster3.position.set(0, 0, -6);
  registry.mainStructure.add(cluster3);

  // Add emissive glow to amethyst crystals
  scene.traverse(o => {
    if (o.isMesh && o.material.color.getHexString() === '0x8a00ff') {
      o.material.emissive = new THREE.Color(0x8a00ff);
      o.material.emissiveIntensity = 0.8;
    }
  });

  // Add UI controls
  ui.addSlider('Crystal Glow Intensity', 0.1, 2.0, 1.0, 0.05, (val) => {
    scene.traverse(o => {
      if (o.isMesh && o.material.color.getHexString() === '0x8a00ff') {
        o.material.emissiveIntensity = val;
      }
    });
  });

  ui.addToggle('Mineral UV Inspection', false, (val) => {
    scene.traverse(o => {
      if (o.isMesh) {
        o.material.emissiveIntensity = val ? 1 : 0;
        o.material.emissive = val ? new THREE.Color(0x00ffff) : new THREE.Color(0x000000);
      }
    });
  });

  ui.addButton('Reset Camera', () => {
    camera.position.set(0, 6, 12);
    controls.target.set(0, 0, 0);
  });

  // Camera framing polish
  camera.position.set(0, 8, 15);
  controls.target.set(0, 0, 0);
  controls.update();

  // Optional update for subtle pulse
  return {
    update(dt, elapsed) {
      scene.traverse(o => {
        if (o.isMesh && o.material.color.getHexString() === '0x8a00ff') {
          o.material.opacity = 0.7 + 0.3 * Math.sin(elapsed * 0.5);
        }
      });
    }
  };
}