export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  if (!THREE || !scene || !camera || !renderer || !ui) return;
  const add = (geo, mat, x, y, z, parent) => {
    if (!parent) return;
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
  };
  const sun = new THREE.HemisphereLight(0xffa040, 0x222222, 1.5);
  scene.add(sun);
  const dir = new THREE.DirectionalLight(0xffa040, 1.2);
  dir.position.set(0, 100, 0).normalize();
  dir.castShadow.mapSize.set(1024, 1024);
  scene.add(dir);
  const earth = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100),
    new THREE.MeshStandardMaterial({ color: 0xd2691e, metalness: 0, roughness: 0.8 })
  );
  earth.rotation.x = -Math.PI / 2;
  earth.position.y = 0;
  scene.add(earth);
  const waterhole = new THREE.Mesh(
    new THREE.OctahedronGeometry(10, 0),
    new THREE.MeshStandardMaterial({ color: 0x804000, transparent: true, opacity: 0.6 })
  );
  waterhole.position.set(0, -2, 0);
  waterhole.userData.isGround = true;
  scene.add(waterhole);
  const kopje = new THREE.Group();
  kopje.userData.isGround = true;
  for (let i = 0; i < 5; i++) {
    const boulder = new THREE.Mesh(
      new THREE.SphereGeometry(5 + i * 2, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0x804000, metalness: 0.3, roughness: 0.9 })
    );
    boulder.position.set(
      (i - 2) * 10,
      10 - i * 1.5,
      (i % 3) * 8
    );
    kopje.add(boulder);
  }
  scene.add(kopje);
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(8, 4, 20, 8),
    new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.1, roughness: 0.7 })
  );
  trunk.position.y = 0;
  const roots = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const root = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 1, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.1, roughness: 0.7 })
    );
    root.position.set(
      (i - 1) * 5,
      -5,
      (i % 2) * 3
    );
    roots.add(root);
  }
  trunk.add(roots);
  const crown = new THREE.Group();
  crown.userData.floating = true;
  for (let i = 0; i < 7; i++) {
    const bough = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 0.5, 15, 8),
      new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.1, roughness: 0.7 })
    );
    bough.rotation.z = Math.PI * 0.3 * i;
    bough.position.y = 20;
    const leaf = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 10),
      new THREE.MeshStandardMaterial({ color: 0x408000, metalness: 0, roughness: 0.9 })
    );
    leaf.rotation.x = -Math.PI / 2;
    leaf.position.set(0, 0, 0);
    bough.add(leaf);
    crown.add(bough);
  }
  trunk.add(crown);
  scene.add(trunk);
  const grass = new THREE.Group();
  for (let i = 0; i < 10; i++) {
    const tuft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.3, 3, 8),
      new THREE.MeshStandardMaterial({ color: 0x808000, metalness: 0, roughness: 0.8 })
    );
    tuft.position.set(
      (i - 5) * 3,
      0,
      (i % 4) * 2
    );
    grass.add(tuft);
  }
  scene.add(grass);
  const stones = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const stone = new THREE.Mesh(
      new THREE.SphereGeometry(1, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.3, roughness: 0.9 })
    );
    stone.position.set(
      (i - 1) * 6,
      0,
      (i % 2) * 4
    );
    stones.add(stone);
  }
  scene.add(stones);
  scene.background = new THREE.Color(0x804000);
  ui.addSlider('Savanna Sun Height', 6, 65, 20, 3, (v) => {
    dir.position.set(0, v, 0).normalize();
    dir.castShadow.mapSize.set(1024, 1024);
  });
  ui.addToggle('Wet / Dry Season', false, (v) => {
    const mat = earth.material;
    mat.color.set(v ? 0x228040 : 0xd2691e);
    const leafMat = crown.children[0].children[0].material;
    leafMat.color.set(v ? 0x228040 : 0x408000);
    waterhole.material.opacity = v ? 0.9 : 0.6;
  });
  ui.addSlider('Canopy Foliage Fullness', 0.1, 1.2, 0.85, 0.05, (v) => {
    crown.children.forEach(b => {
      const leaf = b.children[0];
      leaf.scale.set(v, v, v);
    });
  });
}