export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.7, metalness: 0.6 }, o));
  const rock = M(0x8a6a4a, { roughness: 0.95 }), steel = M(0x9aa0a6, { metalness: 0.95, roughness: 0.35 }), glass = M(0x1a9fbf, { transparent: true, opacity: 0.35, roughness: 0.15, metalness: 0.1 });

  scene.background = new THREE.Color(0x1a2a3a);
  scene.add(new THREE.HemisphereLight(0xffd9a0, 0x2a2a30, 0.7));
  const sun = new THREE.DirectionalLight(0xffb066, 1.6);
  sun.position.set(14, 24, 10); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -30; sun.shadow.camera.right = 30; sun.shadow.camera.top = 30; sun.shadow.camera.bottom = -30;
  scene.add(sun);

  // Grounded cliff massif
  const cliff = new THREE.Group(); cliff.userData.isGround = true; scene.add(cliff);
  add(new THREE.BoxGeometry(32, 14, 22), rock, 0, 7, 0, cliff);
  add(new THREE.BoxGeometry(26, 10, 16), rock, 0, 11, 0, cliff);
  add(new THREE.BoxGeometry(20, 6, 12), rock, 0, 14, 0, cliff);
  add(new THREE.BoxGeometry(14, 4, 8), rock, 0, 16, 0, cliff);

  // Twin concrete piers flush on ledge
  const pierMat = M(0x555a5e, { roughness: 0.9, metalness: 0.3 });
  add(new THREE.BoxGeometry(4, 9, 4), pierMat, -9, 13, 0, cliff);
  add(new THREE.BoxGeometry(4, 9, 4), pierMat, 9, 13, 0, cliff);

  // Rear tension masts
  add(new THREE.CylinderGeometry(0.5, 0.5, 10, 12), steel, -9, 19, 0, cliff);
  add(new THREE.CylinderGeometry(0.5, 0.5, 10, 12), steel, 9, 19, 0, cliff);

  // Horseshoe steel girder loop (level, spans piers, projects beyond drop-off)
  const loop = new THREE.Group(); loop.position.set(0, 13, 0); scene.add(loop);
  add(new THREE.BoxGeometry(2, 0.5, 22), steel, 0, 0.25, 0, loop);
  add(new THREE.BoxGeometry(22, 0.5, 2), steel, 0, 0.75, 10, loop);
  add(new THREE.BoxGeometry(22, 0.5, 2), steel, 0, 0.75, -10, loop);

  // Glass walkway panels flush inside box frame
  const walk = new THREE.Group(); walk.position.set(0, 13, 0); scene.add(walk);
  add(new THREE.BoxGeometry(2, 0.3, 22), glass, 0, 0.15, 0, walk);
  add(new THREE.BoxGeometry(22, 0.3, 2), glass, 0, 0.45, 10, walk);
  add(new THREE.BoxGeometry(22, 0.3, 2), glass, 0, 0.45, -10, walk);

  // Vertical railing stanchions on outer rim
  const railMat = M(0x888d92, { roughness: 0.7 });
  for (let i = -10; i <= 10; i++) {
    const r = add(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 10), railMat, i, 13.5, 0, loop);
    r.rotation.z = Math.PI / 2;
  }

  // Diagonal tension tie-back rods from rear masts to mid-loop clevises
  const rodMat = M(0x6b7075, { roughness: 0.5 });
  add(new THREE.CylinderGeometry(0.06, 0.06, 16, 8), rodMat, -9, 19, 0, cliff);
  add(new THREE.CylinderGeometry(0.06, 0.06, 16, 8), rodMat, 9, 19, 0, cliff);

  // Rim safety lights on outer rim
  const rimLights = [];
  for (let i = -10; i <= 10; i++) {
    const l = new THREE.PointLight(0xffaa33, 0.6, 12); l.position.set(i, 13.5, 0);
    scene.add(l); rimLights.push(l);
  }

  camera.position.set(16, 12, 22); camera.lookAt(0, 4, 0);
  controls.target.set(0, 4, 0); controls.update();

  ui.addSlider('Glass Tint Clarity', 0.15, 0.85, 0.35, 0.05, (v) => { glass.opacity = v; });
  ui.addToggle('Rim Safety Lights', true, (v) => { rimLights.forEach(l => l.visible = v); });
  ui.addSlider('Sun Elevation', 8, 65, 24, 3, (v) => { sun.position.y = v; });

  return { update() {} };
}