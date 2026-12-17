export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ color: 0x888888 });
  const add = (geo, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
  };

  // Ground: layered rock cliff massif
  const cliff = new THREE.Group();
  cliff.userData.isGround = true;
  for (let i = 0; i < 5; i++) {
    const s = new THREE.BoxGeometry(20 + i*2, 2 + i*0.5, 10 + i*2);
    const m = new THREE.MeshStandardMaterial({ color: 0x664422, metalness: 0.2, roughness: 0.8 });
    const b = new THREE.Mesh(s, m);
    b.position.y = i * 0.5;
    cliff.add(b);
  }
  scene.add(cliff);

  // Concrete anchor piers (y=0)
  const pierGeo = new THREE.BoxGeometry(4, 8, 4);
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.8 });
  const pierL = new THREE.Group();
  pierL.userData.isGround = true;
  add(pierGeo, pierMat, -10, 0, 0, pierL);
  add(pierGeo, pierMat, 10, 0, 0, pierL);
  scene.add(pierL);

  // Steel girder loop (horseshoe)
  const girderGeo = new THREE.BoxGeometry(2, 0.2, 12);
  const girderMat = new THREE.MeshStandardMaterial({ color: 0x666666, metalness: 0.9 });
  const girder = new THREE.Group();
  girder.userData.floating = true;
  add(girderGeo, girderMat, 0, 2, 0, girder);
  girder.rotation.x = -Math.PI/2;
  girder.position.y = 2;
  scene.add(girder);

  // Glass walkway panels
  const glassGeo = new THREE.PlaneGeometry(10, 1);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x00ccff, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
  const glass = new THREE.Group();
  glass.userData.floating = true;
  for (let i = 0; i < 10; i++) {
    const p = new THREE.Mesh(glassGeo, glassMat);
    p.position.set(i - 4.5, 0.1, 0);
    glass.add(p);
  }
  glass.position.y = 1.5;
  glass.rotation.x = -Math.PI/2;
  scene.add(glass);

  // Railing posts
  const railGeo = new THREE.CylinderGeometry(0.1, 0.1, 2);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x888888 });
  const rail = new THREE.Group();
  rail.userData.floating = true;
  for (let i = -4; i <= 5; i++) {
    const r = new THREE.Mesh(railGeo, railMat);
    r.position.set(i, 1.5, 0);
    rail.add(r);
  }
  rail.position.y = 1.5;
  rail.rotation.x = -Math.PI/2;
  scene.add(rail);

  // Tension rods
  const rodGeo = new THREE.CylinderGeometry(0.05, 0.05, 10);
  const rodMat = new THREE.MeshStandardMaterial({ color: 0x888888 });
  const rod = new THREE.Group();
  rod.userData.floating = true;
  const rod1 = new THREE.Mesh(rodGeo, rodMat);
  rod1.position.set(0, 2, 10);
  rod1.rotation.z = Math.PI/2;
  rod.add(rod1);
  const rod2 = new THREE.Mesh(rodGeo, rodMat);
  rod2.position.set(0, 2, -10);
  rod2.rotation.z = -Math.PI/2;
  rod.add(rod2);
  scene.add(rod);

  // Lights
  const light = new THREE.HemisphereLight(0xffbb00, 0x333333, 0.5);
  scene.add(light);
  const dirLight = new THREE.DirectionalLight(0xffcc00, 1);
  dirLight.position.set(0, 10, 5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  scene.add(dirLight);

  // UI
  ui.addSlider('Glass Tint Clarity', 0.15, 0.85, 0.35, 0.05, (v) => {
    glassMat.opacity = v;
  });
  ui.addToggle('Rim Safety Lights', true, (v) => {
    const lights = [];
    for (let i = -4; i <= 5; i++) {
      const l = new THREE.PointLight(0xffaa00, 0.5, 5);
      l.position.set(i, 1.5, 0);
      scene.add(l);
      lights.push(l);
    }
    lights.forEach(l => l.visible = v);
  });
  ui.addSlider('Sun Elevation', 8, 65, 24, 3, (v) => {
    dirLight.position.set(0, v, 5);
  });

  // Update
  return (dt, elapsed) => {
    // No update needed for static scene
  };
}