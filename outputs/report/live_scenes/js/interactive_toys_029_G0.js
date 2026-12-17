export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const geo = new THREE.PlaneGeometry(2, 2);
  const mat = new THREE.MeshStandardMaterial({ color: 0xff6666, metalness: 0.1, roughness: 0.8 });
  const plinth = new THREE.Group();
  plinth.userData.isGround = true;
  plinth.position.y = 0;
  plinth.add(new THREE.Mesh(geo, mat));
  plinth.scale.set(1.2, 0.1, 1.2);
  plinth.rotation.x = -Math.PI / 2;
  scene.add(plinth);

  const frame = new THREE.Group();
  frame.userData.isGround = true;
  frame.position.y = 0;
  frame.add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 1.2), new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.9 })));
  frame.position.z = 0.5;
  frame.position.x = 0;
  scene.add(frame);

  const miura = new THREE.Group();
  miura.userData.floating = true;
  miura.position.y = 0;
  miura.position.z = 0;
  miura.position.x = 0;

  const panelSize = 0.5;
  const panels = [];
  for (let i = 0; i < 16; i++) {
    const x = (i % 4 - 1.5) * panelSize;
    const z = Math.floor(i / 4) * panelSize;
    const p = new THREE.Mesh(
      new THREE.ParallelogramGeometry(panelSize, panelSize, 0, Math.PI / 4),
      new THREE.MeshStandardMaterial({ color: 0xff6666, metalness: 0.1, roughness: 0.8 })
    );
    p.position.set(x, 0, z);
    p.userData.panel = true;
    miura.add(p);
    panels.push(p);
  }

  const creaseMat = new THREE.MeshStandardMaterial({ color: 0x333333, transparent: true, opacity: 0.5 });
  for (let i = 0; i < 16; i++) {
    const x = (i % 4 - 1.5) * panelSize;
    const z = Math.floor(i / 4) * panelSize;
    const crease = new THREE.Mesh(
      new THREE.PlaneGeometry(0.02, panelSize),
      creaseMat
    );
    crease.position.set(x, 0, z);
    crease.rotation.x = -Math.PI / 2;
    miura.add(crease);
  }

  const protractor = new THREE.Mesh(
    new THREE.CircleGeometry(0.05, 8),
    new THREE.MeshStandardMaterial({ color: 0x888888, transparent: true, opacity: 0.7 })
  );
  protractor.position.set(0, 0, 0.05);
  protractor.rotation.x = -Math.PI / 2;
  scene.add(protractor);

  const light = new THREE.HemisphereLight(0x888888, 0x444444, 1);
  scene.add(light);
  const dirLight = new THREE.DirectionalLight(0xffffff, 1);
  dirLight.position.set(0, 1, 1);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  scene.add(dirLight);

  const updateMiura = (angle) => {
    const rad = (angle * Math.PI) / 180;
    miura.rotation.x = rad;
    miura.rotation.z = rad;
    miura.rotation.y = 0;
    panels.forEach(p => {
      p.rotation.x = rad;
      p.rotation.z = rad;
    });
  };

  ui.addSlider('Miura Fold Angle', 5, 82, 42, 2, updateMiura);
  ui.addToggle('Dual-Tone / Wire Creases', false, () => {
    panels.forEach(p => {
      p.material.color.set(p.material.color === new THREE.Color(0xff6666) ? 0xffffff : 0xff6666);
    });
    creaseMat.transparent = !creaseMat.transparent;
    creaseMat.opacity = creaseMat.transparent ? 0.3 : 0.5;
  });
  ui.addButton('Flat Sheet / Accordion', () => {
    const flat = Math.random() > 0.5;
    miura.rotation.x = flat ? 0 : Math.PI / 4;
    miura.rotation.z = flat ? 0 : Math.PI / 4;
    panels.forEach(p => {
      p.rotation.x = flat ? 0 : Math.PI / 4;
      p.rotation.z = flat ? 0 : Math.PI / 4;
    });
  });

  scene.add(miura);
  scene.add(frame);
  scene.add(plinth);
}