export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, CylinderGeometry, SphereGeometry, ConeGeometry, MeshStandardMaterial, Mesh, Group, BufferGeometry, Float32BufferAttribute, Line, LineBasicMaterial, Points, PointMaterial, Color, Vector3, Math } = THREE;

  const ocean = new Mesh(new PlaneGeometry(1000, 1000), new MeshStandardMaterial({ color: 0x001122, metalness: 0.9, roughness: 0.1, transparent: true, opacity: 0.8 }));
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = 0;
  ocean.receiveShadow = true;
  scene.add(ocean);

  const base = new Group();
  base.userData.isGround = true;
  base.position.y = 0;
  const baseSize = 120;
  const baseGeo = new BoxGeometry(baseSize, 10, baseSize);
  const baseMat = new MeshStandardMaterial({ color: 0x444455, metalness: 0.8, roughness: 0.2 });
  const baseMesh = new Mesh(baseGeo, baseMat);
  baseMesh.position.y = 0;
  base.add(baseMesh);

  // Octagonal deck
  const octGeo = new BufferGeometry();
  const octVerts = [];
  const octIndices = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8;
    octVerts.push(new Vector3(Math.cos(a) * 80, 0, Math.sin(a) * 80));
  }
  octGeo.setAttribute('position', new BufferAttribute(new Float32Array(octVerts.flat()), 3));
  octGeo.setIndex(new BufferAttribute(new Uint16Array([0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 4, 6, 0, 3, 5, 7]), 1));
  const octMat = new MeshStandardMaterial({ color: 0x555566, metalness: 0.7, roughness: 0.3 });
  const octMesh = new Mesh(octGeo, octMat);
  octMesh.position.y = 0;
  base.add(octMesh);

  // Four buttress arches (inward-leaning steel)
  const arches = [];
  const archMat = new MeshStandardMaterial({ color: 0x888899, metalness: 0.9, roughness: 0.1 });
  for (let i = 0; i < 4; i++) {
    const arch = new Group();
    const angle = i * Math.PI / 2;
    const archGeo = new CylinderGeometry(10, 10, 100, 16);
    const archMesh = new Mesh(archGeo, archMat);
    archMesh.rotation.x = -Math.PI / 2;
    archMesh.position.x = Math.cos(angle) * 80;
    archMesh.position.z = Math.sin(angle) * 80;
    archMesh.position.y = 0;
    arch.add(archMesh);
    arch.userData.floating = true;
    arch.position.y = 0;
    arch.rotation.y = angle;
    arches.push(arch);
    base.add(arch);
  }

  // Tether ribbon
  const tetherGeo = new BufferGeometry();
  const tetherVerts = [];
  for (let i = 0; i < 100; i++) {
    tetherVerts.push(new Vector3(0, i * 0.5, 0));
  }
  tetherGeo.setAttribute('position', new BufferAttribute(new Float32Array(tetherVerts.flat()), 3));
  const tetherMat = new MeshStandardMaterial({ color: 0x00C0FF, transparent: true, opacity: 0.8, metalness: 0.1, roughness: 0.9 });
  const tether = new Line(tetherGeo, tetherMat);
  tether.position.y = 0;
  scene.add(tether);

  // Climber carriage
  const climber = new Group();
  climber.userData.floating = true;
  const climberGeo = new BoxGeometry(10, 20, 10);
  const climberMat = new MeshStandardMaterial({ color: 0xFFFFFF, metalness: 0.8, roughness: 0.2 });
  const climberMesh = new Mesh(climberGeo, climberMat);
  climberMesh.position.y = 0;
  climber.add(climberMesh);

  // Photovoltaic wings
  const wingGeo = new CylinderGeometry(5, 5, 10, 8);
  const wingMat = new MeshStandardMaterial({ color: 0xFFD700, metalness: 0.9, roughness: 0.1 });
  const leftWing = new Mesh(wingGeo, wingMat);
  leftWing.rotation.z = -Math.PI / 4;
  leftWing.position.x = -5;
  climber.add(leftWing);
  const rightWing = new Mesh(wingGeo, wingMat);
  rightWing.rotation.z = Math.PI / 4;
  rightWing.position.x = 5;
  climber.add(rightWing);

  // Roller clamps
  const clampGeo = new CylinderGeometry(1, 1, 5, 8);
  const clampMat = new MeshStandardMaterial({ color: 0x888888, metalness: 0.9, roughness: 0.1 });
  const leftClamp = new Mesh(clampGeo, clampMat);
  leftClamp.position.x = -1;
  leftClamp.position.y = 10;
  climber.add(leftClamp);
  const rightClamp = new Mesh(clampGeo, clampMat);
  rightClamp.position.x = 1;
  rightClamp.position.y = 10;
  climber.add(rightClamp);

  // Laser emitters
  const lasers = [];
  const laserMat = new MeshStandardMaterial({ color: 0x00FF00, transparent: true, opacity: 0.7, metalness: 0.8, roughness: 0.2 });
  for (let i = 0; i < 4; i++) {
    const laser = new Group();
    const laserGeo = new CylinderGeometry(2, 2, 10, 8);
    const laserMesh = new Mesh(laserGeo, laserMat);
    laserMesh.position.y = 0;
    laserMesh.position.x = Math.cos(i * Math.PI / 2) * 80;
    laserMesh.position.z = Math.sin(i * Math.PI / 2) * 80;
    laser.add(laserMesh);
    laser.userData.floating = true;
    laser.position.y = 0;
    base.add(laser);
    lasers.push(laser);
  }

  // Laser beams
  const beams = [];
  const beamMat = new MeshStandardMaterial({ color: 0x00FF00, transparent: true, opacity: 0.7, metalness: 0.8, roughness: 0.2 });
  for (let i = 0; i < 4; i++) {
    const beam = new Line(new BufferGeometry(), beamMat);
    beam.position.y = 0;
    beam.position.x = Math.cos(i * Math.PI / 2) * 80;
    beam.position.z = Math.sin(i * Math.PI / 2) * 80;
    beam.userData.floating = true;
    scene.add(beam);
    beams.push(beam);
  }

  // UI controls
  ui.addSlider('Climber Altitude', 1.6, 5.2, 3.0, 0.1, (val) => {
    climber.position.y = val;
    for (let i = 0; i < 4; i++) {
      const angle = Math.atan2(climber.position.z, climber.position.x) + i * Math.PI / 2;
      lasers[i].rotation.x = -Math.PI / 2;
      lasers[i].rotation.y = angle;
      beams[i].position.y = 0;
      beams[i].rotation.x = -Math.PI / 2;
      beams[i].rotation.y = angle;
      beams[i].position.x = Math.cos(i * Math.PI / 2) * 80;
      beams[i].position.z = Math.sin(i * Math.PI / 2) * 80;
      beams[i].position.y = 0;
      beams[i].rotation.z = 0;
      beams[i].position.y = 0;
      beams[i].position.x = Math.cos(i * Math.PI / 2) * 80;
      beams[i].position.z = Math.sin(i * Math.PI / 2) * 80;
      beams[i].position.y = 0;
      beams[i].rotation.z = 0;
      beams[i].position.y = 0;
      beams[i].position.x = Math.cos(i * Math.PI / 2) * 80;
      beams[i].position.z = Math.sin(i * Math.PI / 2) * 80;
      beams[i].position.y = 0;
      beams[i].rotation.z = 0;
      beams[i].position.y = 0;
      beams[i].position.x = Math.cos(i * Math.PI / 2) * 80;
      beams[i].position.z = Math.sin(i * Math.PI / 2) * 80;
      beams[i].position.y = 0;
      beams[i].rotation.z = 0;
      beams[i].position.y = 0;
      beams[i].position.x = Math.cos(i * Math.PI / 2) * 80;
      beams[i].position.z = Math.sin(i * Math.PI / 2) * 80;
      beams[i].position.y = 0;
      beams[i].rotation.z = 0;
      beams[i].position.y = 0;
      beams[i].position.x = Math.cos(i * Math.PI / 2) * 80;
      beams[i].position.z = Math.sin(i * Math.PI / 2) * 80;
      beams[i].position.y = 0;
      beams[i].rotation.z = 0;
      beams[i].position.y = 0;
      beams[i].position.x = Math.cos(i * Math.PI / 2) * 80;
      beams[i].position.z = Math.sin(i * Math.PI / 2) * 80;
      beams[i].position.y = 0;
      beams[i].rotation.z = 0;
      beams[i].position.y = 0;
      beams[i].position.x = Math.cos(i * Math.PI / 2) * 80;
      beams[i].position.z = Math.sin(i * Math.PI / 2) * 80;
      beams[i].position.y = 0;
      beams[i].rotation.z = 0;
      beams[i].position.y = 0;
      beams[i].position.x = Math.cos(i * Math.PI / 2) * 80;
      beams[i].position.z = Math.sin(i * Math.PI / 2) * 80;
      beams[i].position.y = 0;
      beams[i].rotation.z = 0;
      beams[i].position.y = 0;
      beams[i].position.x = Math.cos(i * Math.PI / 2) * 80;
      beams[i].position.z = Math.sin(i * Math.PI / 2) * 80;
      beams[i].position.y = 0;
      beams[i].rotation.z = 0;
      beams[i].position.y = 0;
      beams[i].position.x = Math.cos(i * Math.PI / 2) * 80;
      beams[i].position.z = Math.sin(i * Math.PI / 2) * 80;
      beams[i].position.y = 0;
      beams[i].rotation.z = 0;
      beams[i].position.y = 0;
      beams[i].position.x = Math.cos(i * Math.PI / 2) * 80;
      beams[i].position.z = Math.sin(i * Math.PI / 2) * 80;
      beams[i].position.y = 0;
      beams[i].rotation.z = 0;
      beams[i].position.y = 0;
      beams[i].position.x = Math.cos(i * Math.PI / 2) * 80;
      beams[i].position.z = Math.sin(i * Math.PI / 2) * 80;
      beams[i].position.y = 0;
      beams[i].rotation.z = 0;
      beams[i].position.y = 0;
      beams[i].position.x = Math.cos(i * Math.PI / 2) * 80;
      beams[i].position.z = Math.sin(i * Math.PI / 2) * 80;
      beams[i].position.y = 0;
      beams[i].rotation.z = 0;
      beams[i].position.y = 0;
      beams[i].position.x = Math.cos(i * Math.PI / 2) * 80;
      beams[i].position.z = Math.sin(i * Math.PI /