export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Waterhole base (recessed oval clay basin)
  const waterhole = new THREE.Group();
  waterhole.position.y = 0;
  const waterGeo = new THREE.PlaneGeometry(18, 12, 16, 16);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.2, roughness: 0.9 });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0, -10);
  waterhole.add(water);
  registry.waterhole = waterhole;

  // Waterhole rim (already in Layer 1) — now nest under waterhole group
  registry.ground.children.forEach(child => {
    if (child.userData && child.userData.isGround && child.name === 'waterholeRim') {
      waterhole.add(child);
      child.parent = waterhole;
    }
  });

  // Crown foliage pads (flat olive clusters)
  const foliage = new THREE.Group();
  foliage.position.y = 12;
  for (let i = 0; i < 7; i++) {
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x4B5320, metalness: 0.1, roughness: 0.8 })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(
      Math.cos(i * Math.PI * 2 / 7) * 4,
      0,
      Math.sin(i * Math.PI * 2 / 7) * 4
    );
    foliage.add(pad);
  }
  registry.crown.add(foliage);
  registry.foliage = foliage;

  // Adjust crown to align with trunk apex
  registry.crown.position.y = 12;
  registry.crown.position.x = 0;
  registry.crown.position.z = 0;

  // Adjust trunk to center on kopje
  registry.trunk.position.x = 0;
  registry.trunk.position.z = 0;

  // Adjust camera for better framing
  camera.position.set(0, 20, 30);
  controls.target.set(0, 0, 0);

  // Add waterhole rim to waterhole group
  registry.ground.remove(registry.ground.children.find(c => c.name === 'waterholeRim'));
  registry.ground.add(waterhole);

  // Add UI callback for foliage fullness
  ui.addSlider('Canopy Foliage Fullness', 0.1, 1.2, 0.85, 0.05, (val) => {
    registry.foliage.scale.set(val, val, val);
  });

  // Add UI callback for wet/dry season
  ui.addToggle('Wet / Dry Season', false, (val) => {
    const dryMat = new THREE.MeshStandardMaterial({ color: 0xD2691E, metalness: 0.1, roughness: 0.8 });
    const wetMat = new THREE.MeshStandardMaterial({ color: 0x228B22, metalness: 0.2, roughness: 0.7 });
    registry.ground.children.forEach(child => {
      if (child.userData && child.userData.isGround && child.name !== 'waterholeRim') {
        child.material = val ? wetMat : dryMat;
      }
    });
    registry.foliage.children.forEach(pad => {
      pad.material = val ? wetMat : dryMat;
    });
  });

  // Add waterhole rim material override for wet season
  registry.ground.children.forEach(child => {
    if (child.userData && child.userData.isGround && child.name === 'waterholeRim') {
      child.material = new THREE.MeshStandardMaterial({ color: 0x4B5320, metalness: 0.1, roughness: 0.8 });
    }
  });

  return { update: () => {} };
}