export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  scene.background = new THREE.Color(0x87CEEB);
  const l = new THREE.HemisphereLight(0x444444, 0x888888, 1);
  scene.add(l);

  const dir = new THREE.DirectionalLight(0xFFFFFF, 1);
  dir.position.set(1, 1, 1).normalize();
  dir.castShadow.mapSize.set(1024, 1024);
  scene.add(dir);

  const add = (geo, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
  };

  const beach = new THREE.Group();
  beach.userData.isGround = true;
  const shingleGeo = new THREE.BoxGeometry(10, 0.1, 20);
  const shingleMat = new THREE.MeshStandardMaterial({ color: 0xC0C0C0, metalness: 0.2, roughness: 0.8 });
  add(shingleGeo, shingleMat, 0, 0, 0, beach);

  const cliff = new THREE.Group();
  cliff.userData.isGround = true;
  const cliffGeo = new THREE.BoxGeometry(8, 12, 4);
  const cliffMat = new THREE.MeshStandardMaterial({ color: 0xF0F0E0, metalness: 0.1, roughness: 0.7 });
  add(cliffGeo, cliffMat, 0, 0, 0, cliff);

  const strata = [
    { color: 0xF0F0E0, name: 'Chalk' },
    { color: 0xD28D5A, name: 'Siltstone' },
    { color: 0x333333, name: 'Shale' },
    { color: 0xF0E0B0, name: 'Limestone' }
  ];

  const strataGroup = new THREE.Group();
  const strataGeo = new THREE.BoxGeometry(8, 1, 4);
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: strata[i].color, metalness: 0.1, roughness: 0.7 });
    const geo = new THREE.BoxGeometry(8, 1, 4);
    add(geo, mat, 0, i * 1.1, 0, s);
    strataGroup.add(s);
  }

  const cliffRot = new THREE.Group();
  cliffRot.add(strataGroup);
  cliffRot.rotation.x = -Math.PI / 4;
  cliffRot.position.y = 0.5;
  cliff.add(cliffRot);

  const ammoniteGeo = (size, ribCount) => {
    const geo = new THREE.CylinderGeometry(size * 0.8, size * 0.8, size * 2, ribCount, 1);
    const exp = new THREE.ExtrudeGeometry(geo, { depth: 0.1, bevelEnabled: false });
    return exp;
  };

  const ammoniteMat = new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.1, roughness: 0.9 });
  const ammoniteGroup = new THREE.Group();
  const ammonitePos = [
    { x: -2, z: 1.5 },
    { x: 0, z: 1.5 },
    { x: 2, z: 1.5 }
  ];
  for (let i = 0; i < 3; i++) {
    const a = new THREE.Mesh(ammoniteGeo(0.8, 16), ammoniteMat);
    a.position.set(ammonitePos[i].x, -0.5, ammonitePos[i].z);
    a.rotation.x = -Math.PI / 2;
    a.rotation.z = Math.PI / 4;
    a.userData.fossil = true;
    ammoniteGroup.add(a);
  }

  const veinGeo = new THREE.BoxGeometry(0.2, 12, 0.2);
  const veinMat = new THREE.MeshStandardMaterial({ color: 0xFFFFFF, metalness: 0.9, roughness: 0.1 });
  const vein = new THREE.Mesh(veinGeo, veinMat);
  vein.position.set(0, 0, 0);
  vein.rotation.x = -Math.PI / 4;
  vein.rotation.y = Math.PI / 4;
  vein.userData.vein = true;

  const scaleRod = new THREE.Group();
  const rodGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.5);
  const rodMat = new THREE.MeshStandardMaterial({ color: 0xC0A060, metalness: 0.8, roughness: 0.2 });
  const rod = new THREE.Mesh(rodGeo, rodMat);
  rod.position.set(0, 0, 0);
  rod.rotation.x = -Math.PI / 2;
  scaleRod.add(rod);

  const scaleTop = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  const scaleTopMat = new THREE.MeshStandardMaterial({ color: 0xFF0000, metalness: 0.9, roughness: 0.1 });
  const scaleTopMesh = new THREE.Mesh(scaleTop, scaleTopMat);
  scaleTopMesh.position.set(0, 0.05, 0);
  scaleRod.add(scaleTopMesh);

  const scaleBase = new THREE.BoxGeometry(0.1, 0.05, 0.1);
  const scaleBaseMat = new THREE.MeshStandardMaterial({ color: 0xC0A060, metalness: 0.8, roughness: 0.2 });
  const scaleBaseMesh = new THREE.Mesh(scaleBase, scaleBaseMat);
  scaleBaseMesh.position.set(0, -0.05, 0);
  scaleRod.add(scaleBaseMesh);

  beach.add(scaleRod);
  cliff.add(ammoniteGroup);
  cliff.add(vein);
  scene.add(beach);
  scene.add(cliff);

  ui.addSlider('Raking Light Azimuth', -75, 75, 35, 5, (val) => {
    dir.position.set(Math.cos(val * Math.PI / 180), Math.sin(val * Math.PI / 180), 0);
    dir.position.normalize();
    dir.castShadow = true;
  });

  ui.addSlider('Strata Explode Offset', 0.0, 0.6, 0.0, 0.05, (val) => {
    strataGroup.children.forEach((s, i) => {
      s.position.y = i * 1.1 + val * 0.5;
    });
  });

  ui.addToggle('Highlight Fossils & Vein', false, (val) => {
    if (val) {
      ammoniteGroup.children.forEach(a => a.material.emissive.set(0x444444));
      vein.material.emissive.set(0x888888);
    } else {
      ammoniteGroup.children.forEach(a => a.material.emissive.set(0x000000));
      vein.material.emissive.set(0x000000);
    }
  });

  scene.add(new THREE.AmbientLight(0x444444, 0.5));
  camera.position.set(0, 5, 10);
  camera.lookAt(0, 0, 0);
  renderer.setClearColor(0x87CEEB);
}