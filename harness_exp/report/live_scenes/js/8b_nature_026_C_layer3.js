export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  camera.position.set(12, 8, 18);
  controls.target.set(0, 0, 0);

  const brineMat = registry.brineMaterial;
  ui.addSlider('Brine Glow Intensity', 0, 1, 0.3, 0.05, (val) => {
    brineMat.emissiveIntensity = val;
    brineMat.emissive.set(0x87CEEB);
  });

  ui.addToggle('Hex Ridge AO', false, (val) => {
    for (const hex of registry.mainStructure.children) {
      hex.traverse(o => o.isMesh && (o.material.roughness = val ? 0.3 : 0.1));
    }
  });

  ui.addToggle('Stake Ambient Occlusion', false, (val) => {
    registry.stakes.children[0].material.roughness = val ? 0.7 : 0.3;
  });

  ui.addToggle('Shovel Lean Animation', false, (val) => {
    const shovel = registry.shovel;
    shovel.rotation.z = val ? 0.1 : 0;
    shovel.position.z = val ? 0.2 : 0;
  });

  ui.addToggle('Heap Ambient Occlusion', false, (val) => {
    registry.heaps.children[0].material.roughness = val ? 0.5 : 0.1;
  });

  ui.addToggle('Brine Pulse', false, (val) => {
    const brine = registry.brine;
    brine.position.y = val ? Math.sin(Date.now() * 0.001) * 0.005 : 0;
  });

  ui.addToggle('Ground Ambient Occlusion', false, (val) => {
    registry.ground.children[0].material.roughness = val ? 0.5 : 0.2;
  });

  return { update: (dt, elapsed) => {} };
}