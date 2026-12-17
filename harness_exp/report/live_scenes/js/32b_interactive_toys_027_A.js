export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { Group, BoxGeometry, CylinderGeometry, SphereGeometry, RingGeometry, Mesh, MeshStandardMaterial, MeshPhongMaterial, HemisphereLight, DirectionalLight, Vector3, Euler, Matrix4 } = THREE;
  const matCrimson = new MeshStandardMaterial({ color: 0xc00000, roughness: 0.3, metalness: 0.1 });
  const matCream = new MeshStandardMaterial({ color: 0xffffe0, roughness: 0.3, metalness: 0.1 });
  const matWalnut = new MeshStandardMaterial({ color: 0x6b4a2c, roughness: 0.5, metalness: 0.2 });
  const matBrass = new MeshStandardMaterial({ color: 0xc8a05a, roughness: 0.3, metalness: 0.8 });
  const matChrome = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 1.0 });
  const matJester = new MeshStandardMaterial({ color: 0x00a0ff, roughness: 0.3, metalness: 0.5 });
  const matRuff = new MeshStandardMaterial({ color: 0xffff00, roughness: 0.3, metalness: 0.3 });

  function add(geo, mat, x, y, z, parent = scene) {
    const mesh = new Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  const box = new Group();
  box.userData.isGround = true;
  scene.add(box);

  // Checkered box (8x8x8 units, y=0 base)
  const boxSize = 8;
  const checkSize = 2;
  const checkGeo = new BoxGeometry(checkSize, boxSize, checkSize);
  for (let i = 0; i < 4; i++) {
    const x = (i % 2) * checkSize * 2 - boxSize + checkSize;
    const z = Math.floor(i / 2) * checkSize * 2 - boxSize + checkSize;
    const mat = i % 2 ? matCrimson : matCream;
    add(checkGeo, mat, x, 0, z, box);
  }

  // Chamfered walnut trim (edges)
  const trimGeo = new BoxGeometry(0.5, boxSize, 0.5);
  add(trimGeo, matWalnut, -boxSize/2, 0, -boxSize/2, box); // left
  add(trimGeo, matWalnut, boxSize/2, 0, -boxSize/2, box); // right
  add(trimGeo, matWalnut, -boxSize/2, 0, boxSize/2, box); // front
  add(trimGeo, matWalnut, boxSize/2, 0, boxSize/2, box); // back
  add(trimGeo, matWalnut, -boxSize/2, 0, -boxSize/2, box); // bottom left
  add(trimGeo, matWalnut, boxSize/2, 0, -boxSize/2, box); // bottom right
  add(trimGeo, matWalnut, -boxSize/2, 0, boxSize/2, box); // bottom front
  add(trimGeo, matWalnut, boxSize/2, 0, boxSize/2, box); // bottom back

  // Brass crank on right face
  const crank = new Group();
  box.add(crank);
  const crankShaft = new CylinderGeometry(0.3, 0.3, 2, 16);
  add(crankShaft, matBrass, boxSize/2 + 0.5, 0, 0, crank);
  const crankHandle = new CylinderGeometry(0.5, 0.5, 1.5, 16);
  add(crankHandle, matBrass, boxSize/2 + 0.5, 0, 0, crank);
  const grip = new SphereGeometry(0.7, 16, 16);
  add(grip, new MeshStandardMaterial({ color: 0xc00000 }), boxSize/2 + 0.5, 0, 0, crank);

  // Hinged lid (pivots on rear edge)
  const lid = new Group();
  lid.userData.floating = true;
  box.add(lid);
  const lidGeo = new BoxGeometry(boxSize, 0.5, boxSize);
  add(lidGeo, matCream, 0, boxSize, 0, lid);
  const lidTrim = new BoxGeometry(boxSize, 0.1, 0.5);
  add(lidTrim, matBrass, 0, boxSize + 0.2, boxSize/2, lid);
  add(lidTrim, matBrass, 0, boxSize + 0.2, -boxSize/2, lid);

  // Helical spring (chrome, anchored in center)
  const spring = new Group();
  spring.userData.floating = true;
  box.add(spring);
  const springSeg = new CylinderGeometry(0.2, 0.2, 0.5, 16);
  for (let i = 0; i < 10; i++) {
    const y = i * 0.5;
    const x = Math.sin(i * 0.5) * 0.5;
    const z = Math.cos(i * 0.5) * 0.5;
    add(springSeg, matChrome, x, y, z, spring);
  }

  // Jester head (geometric, 3-point cap, ruff)
  const jester = new Group();
  jester.userData.floating = true;
  spring.add(jester);
  const head = new SphereGeometry(1, 16, 16);
  add(head, matJester, 0, 5, 0, jester);
  const ruff = new RingGeometry(1.2, 1.5, 12);
  add(ruff, matRuff, 0, 4.8, 0, jester);
  const cap = new CylinderGeometry(0.5, 0.2, 0.8, 16);
  add(cap, matJester, 0, 5.5, 0, jester);
  add(cap, matJester, 0, 5.5, 1.5, jester);
  add(cap, matJester, 0, 5.5, -1.5, jester);

  // Lighting
  scene.background = new THREE.Color(0xf0f0f0);
  new HemisphereLight(0xffffff, 0x404040, 1).add(scene);
  const keyLight = new DirectionalLight(0xffffff, 1.5);
  keyLight.position.set(5, 5, 5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  scene.add(keyLight);

  // Camera
  camera.position.set(12, 10, 12);
  camera.lookAt(0, 2, 0);

  // UI Controls
  let popOut = 80;
  let crankAngle = 40;
  let isClosed = true;

  ui.addSlider('Pop-Out Spring Lift', 0, 100, 80, 5, (v) => {
    popOut = v;
    lid.rotation.x = Math.PI * 0.5 * (v / 100);
    spring.position.y = v * 0.1;
    jester.position.y = v * 0.1;
    isClosed = v < 10;
  });

  ui.addSlider('Crank Turn & Wobble', 0, 360, 40, 10, (v) => {
    crankAngle = v;
    crank.rotation.y = (v * Math.PI) / 180;
    jester.rotation.y = (v * Math.PI) / 180 * 0.1;
  });

  ui.addButton('Snap Closed / Pop Up!', () => {
    popOut = isClosed ? 80 : 0;
    lid.rotation.x = Math.PI * 0.5 * (popOut / 100);
    spring.position.y = popOut * 0.1;
    jester.position.y = popOut * 0.1;
    isClosed = popOut < 10;
  });
}