export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  if (!THREE) throw new Error("THREE is undefined");
  if (!ui) ui = {};

  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ color: 0x88ccaa, roughness: 0.8, metalness: 0.1 });
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x114466, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
  const mudMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.9 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xddddee, roughness: 0.7, metalness: 0.1 });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x225533, roughness: 0.9 });
  const sunMat = new THREE.MeshStandardMaterial({ color: 0xffcc66, transparent: true, opacity: 0.7 });
  const shadowLight = new THREE.DirectionalLight(0xddddee, 1.2); shadowLight.position.set(10, 15, 10); shadowLight.castShadow.mapSize.set(1024, 1024); scene.add(shadowLight);
  const ambientLight = new THREE.HemisphereLight(0x88ccaa, 0x335544, 0.6); scene.add(ambientLight);
  scene.background = new THREE.Color(0x88ccaa);

  // Ground & Banks
  const bankGeo = new THREE.BoxGeometry(10, 0.5, 10); const bankMat = new THREE.MeshStandardMaterial({ color: 0x335533, roughness: 0.9 }); const bank = new THREE.Mesh(bankGeo, bankMat); bank.position.y = 0; scene.add(bank);
  const stepGeo = new THREE.BoxGeometry(1, 0.2, 1); const stepMat = new THREE.MeshStandardMaterial({ color: 0x446644 }); for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(stepGeo, stepMat); s.position.y = 0.2 * i; s.position.x = -5 + i * 1.2; s.userData.isGround = true; scene.add(s); }
  const creekBed = new THREE.Mesh(new THREE.BoxGeometry(10, 0.2, 10), new THREE.MeshStandardMaterial({ color: 0x446644 })); creekBed.position.y = 0; scene.add(creekBed);

  // Upper Pond
  const pondGeo = new THREE.BoxGeometry(8, 2, 8); const pond = new THREE.Mesh(pondGeo, waterMat); pond.position.y = 1.2; pond.userData.isGround = true; scene.add(pond);
  const pondTop = new THREE.Mesh(new THREE.BoxGeometry(8, 0.2, 8), new THREE.MeshStandardMaterial({ color: 0x114466, transparent: true, opacity: 0.8 })); pondTop.position.y = 1.2; scene.add(pondTop);

  // Dam Arch
  const dam = new THREE.Group(); dam.userData.floating = true;
  const damSeg = new THREE.BoxGeometry(0.5, 0.5, 1.5); const damMat = new THREE.MeshStandardMaterial({ color: 0xddddee, roughness: 0.7 }); for (let i = 0; i < 16; i++) {
    const seg = new THREE.Mesh(damSeg, damMat);
    seg.position.x = 0.5 * Math.cos(i * Math.PI / 8) - 4;
    seg.position.z = 0.5 * Math.sin(i * Math.PI / 8) - 4;
    seg.position.y = 0.5;
    dam.add(seg);
  }
  dam.position.y = 0.5; scene.add(dam);

  // Spillway
  const spill = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 10), new THREE.MeshStandardMaterial({ color: 0x114466, transparent: true, opacity: 0.8 })); spill.position.y = 0.2; spill.position.x = 0; spill.position.z = 0; scene.add(spill);

  // Beaver Lodge
  const lodge = new THREE.Group(); lodge.userData.isGround = true;
  const lodgeGeo = new THREE.CylinderGeometry(1.5, 1.5, 2, 8); const lodgeMat = new THREE.MeshStandardMaterial({ color: 0x556644, roughness: 0.8 }); const lodgeMesh = new THREE.Mesh(lodgeGeo, lodgeMat); lodgeMesh.position.y = 1.2; lodge.add(lodgeMesh);
  const lodgeCut = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 1.5, 8), new THREE.MeshStandardMaterial({ color: 0x556644, transparent: true, opacity: 0.5 })); lodgeCut.position.y = 0.8; lodge.add(lodgeCut);
  lodge.position.y = 1.2; scene.add(lodge);

  // Stumps
  const stumpGeo = new THREE.CylinderGeometry(0.3, 0.3, 1.5, 8); const stumpMat = new THREE.MeshStandardMaterial({ color: 0x88ccaa, roughness: 0.7 }); for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(stumpGeo, stumpMat);
    s.position.x = 0.5 + i * 1.5;
    s.position.y = 0.5;
    s.position.z = 0;
    s.userData.isGround = true;
    scene.add(s);
  }

  // Water Level Slider
  ui.addSlider = ui.addSlider || function(name, min, max, val, step, fn) {
    console.log('UI Slider:', name, val);
    fn(val);
  };
  ui.addToggle = ui.addToggle || function(name, val, fn) {
    console.log('UI Toggle:', name, val);
    fn(val);
  };
  ui.addSlider('Upper Pond Water Level', 0.5, 1.35, 1.05, 0.05, (v) => {
    pond.position.y = v;
    pond.scale.set(v, v, v);
    spill.position.y = v - 0.2;
  });

  // Lodge Cutaway Toggle
  ui.addToggle('Lodge Cutaway View', false, (v) => {
    lodgeCut.material.transparent = v;
    lodgeCut.material.opacity = v ? 0.5 : 0.0;
  });

  // Sun Elevation Slider
  ui.addSlider('Woodland Sun Elevation', 12, 72, 40, 5, (v) => {
    shadowLight.position.set(v * 0.01, v * 0.01, v * 0.01);
    shadowLight.intensity = 1.2 + (v - 40) * 0.02;
  });

  // Water Reflections
  const water = new THREE.Mesh(new THREE.BoxGeometry(10, 0.2, 10), waterMat);
  water.position.y = 0.1;
  water.userData.isGround = true;
  scene.add(water);
}