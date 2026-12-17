export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 0.9, roughness: 0.1 });
  const lid = new THREE.Mesh(geo, mat);
  lid.userData = { floating: true };
  lid.position.set(0, 0.5, 0);
  scene.add(lid);

  const prop = new THREE.Mesh(geo, mat);
  prop.position.set(-0.4, 0.2, 0);
  prop.rotation.set(0, 0, -Math.PI/4);
  scene.add(prop);

  const piano = new THREE.Group();
  piano.userData = { isGround: true };
  piano.position.y = 0;
  scene.add(piano);

  const lidGeo = new THREE.BoxGeometry(1.2, 0.05, 1.8);
  const lidMat = new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 0.9, roughness: 0.1 });
  const lidMesh = new THREE.Mesh(lidGeo, lidMat);
  lidMesh.position.set(0, 0.5, 0);
  piano.add(lidMesh);

  const propGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.3);
  const propMat = new THREE.MeshStandardMaterial({ color: 0x996600, metalness: 0.9, roughness: 0.1 });
  const propMesh = new THREE.Mesh(propGeo, propMat);
  propMesh.position.set(-0.4, 0.2, 0);
  piano.add(propMesh);

  const baseGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.3);
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 0.9, roughness: 0.1 });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.set(0, 0, 0);
  piano.add(baseMesh);

  const benchGeo = new THREE.BoxGeometry(0.8, 0.4, 1.2);
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 0.9, roughness: 0.1 });
  const benchMesh = new THREE.Mesh(benchGeo, benchMat);
  benchMesh.position.set(0, 0.2, 0);
  piano.add(benchMesh);

  const wallGeo = new THREE.BoxGeometry(2, 1.5, 0.1);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.2, roughness: 0.8 });
  const wallMesh = new THREE.Mesh(wallGeo, wallMat);
  wallMesh.position.set(0, 0, 0);
  piano.add(wallMesh);

  const standGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.3);
  const standMat = new THREE.MeshStandardMaterial({ color: 0x996600, metalness: 0.9, roughness: 0.1 });
  const standMesh = new THREE.Mesh(standGeo, standMat);
  standMesh.position.set(0, 0.2, 0);
  piano.add(standMesh);

  const light = new THREE.HemisphereLight(0x444444, 0x888888, 0.5);
  scene.add(light);

  const dirLight = new THREE.DirectionalLight(0xffcc00, 1);
  dirLight.position.set(0, 2, 2);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  scene.add(dirLight);

  const ambient = new THREE.AmbientLight(0x444444);
  scene.add(ambient);

  const pianoMat = new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 0.9, roughness: 0.1 });
  const lidMat2 = new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 0.9, roughness: 0.1 });
  const benchMat2 = new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 0.9, roughness: 0.1 });
  const wallMat2 = new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.2, roughness: 0.8 });
  const standMat2 = new THREE.MeshStandardMaterial({ color: 0x996600, metalness: 0.9, roughness: 0.1 });

  ui.addSlider('Piano Lid Angle', 0, 42, 32, 2, (v) => {
    lidMesh.rotation.x = -Math.PI/2 + (v * Math.PI/180);
    propMesh.rotation.z = -Math.PI/2 + (v * Math.PI/180);
  });

  ui.addToggle('Recital Spotlight', true, (v) => {
    dirLight.color.set(v ? 0xffcc00 : 0x444444);
    scene.background = v ? new THREE.Color(0x000000) : new THREE.Color(0x444444);
  });

  ui.addButton('Cycle Piano Finish', () => {
    const mats = [pianoMat, new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.2, roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: 0xFFFFFF, metalness: 0.9, roughness: 0.1 })];
    piano.material = mats[(piano.material === mats[0] ? 1 : 0)];
  });

  scene.background = new THREE.Color(0x000000);
}