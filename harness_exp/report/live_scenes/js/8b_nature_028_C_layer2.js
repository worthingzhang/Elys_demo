export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Create inner cavity liners for both geode halves
  const cavityLiner = new THREE.Group();
  cavityLiner.position.y = 0;
  const linerGeo = new THREE.CylinderGeometry(3.8, 3.8, 5.5, 16);
  const linerMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 0.3, roughness: 0.6 });
  const linerMesh = new THREE.Mesh(linerGeo, linerMat);
  linerMesh.rotation.x = -Math.PI / 2;
  cavityLiner.add(linerMesh);
  registry.cavityLiner = cavityLiner;

  // Add to left shell (inner cavity)
  const leftCavity = new THREE.Group();
  leftCavity.position.set(-4, 0, 0);
  leftCavity.add(cavityLiner.clone());
  registry.leftCavity = leftCavity;

  // Add to right shell (inner cavity)
  const rightCavity = new THREE.Group();
  rightCavity.position.set(4, 0, 0);
  rightCavity.add(cavityLiner.clone());
  registry.rightCavity = rightCavity;

  // Add amethyst crystal prisms (35+ total, 17 per cavity)
  const createPrism = (parent, radius=0.3, height=1.2, color=0x8a2be2, count=17) => {
    const group = new THREE.Group();
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const x = radius * Math.cos(angle);
      const z = radius * Math.sin(angle);
      const prism = new THREE.Group();
      prism.position.set(x, 0, z);
      const geo = new THREE.CylinderGeometry(0.05, 0.05, height, 8);
      const mat = new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      prism.add(mesh);
      group.add(prism);
    }
    parent.add(group);
    return group;
  };

  // Add prisms to left cavity
  const leftPrisms = createPrism(registry.leftCavity, 2.5, 2.5, 0x8a2be2, 17);
  leftPrisms.position.set(-0.1, 0, 0); // slight inward offset

  // Add prisms to right cavity
  const rightPrisms = createPrism(registry.rightCavity, 2.5, 2.5, 0x8a2be2, 17);
  rightPrisms.position.set(0.1, 0, 0); // slight inward offset

  // Add 3 satellite smokey-quartz clusters
  const quartzCluster = (posX, posY, posZ, scale=0.8) => {
    const cluster = new THREE.Group();
    cluster.position.set(posX, posY, posZ);
    const geo = new THREE.SphereGeometry(0.5 * scale, 16, 16);
    const mat = new THREE.MeshStandardMaterial({ color: 0x969696, metalness: 0.2, roughness: 0.8 });
    const mesh = new THREE.Mesh(geo, mat);
    cluster.add(mesh);
    return cluster;
  };

  // Add clusters to scene
  const cluster1 = quartzCluster(-6, 0, -2, 0.8);
  const cluster2 = quartzCluster(5, 0, -1, 0.7);
  const cluster3 = quartzCluster(3, 0, 2, 0.9);
  scene.add(cluster1);
  scene.add(cluster2);
  scene.add(cluster3);

  // Register all new groups
  registry.leftCavity = registry.leftCavity;
  registry.rightCavity = registry.rightCavity;
  registry.leftPrisms = leftPrisms;
  registry.rightPrisms = rightPrisms;
  registry.quartzClusters = [cluster1, cluster2, cluster3];

  // Adjust camera for better framing
  camera.position.set(0, 8, 15);
  controls.target.set(0, 0, 0);
}