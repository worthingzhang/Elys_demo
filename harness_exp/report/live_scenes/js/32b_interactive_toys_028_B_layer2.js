export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const mainStructure = registry.mainStructure;

  // Add Ferrofluid Pool (glossy black liquid)
  const ferrofluidPool = new THREE.Mesh(
    new THREE.CylinderGeometry(1.9, 1.9, 0.1, 32),
    new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.05, metalness: 0.95 })
  );
  ferrofluidPool.position.y = 0.95;
  ferrofluidPool.rotation.x = Math.PI / 2;
  mainStructure.add(ferrofluidPool);
  registry.ferrofluidPool = ferrofluidPool;

  // Add Rim LEDs (cool-white ring around dish inner bevel)
  const rimLightRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.95, 0.05, 32, 64),
    new THREE.MeshStandardMaterial({ color: 0x00ffff, roughness: 0.1, metalness: 0.8 })
  );
  rimLightRing.position.y = 0.95;
  rimLightRing.rotation.x = Math.PI / 2;
  mainStructure.add(rimLightRing);
  registry.rimLightRing = rimLightRing;

  // Add Analog Gauge Dial (front-facing circular face)
  const gaugeDial = new THREE.Mesh(
    new THREE.CircleGeometry(0.35, 32),
    new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.3, metalness: 0.5 })
  );
  gaugeDial.position.set(-0.8, 0.7, 0);
  gaugeDial.rotation.x = Math.PI / 2;
  mainStructure.add(gaugeDial);
  registry.gaugeDial = gaugeDial;

  // Add Gauge Needle (thin rotating pointer)
  const needle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.4, 8),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.8 })
  );
  needle.position.set(-0.8, 0.7, 0);
  needle.rotation.x = Math.PI / 2;
  needle.rotation.z = Math.PI / 2;
  mainStructure.add(needle);
  registry.gaugeNeedle = needle;

  // Add Copper Retaining Ring (beveled top edge of coil)
  const retainingRing = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 1.3, 0.1, 32),
    new THREE.MeshStandardMaterial({ color: 0xb87333, roughness: 0.2, metalness: 0.9 })
  );
  retainingRing.position.y = 0.85;
  mainStructure.add(retainingRing);
  registry.retainingRing = retainingRing;

  // Add Ferrofluid Spike Base (invisible placeholder for future spikes)
  const spikeBase = new THREE.Group();
  spikeBase.position.set(0, 0.95, 0);
  spikeBase.rotation.x = Math.PI / 2;
  mainStructure.add(spikeBase);
  registry.spikeBase = spikeBase;

  // Adjust camera for better view of dish
  camera.position.set(2.0, 1.8, 2.5);
  controls.target.set(0, 0.5, 0);
}