export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const mainStructure = registry.mainStructure;

  // Refine Porcelain Dish: Add beveled inner rim for ferrofluid containment
  const dishInner = new THREE.Mesh(
    new THREE.CylinderGeometry(1.8, 1.8, 0.1, 32),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.1 })
  );
  dishInner.position.y = 0.95;
  dishInner.rotation.x = Math.PI / 2;
  mainStructure.add(dishInner);
  registry.dishInner = dishInner;

  // Add Ferrofluid Pool (glossy black, shallow)
  const ferrofluid = new THREE.Mesh(
    new THREE.CylinderGeometry(1.8, 1.8, 0.05, 32),
    new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.05, metalness: 0.95 })
  );
  ferrofluid.position.y = 0.95;
  ferrofluid.rotation.x = Math.PI / 2;
  mainStructure.add(ferrofluid);
  registry.ferrofluid = ferrofluid;

  // Add Rim LEDs (cool-white ring around inner dish bevel)
  const rimLight = new THREE.Mesh(
    new THREE.TorusGeometry(1.8, 0.03, 32, 64),
    new THREE.MeshStandardMaterial({ color: 0x00ffff, roughness: 0.1, metalness: 0.8 })
  );
  rimLight.position.y = 0.95;
  rimLight.rotation.x = Math.PI / 2;
  mainStructure.add(rimLight);
  registry.rimLight = rimLight;

  // Add Analog Gauge Dial Face (white circle with black markings)
  const gaugeFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.3, 32),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.2 })
  );
  gaugeFace.position.set(-0.8, 0.7, 0);
  gaugeFace.rotation.x = Math.PI / 2;
  mainStructure.add(gaugeFace);
  registry.gaugeFace = gaugeFace;

  // Add Gauge Needle (black thin triangle)
  const needle = new THREE.Mesh(
    new THREE.ConeGeometry(0.02, 0.3, 8),
    new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.3, metalness: 0.7 })
  );
  needle.position.set(-0.8, 0.7, 0);
  needle.rotation.z = -Math.PI / 2;
  mainStructure.add(needle);
  registry.needle = needle;

  // Slight camera adjustment for better 3/4 framing
  camera.position.set(2.2, 1.4, 2.8);
  controls.target.set(0, 0.5, 0);

  // Optional: Add subtle shadow for depth
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.2 })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(-0.8, 0.65, 0);
  mainStructure.add(shadowPlane);
  registry.gaugeShadow = shadowPlane;
}