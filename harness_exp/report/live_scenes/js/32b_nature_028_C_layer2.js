export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Hollow out geodes with inner cavities and agate liners
  const leftCavity = new THREE.Group();
  const rightCavity = new THREE.Group();

  // Left geode cavity: inner sphere with banded agate liner
  const innerRadius = 2.5;
  const agateMaterial = new THREE.MeshStandardMaterial({ color: 0x8888aa, roughness: 0.6, metalness: 0.2 });
  const agateGeometry = new THREE.SphereGeometry(innerRadius, 32, 32);
  const agateMesh = new THREE.Mesh(agateGeometry, agateMaterial);
  agateMesh.position.set(-2.5, 0, 0);
  agateMesh.rotation.y = -0.3;
  agateMesh.scale.set(1, 1, 0.8);
  leftCavity.add(agateMesh);
  registry.leftCavity = leftCavity;

  // Right geode cavity
  const agateMeshRight = new THREE.Mesh(agateGeometry, agateMaterial);
  agateMeshRight.position.set(2.5, 0, 0);
  agateMeshRight.rotation.y = 0.3;
  agateMeshRight.scale.set(1, 1, 0.8);
  rightCavity.add(agateMeshRight);
  registry.rightCavity = rightCavity;

  // Add crystal prisms (hexagonal, faceted, violet amethyst & white quartz)
  const crystalCount = 35;
  const crystalGeometry = new THREE.ConeGeometry(0.1, 0.8, 6, 1);
  const amethystMaterial = new THREE.MeshStandardMaterial({ color: 0x6a0dad, roughness: 0.3, metalness: 0.5, transparent: true, opacity: 0.7 });
  const quartzMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.6, transparent: true, opacity: 0.9 });

  for (let i = 0; i < crystalCount; i++) {
    const crystal = new THREE.Mesh(crystalGeometry, i % 2 ? amethystMaterial : quartzMaterial);
    const angle = Math.random() * Math.PI * 2;
    const radius = innerRadius * 0.7 + Math.random() * 0.5;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    crystal.position.set(x, 0.1, z);
    crystal.rotation.x = -Math.PI / 2;
    crystal.rotation.y = angle;
    crystal.scale.set(0.8, 0.8, 0.8);
    leftCavity.add(crystal);
  }

  for (let i = 0; i < crystalCount; i++) {
    const crystal = new THREE.Mesh(crystalGeometry, i % 2 ? amethystMaterial : quartzMaterial);
    const angle = Math.random() * Math.PI * 2;
    const radius = innerRadius * 0.7 + Math.random() * 0.5;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    crystal.position.set(x, 0.1, z);
    crystal.rotation.x = -Math.PI / 2;
    crystal.rotation.y = angle;
    crystal.scale.set(0.8, 0.8, 0.8);
    rightCavity.add(crystal);
  }

  // Add satellite crystal clusters (smokey quartz)
  const clusterGeometry = new THREE.SphereGeometry(0.3, 16, 16);
  const smokeyMaterial = new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.7, metalness: 0.3 });
  const clusterGroup = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const cluster = new THREE.Mesh(clusterGeometry, smokeyMaterial);
    cluster.position.set(-4 + i * 2, 0, 0);
    cluster.scale.set(0.8, 0.8, 0.8);
    clusterGroup.add(cluster);
  }
  registry.satelliteClusters = clusterGroup;

  // Attach all new groups to scene
  scene.add(leftCavity, rightCavity, clusterGroup);

  // Slight camera adjustment for better framing
  camera.position.set(6, 3, 8);
  controls.target.set(0, 0.5, 0);
}