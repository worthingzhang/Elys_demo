export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Create inner cavity liners (banded white agate) for both geode halves
  const leftCavity = new THREE.Group();
  const rightCavity = new THREE.Group();

  // Left cavity: inner hollow with banded agate liner
  const leftInner = new THREE.Mesh(
    new THREE.SphereGeometry(2.5, 32, 32),
    new THREE.MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.6, metalness: 0.05 })
  );
  leftInner.position.set(-2.5, 0, 0);
  leftInner.rotation.y = -0.3;
  leftInner.scale.set(1, 1, 0.8);
  leftCavity.add(leftInner);

  // Add banded agate texture via material override (procedural banding)
  const agateMat = new THREE.MeshStandardMaterial({
    color: 0xd0d0d0,
    roughness: 0.5,
    metalness: 0.05,
    transparent: true,
    opacity: 0.9
  });
  const agateBand = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 32, 32),
    agateMat
  );
  agateBand.position.set(-2.5, 0, 0);
  agateBand.rotation.y = -0.3;
  agateBand.scale.set(1, 1, 0.8);
  leftCavity.add(agateBand);

  // Right cavity: mirror of left
  const rightInner = new THREE.Mesh(
    new THREE.SphereGeometry(2.5, 32, 32),
    new THREE.MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.6, metalness: 0.05 })
  );
  rightInner.position.set(2.5, 0, 0);
  rightInner.rotation.y = 0.3;
  rightInner.scale.set(1, 1, 0.8);
  rightCavity.add(rightInner);

  const rightAgateBand = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 32, 32),
    agateMat
  );
  rightAgateBand.position.set(2.5, 0, 0);
  rightAgateBand.rotation.y = 0.3;
  rightAgateBand.scale.set(1, 1, 0.8);
  rightCavity.add(rightAgateBand);

  // Attach cavities to geode halves
  registry.leftGeode.add(leftCavity);
  registry.rightGeode.add(rightCavity);

  // Generate amethyst and quartz crystal prisms (hexagonal, faceted, radiating inward)
  const crystalGroup = new THREE.Group();
  registry.crystalGroup = crystalGroup;

  const createCrystal = (pos, dir, color, size, isAmethyst = true) => {
    const geom = new THREE.CylinderGeometry(0.05, 0.1, size, 6, 1);
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: isAmethyst ? 0.2 : 0.4,
      metalness: 0.0,
      transparent: true,
      opacity: isAmethyst ? 0.7 : 0.9
    });
    const crystal = new THREE.Mesh(geom, mat);
    crystal.position.copy(pos);
    crystal.lookAt(pos.clone().add(dir));
    crystal.scale.set(1, 1, 1);
    crystalGroup.add(crystal);
  };

  // Left cavity: 20 amethyst + 5 quartz
  for (let i = 0; i < 25; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 1.5 + Math.random() * 0.8;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const pos = new THREE.Vector3(x, 0.1, z).add(new THREE.Vector3(-2.5, 0, 0));
    const dir = new THREE.Vector3(-x, 0.5, -z).normalize();
    const size = 0.8 + Math.random() * 0.5;
    const isAmethyst = i < 20;
    createCrystal(pos, dir, isAmethyst ? 0x6a0dad : 0xe0e0e0, size, isAmethyst);
  }

  // Right cavity: 20 amethyst + 5 quartz
  for (let i = 0; i < 25; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 1.5 + Math.random() * 0.8;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const pos = new THREE.Vector3(x, 0.1, z).add(new THREE.Vector3(2.5, 0, 0));
    const dir = new THREE.Vector3(-x, 0.5, -z).normalize();
    const size = 0.8 + Math.random() * 0.5;
    const isAmethyst = i < 20;
    createCrystal(pos, dir, isAmethyst ? 0x6a0dad : 0xe0e0e0, size, isAmethyst);
  }

  // Add satellite smokey-quartz clusters (3 total)
  const clusterGroup = new THREE.Group();
  registry.clusterGroup = clusterGroup;

  const createCluster = (x, z, size) => {
    const cluster = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.5;
      const pos = new THREE.Vector3(Math.cos(angle) * r, 0.1, Math.sin(angle) * r);
      const crystal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.08, 0.4 + Math.random() * 0.3, 6),
        new THREE.MeshStandardMaterial({
          color: 0x808080,
          roughness: 0.7,
          metalness: 0.1,
          transparent: true,
          opacity: 0.8
        })
      );
      crystal.position.copy(pos);
      crystal.lookAt(pos.clone().add(new THREE.Vector3(0, 0.5, 0)));
      cluster.add(crystal);
    }
    cluster.position.set(x, 0, z);
    clusterGroup.add(cluster);
  };

  createCluster(-4.0, 0.0, 0.5);
  createCluster(-3.0, 1.0, 0.6);
  createCluster(-3.5, -1.0, 0.5);

  // Add to scene
  scene.add(crystalGroup);
  scene.add(clusterGroup);

  // Adjust camera slightly for better framing
  camera.position.set(6, 3.5, 8);
  controls.target.set(0, 0.5, 0);
}