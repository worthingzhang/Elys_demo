export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const geo = (t) => new THREE[t + 'Geometry']();
  const mat = (t, m) => new THREE[t]Material(m);
  const add = (geo, mat, x, y, z, parent) => {
    const o = new THREE.Object3D();
    o.geometry = geo;
    o.material = mat;
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };

  scene.background = new THREE.Color(0x1a1a1a);
  const l = new THREE.HemisphereLight(0x404040, 0x808080);
  scene.add(l);
  const l2 = new THREE.DirectionalLight(0xffcc00, 2);
  l2.position.set(0, 5, 0);
  l2.castShadow = true;
  l2.shadow.mapSize.set(1024, 1024);
  scene.add(l2);

  const chair = new THREE.Group();
  chair.userData.floating = true;
  chair.position.y = 0;
  scene.add(chair);

  const chairBase = add(geo('Cylinder'), mat('MeshStandardMaterial', { color: 0x808080 }), 0, 0, 0, chair);
  chairBase.scale.set(0.8, 0.8, 0.8);
  const seat = add(geo('BoxGeometry'), mat('MeshStandardMaterial', { color: 0x333333 }), 0, 0.3, 0, chair);
  seat.scale.set(0.6, 0.4, 0.6);
  const back = add(geo('Cylinder'), mat('MeshStandardMaterial', { color: 0x555555 }), 0, 0.6, 0, chair);
  back.scale.set(0.4, 0.8, 0.4);
  const armL = add(geo('Cylinder'), mat('MeshStandardMaterial', { color: 0x555555 }), -0.3, 0.4, 0, chair);
  armL.scale.set(0.1, 0.3, 0.1);
  const armR = add(geo('Cylinder'), mat('MeshStandardMaterial', { color: 0x555555 }), 0.3, 0.4, 0, chair);
  armR.scale.set(0.1, 0.3, 0.1);
  const foot = add(geo('BoxGeometry'), mat('MeshStandardMaterial', { color: 0x333333 }), 0, 0.1, 0, chair);
  foot.scale.set(0.2, 0.1, 0.2);

  const vanity = new THREE.Group();
  vanity.userData.isGround = true;
  vanity.position.y = 0;
  scene.add(vanity);

  const marble = add(geo('PlaneGeometry'), mat('MeshStandardMaterial', { color: 0xaaaaaa, metalness: 0.1, roughness: 0.4 }), 0, 0, 0, vanity);
  marble.rotation.x = -Math.PI / 2;
  marble.scale.set(2, 0.1, 1.5);
  const basin = add(geo('Cylinder'), mat('MeshStandardMaterial', { color: 0x808080 }), 0, 0.2, 0, vanity);
  basin.scale.set(0.3, 0.1, 0.3);
  const faucet = add(geo('Cylinder'), mat('MeshStandardMaterial', { color: 0x808080 }), 0, 0.3, 0, vanity);
  faucet.scale.set(0.05, 0.1, 0.05);
  const mirror = add(geo('Cylinder'), mat('MeshStandardMaterial', { color: 0x000000, transparent: true, opacity: 0.1 }), 0, 0.5, 0, vanity);
  mirror.scale.set(1.2, 0.05, 1.2);
  mirror.rotation.x = Math.PI / 2;

  const pole = new THREE.Group();
  pole.userData.isGround = true;
  pole.position.y = 0;
  scene.add(pole);
  const poleBase = add(geo('Cylinder'), mat('MeshStandardMaterial', { color: 0x800000 }), 0, 0, 0, pole);
  poleBase.scale.set(0.1, 0.1, 0.1);
  const poleGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.5, 8);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x0000ff, transparent: true, opacity: 0.8 });
  const poleSeg = new THREE.Mesh(poleGeo, poleMat);
  poleSeg.position.y = 0.75;
  poleSeg.rotation.x = Math.PI / 2;
  pole.add(poleSeg);

  const cart = new THREE.Group();
  cart.userData.isGround = true;
  cart.position.y = 0;
  scene.add(cart);
  const cartBase = add(geo('Cylinder'), mat('MeshStandardMaterial', { color: 0x808080 }), 0, 0, 0, cart);
  cartBase.scale.set(0.3, 0.3, 0.3);
  const cartTop = add(geo('BoxGeometry'), mat('MeshStandardMaterial', { color: 0x808080 }), 0, 0.1, 0, cart);
  cartTop.scale.set(0.5, 0.2, 0.5);
  const clipper = add(geo('Cylinder'), mat('MeshStandardMaterial', { color: 0x808080 }), 0, 0.1, 0, cart);
  clipper.scale.set(0.05, 0.1, 0.05);
  const comb = add(geo('Cylinder'), mat('MeshStandardMaterial', { color: 0x808080 }), 0, 0.1, 0, cart);
  comb.scale.set(0.05, 0.1, 0.05);
  const bottle = add(geo('Cylinder'), mat('MeshStandardMaterial', { color: 0x808080 }), 0, 0.1, 0, cart);
  bottle.scale.set(0.05, 0.1, 0.05);

  const floor = add(geo('PlaneGeometry'), mat('MeshStandardMaterial', { color: 0x1a1a1a }), 0, 0, 0, scene);
  floor.rotation.x = -Math.PI / 2;
  floor.scale.set(3, 0.01, 3);

  const lights = [];
  for (let i = 0; i < 4; i++) {
    const l = new THREE.PointLight(0xffcc00, 1);
    l.position.set(0, 0.5, 0.2 * i);
    l.castShadow = true;
    l.shadow.mapSize.set(1024, 1024);
    scene.add(l);
    lights.push(l);
  }

  ui.addSlider('Chair Swivel & Recline', 0, 100, 25, 5, (v) => {
    chair.rotation.z = (v * Math.PI) / 180;
    back.rotation.x = (v * Math.PI) / 180;
  });

  ui.addToggle('Mirror & Pole Lights', true, (v) => {
    lights.forEach(l => l.visible = v);
    mirror.material.opacity = v ? 0.1 : 0;
    poleSeg.material.opacity = v ? 0.8 : 0;
  });

  ui.addSlider('Pole Spin Speed', 0, 10, 4, 1, (v) => {
    pole.rotation.y = v * 0.1;
    poleSeg.rotation.y = v * 0.1;
  });

  const update = (dt, elapsed) => {
    chair.rotation.z += 0.01;
    back.rotation.x += 0.01;
    pole.rotation.y += 0.01;
    poleSeg.rotation.y += 0.01;
  };

  return update;
}