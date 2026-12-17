export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Sliding masses: crimson (Mass 1) and cobalt (Mass 2)
  const massGeometry = new THREE.CylinderGeometry(0.15, 0.15, 0.3, 16);
  const mass1 = new THREE.Mesh(massGeometry, new THREE.MeshStandardMaterial({ color: 0xcc0000, roughness: 0.3, metalness: 0.5 }));
  const mass2 = new THREE.Mesh(massGeometry, new THREE.MeshStandardMaterial({ color: 0x003399, roughness: 0.3, metalness: 0.5 }));
  mass1.position.set(-2.0, 0.5, 0);
  mass2.position.set(2.0, 0.5, 0);
  registry.mass1 = mass1;
  registry.mass2 = mass2;

  // Phase indicator flags (small horizontal dials atop each mass)
  const flagGeometry = new THREE.BoxGeometry(0.3, 0.05, 0.05);
  const flag1 = new THREE.Mesh(flagGeometry, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }));
  const flag2 = new THREE.Mesh(flagGeometry, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }));
  flag1.position.set(-2.0, 0.7, 0);
  flag2.position.set(2.0, 0.7, 0);
  registry.flag1 = flag1;
  registry.flag2 = flag2;

  // Spring anchor collars (small rings at ends of guide rod and masses)
  const collarGeometry = new THREE.CylinderGeometry(0.05, 0.05, 0.02, 16);
  const leftCollar = new THREE.Mesh(collarGeometry, new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.1, metalness: 0.9 }));
  const rightCollar = new THREE.Mesh(collarGeometry, new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.1, metalness: 0.9 }));
  const mass1Collar = new THREE.Mesh(collarGeometry, new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.1, metalness: 0.9 }));
  const mass2Collar = new THREE.Mesh(collarGeometry, new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.1, metalness: 0.9 }));
  leftCollar.position.set(-3.8, 0.5, 0);
  rightCollar.position.set(3.8, 0.5, 0);
  mass1Collar.position.set(-2.0, 0.5, 0);
  mass2Collar.position.set(2.0, 0.5, 0);
  registry.leftCollar = leftCollar;
  registry.rightCollar = rightCollar;
  registry.mass1Collar = mass1Collar;
  registry.mass2Collar = mass2Collar;

  // Helical coil springs (procedural geometry via TubeGeometry with helix path)
  const springSegments = 32;
  const springRadius = 0.08;
  const springHeight = 0.5;
  const springGeometry = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 0.5),
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(0, 0, 1.5)
    ]),
    springSegments,
    springRadius,
    8,
    false
  );
  const springMaterial = new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.1, metalness: 0.9 });

  // Left spring (wall to Mass 1)
  const leftSpring = new THREE.Mesh(springGeometry, springMaterial);
  leftSpring.position.set(-2.9, 0.5, 0);
  leftSpring.scale.set(1, 1, 2.0); // Stretch to fit from -3.8 to -2.0
  registry.leftSpring = leftSpring;

  // Center spring (Mass 1 to Mass 2)
  const centerSpring = new THREE.Mesh(springGeometry, springMaterial);
  centerSpring.position.set(0, 0.5, 0);
  centerSpring.scale.set(1, 1, 4.0); // Stretch to fit from -2.0 to 2.0
  registry.centerSpring = centerSpring;

  // Right spring (Mass 2 to wall)
  const rightSpring = new THREE.Mesh(springGeometry, springMaterial);
  rightSpring.position.set(2.9, 0.5, 0);
  rightSpring.scale.set(1, 1, 2.0); // Stretch to fit from 2.0 to 3.8
  registry.rightSpring = rightSpring;

  // Assemble masses with flags and collars
  const mass1Group = new THREE.Group();
  mass1Group.add(mass1, flag1, mass1Collar);
  registry.mass1Group = mass1Group;

  const mass2Group = new THREE.Group();
  mass2Group.add(mass2, flag2, mass2Collar);
  registry.mass2Group = mass2Group;

  // Add all new components to scene
  scene.add(mass1Group, mass2Group, leftSpring, centerSpring, rightSpring, leftCollar, rightCollar);

  // Minor camera tweak for better 3/4 view framing
  camera.position.set(4.5, 2.5, 6.5);
  controls.target.set(0, 0.5, 0);
}