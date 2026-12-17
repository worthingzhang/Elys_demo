export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.5, metalness: 0.35 }, o));
  const chrome = M(0xbfc4cc, { metalness: 0.95, roughness: 0.25 });
  const leather = M(0x2a1a10, { roughness: 0.9 });
  const marble = M(0xd8d2c8, { roughness: 0.85, metalness: 0.05 });
  const dark = M(0x1a1410, { roughness: 0.6 });
  const tile = M(0xf2f0e8, { roughness: 0.9 });
  const tileG = M(0x2a241c, { roughness: 0.9 });
  const glass = M(0x88aacc, { roughness: 0.15, metalness: 0.1 });
  const red = M(0xc0392b, { roughness: 0.35 });
  const blue = M(0x2a5a8a, { roughness: 0.35 });
  const white = M(0xf2efe8, { roughness: 0.4 });

  scene.background = new THREE.Color(0x14100c);
  scene.add(new THREE.HemisphereLight(0xffd9a0, 0x2a1a10, 0.7));
  const key = new THREE.DirectionalLight(0xfff2d0, 1.6);
  key.position.set(3, 6, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -4; key.shadow.camera.right = 4; key.shadow.camera.top = 4; key.shadow.camera.bottom = -4;
  scene.add(key);
  const fill = new THREE.PointLight(0xffb066, 2.2, 12); fill.position.set(0, 2.5, 0); scene.add(fill);

  const floor = add(new THREE.CylinderGeometry(6, 6, 0.15, 64), tile, 0, -0.075, 0, scene);
  floor.rotation.x = -Math.PI / 2; floor.userData.isGround = true;
  const wall = add(new THREE.BoxGeometry(6, 3.2, 0.15), dark, 0, 1.6, -3.2, scene);
  const wains = add(new THREE.BoxGeometry(6, 2.2, 0.15), dark, 0, 1.1, -3.2, scene);
  const counter = add(new THREE.BoxGeometry(2.6, 0.12, 1.4), marble, 0, 1.6, -1.1, scene);
  const basin = add(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 24), M(0x9aa0a6, { roughness: 0.85 }), 0, 1.62, -0.95, scene);
  const faucet = add(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 12), chrome, 0, 1.74, -0.95, scene);
  const mirror = add(new THREE.CylinderGeometry(1.1, 1.1, 0.06, 48), glass, 0, 1.66, -0.95, scene);
  mirror.rotation.x = Math.PI / 2; mirror.userData.floating = true;
  const bulb = new THREE.PointLight(0xffb066, 1.4, 3); bulb.position.set(0, 1.7, -0.9); scene.add(bulb);
  const bulb2 = new THREE.PointLight(0xffb066, 1.4, 3); bulb2.position.set(0, 1.7, 0.9); scene.add(bulb2);

  const pole = new THREE.Group(); pole.position.set(-1.6, 0, -1.1); scene.add(pole);
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 12), chrome, 0, 0.06, 0, pole);
  const poleSeg = add(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 12), red, 0, 0.9, 0, pole);
  poleSeg.rotation.x = Math.PI / 2;
  const stripe = add(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 12), white, 0, 0.9, 0, pole);
  stripe.rotation.x = Math.PI / 2;
  const stripe2 = add(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 12), blue, 0, 0.9, 0, pole);
  stripe2.rotation.x = Math.PI / 2;

  const cart = new THREE.Group(); cart.position.set(1.6, 0, -1.1); scene.add(cart);
  add(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 20), chrome, 0, 0.03, 0, cart);
  add(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 20), chrome, 0, 0.03, 0, cart).rotation.y = Math.PI;
  add(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 20), chrome, 0, 0.03, 0, cart).rotation.z = Math.PI;
  add(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 20), chrome, 0, 0.03, 0, cart).rotation.x = Math.PI;
  add(new THREE.BoxGeometry(0.6, 0.06, 0.5), chrome, 0, 0.36, 0, cart);
  add(new THREE.BoxGeometry(0.6, 0.06, 0.5), chrome, 0, 0.36, 0, cart).rotation.y = Math.PI;
  add(new THREE.BoxGeometry(0.6, 0.06, 0.5), chrome, 0, 0.36, 0, cart).rotation.z = Math.PI;
  add(new THREE.BoxGeometry(0.6, 0.06, 0.5), chrome, 0, 0.36, 0, cart).rotation.x = Math.PI;
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12), chrome, -0.25, 0.36, 0, cart);
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12), chrome, 0.25, 0.36, 0, cart);
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12), chrome, -0.25, 0.36, 0, cart).rotation.y = Math.PI;
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12), chrome, 0.25, 0.36, 0, cart).rotation.y = Math.PI;

  const chair = new THREE.Group(); chair.position.set(0, 0, 1.1); scene.add(chair);
  add(new THREE.CylinderGeometry(0.55, 0.55, 0.35, 24), chrome, 0, 0.175, 0, chair);
  add(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 24), leather, 0, 0.32, 0, chair);
  add(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 24), leather, 0, 0.32, 0, chair).rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 24), leather, 0, 0.32, 0, chair).rotation.y = Math.PI;
  add(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 24), leather, 0, 0.32, 0, chair).rotation.z = Math.PI;
  add(new THREE.BoxGeometry(0.3, 0.06, 0.3), chrome, -0.25, 0.32, 0, chair);
  add(new THREE.BoxGeometry(0.3, 0.06, 0.3), chrome, 0.25, 0.32, 0, chair);
  add(new THREE.BoxGeometry(0.3, 0.06, 0.3), chrome, -0.25, 0.32, 0, chair).rotation.y = Math.PI;
  add(new THREE.BoxGeometry(0.3, 0.06, 0.3), chrome, 0.25, 0.32, 0, chair).rotation.y = Math.PI;
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 12), chrome, 0, 0.32, 0, chair);
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 12), chrome, 0, 0.32, 0, chair).rotation.y = Math.PI;

  camera.position.set(4.5, 3.5, 5.5); camera.lookAt(0, 1.2, 0);
  controls.target.set(0, 1.2, 0); controls.update();

  let spin = 0, recline = 0.35, lights = true;
  const apply = () => {
    chair.rotation.y = spin * Math.PI / 180;
    chair.rotation.x = -recline;
    mirror.material.opacity = lights ? 0.12 : 0.02;
    bulb.intensity = lights ? 1.4 : 0;
    bulb2.intensity = lights ? 1.4 : 0;
    poleSeg.material.color.set(lights ? 0xffb066 : 0x2a5a8a);
    stripe.material.color.set(lights ? 0xffb066 : 0x2a5a8a);
    stripe2.material.color.set(lights ? 0xffb066 : 0x2a5a8a);
  };
  apply();

  ui.addSlider('Chair Swivel & Recline', 0, 100, 25, 5, v => { spin = v; apply(); });
  ui.addToggle('Mirror & Pole Lights', true, v => { lights = v; apply(); });
  ui.addSlider('Pole Spin Speed', 0, 10, 4, 1, v => { spin = v; apply(); });

  return { update(dt, t) { spin += dt * 0.5; apply(); pole.rotation.y += dt * 0.5