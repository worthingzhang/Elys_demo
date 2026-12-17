export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, SphereGeometry, CylinderGeometry, MeshStandardMaterial, Mesh, Group, BufferGeometry, Line, LineBasicMaterial, Color, Points, PointsMaterial, PlaneGeometry, Shape, ExtrudeGeometry, TextGeometry, FontLoader } = THREE;
  const fontLoader = new FontLoader();
  const mat = (t) => new MeshStandardMaterial({ color: t, roughness: 0.1, metalness: 0.8 });
  const add = (geo, mat, x, y, z, parent) => {
    const m = new Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  const cabinet = new Group();
  cabinet.userData.isGround = true;
  cabinet.position.y = 0;

  // Lower arcade cabinet plinth
  const plinthGeo = new BoxGeometry(1.2, 0.15, 0.8);
  const plinthMat = mat(0x88ccff); // pastel mint
  add(plinthGeo, plinthMat, 0, 0, 0, cabinet);

  // Front recessed prize-retrieval flap
  const flapGeo = new BoxGeometry(0.3, 0.05, 0.4);
  const flapMat = mat(0xffccaa); // coral
  add(flapGeo, flapMat, 0, 0.05, 0, cabinet);

  // Miniature joystick
  const joyGeo = new CylinderGeometry(0.03, 0.04, 0.15);
  const joyMat = mat(0x88ccff);
  add(joyGeo, joyMat, 0.1, 0.05, 0, cabinet);
  const joyCap = new Mesh(new SphereGeometry(0.02), mat(0xffccaa));
  joyCap.position.y = 0.15;
  add(joyCap, joyMat, 0.1, 0.05, 0, cabinet);

  // Push button
  const btnGeo = new CylinderGeometry(0.02, 0.03, 0.08);
  const btnMat = mat(0xffccaa);
  add(btnGeo, btnMat, 0.1, 0.05, 0, cabinet);
  const btnCap = new Mesh(new SphereGeometry(0.015), mat(0x88ccff));
  btnCap.position.y = 0.08;
  add(btnCap, btnMat, 0.1, 0.05, 0, cabinet);

  // Coin slot
  const slotGeo = new BoxGeometry(0.05, 0.02, 0.1);
  const slotMat = mat(0x88ccff);
  add(slotGeo, slotMat, 0.1, 0.05, 0, cabinet);

  // Corner pillars (4)
  const pillarGeo = new BoxGeometry(0.05, 0.8, 0.05);
  const pillarMat = mat(0x88ccff);
  const pillars = [];
  for (let i = 0; i < 4; i++) {
    const p = new Mesh(pillarGeo, pillarMat);
    p.position.set(
      i % 2 ? 0.5 : -0.5,
      i < 2 ? 0.4 : 0.4,
      i % 2 ? 0.5 : -0.5
    );
    cabinet.add(p);
    pillars.push(p);
  }

  // Marquee crown canopy
  const canopyGeo = new BoxGeometry(1.2, 0.2, 1.2);
  const canopyMat = mat(0x88ccff);
  const canopy = new Mesh(canopyGeo, canopyMat);
  canopy.position.y = 0.8;
  cabinet.add(canopy);

  // Marquee LEDs (glow toggle)
  const ledGeo = new BoxGeometry(0.02, 0.05, 0.02);
  const ledMat = mat(0xffccaa);
  const leds = [];
  for (let i = 0; i < 4; i++) {
    const l = new Mesh(ledGeo, ledMat);
    l.position.set(
      i % 2 ? 0.5 : -0.5,
      0.8,
      i % 2 ? 0.5 : -0.5
    );
    l.userData.isLight = true;
    l.visible = true;
    canopy.add(l);
    leds.push(l);
  }

  // Side viewing panes (4)
  const paneGeo = new BoxGeometry(0.02, 0.8, 0.02);
  const paneMat = mat(0x88ccff);
  const panes = [];
  for (let i = 0; i < 4; i++) {
    const p = new Mesh(paneGeo, paneMat);
    p.position.set(
      i % 2 ? 0.5 : -0.5,
      0.4,
      i % 2 ? 0.5 : -0.5
    );
    p.rotation.x = Math.PI / 2;
    cabinet.add(p);
    panes.push(p);
  }

  // Prize chamber deck
  const deckGeo = new BoxGeometry(0.8, 0.1, 0.8);
  const deckMat = mat(0x88ccff);
  const deck = new Mesh(deckGeo, deckMat);
  deck.position.y = 0.05;
  cabinet.add(deck);

  // Prize capsules (14)
  const capsuleGeo = new SphereGeometry(0.04, 16, 16);
  const capsuleMat = mat(0xffccaa);
  const capsules = [];
  const colors = [
    0xffccaa, 0xffddff, 0xffccff, 0xffddff, 0xffccff,
    0xffddff, 0xffccff, 0xffddff, 0xffccff, 0xffddff,
    0xffccff, 0xffddff, 0xffccff, 0xffddff, 0xffccff
  ];
  for (let i = 0; i < 14; i++) {
    const c = new Mesh(capsuleGeo, new MeshStandardMaterial({ color: colors[i], roughness: 0.2, metalness: 0.1 }));
    c.position.set(
      (i % 4 - 1.5) * 0.2,
      0.05,
      (Math.floor(i / 4) - 1.5) * 0.2
    );
    deck.add(c);
    capsules.push(c);
  }

  // Corner drop chute
  const chuteGeo = new BoxGeometry(0.05, 0.2, 0.05);
  const chuteMat = mat(0x88ccff);
  const chute = new Mesh(chuteGeo, chuteMat);
  chute.position.set(0.5, 0.05, 0.5);
  cabinet.add(chute);

  // Overhead gantry carriage (X/Z)
  const gantryGeo = new BoxGeometry(0.2, 0.05, 0.2);
  const gantryMat = mat(0x88ccff);
  const gantry = new Mesh(gantryGeo, gantryMat);
  gantry.position.y = 0.8;
  cabinet.add(gantry);

  // Drop cord
  const cordGeo = new BufferGeometry();
  cordGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0.5, 0, 0, 0], 3));
  const cordMat = new LineBasicMaterial({ color: 0x88ccff });
  const cord = new Line(cordGeo, cordMat);
  cord.position.y = 0.8;
  cabinet.add(cord);

  // Grabber claw (3-prong)
  const clawGeo = new BoxGeometry(0.05, 0.05, 0.05);
  const clawMat = mat(0x88ccff);
  const claw = new Mesh(clawGeo, clawMat);
  claw.position.y = 0.8;
  cabinet.add(claw);

  // Lights
  const ambient = new THREE.AmbientLight(0xffffff, 0.5);
  scene.add(ambient);
  const directional = new THREE.DirectionalLight(0xffccaa, 1);
  directional.position.set(0, 1, 0);
  scene.add(directional);
  const hemi = new THREE.HemisphereLight(0xffccaa, 0x88ccff, 1);
  hemi.position.set(0, 1, 0);
  scene.add(hemi);

  // Camera
  camera.position.set(0, 1.5, 2);
  camera.lookAt(0, 0, 0);

  // Renderer
  renderer.setClearColor(0x88ccff);
  renderer.setSize(1024, 1024);

  // UI controls
  ui.addSlider('Claw Position X', -0.9, 0.9, 0.15, 0.1, (v) => {
    gantry.position.x = v;
    cord.position.x = v;
    claw.position.x = v;
  });
  ui.addSlider('Claw Drop & Grab', 0, 100, 35, 5, (v) => {
    const scale = 0.01 * v;
    claw.scale.set(scale, scale, scale);
    claw.position.y = 0.8 - scale * 0.5;
  });
  ui.addToggle('Arcade Marquee Glow', true, (v) => {
    leds.forEach(l => l.visible = v);
  });

  // Add cabinet to scene
  scene.add(cabinet);
}