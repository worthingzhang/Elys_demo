export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const chair = new THREE.Group();
  chair.position.y = 0;
  registry.chairBase.parent = chair;
  registry.chairBase.rotation.x = -Math.PI / 2;
  chair.userData.isChair = true;

  const seat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.4, 0.6, 16),
    new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.1, roughness: 0.9 })
  );
  seat.position.y = 0.3;
  chair.add(seat);

  const backrest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.5, 0.8, 16),
    new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.2, roughness: 0.7 })
  );
  backrest.position.y = 0.4;
  backrest.rotation.x = -Math.PI / 2;
  chair.add(backrest);

  const armrests = new THREE.Group();
  for (let i = 0; i < 2; i++) {
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.3, 0.4),
      new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.2, roughness: 0.7 })
    );
    arm.position.set(i * 0.6, 0.1, 0);
    arm.rotation.z = Math.PI / 2;
    armrests.add(arm);
  }
  chair.add(armrests);

  const footrest = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.1, 0.8),
    new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.1, roughness: 0.9 })
  );
  footrest.position.set(0, -0.2, 0);
  footrest.rotation.x = -Math.PI / 2;
  chair.add(footrest);

  registry.chair = chair;

  const vanityGroup = new THREE.Group();
  registry.vanity.parent = vanityGroup;

  const marbleTop = new THREE.Mesh(
    new THREE.BoxGeometry(2, 0.8, 1.5),
    new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 0.1, roughness: 0.3 })
  );
  marbleTop.position.y = 0.4;
  vanityGroup.add(marbleTop);

  const basin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 0.3, 16),
    new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.1, roughness: 0.9 })
  );
  basin.position.set(0, 0.3, 0);
  basin.rotation.x = -Math.PI / 2;
  vanityGroup.add(basin);

  const faucet = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.2, 16),
    new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.9, roughness: 0.1 })
  );
  faucet.position.set(0, 0.4, 0.1);
  faucet.rotation.x = -Math.PI / 2;
  vanityGroup.add(faucet);

  const mirror = new THREE.Mesh(
    new THREE.CircleGeometry(1.2, 32),
    new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.8 })
  );
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.set(0, 0.6, 0);
  vanityGroup.add(mirror);

  const mirrorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.2, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.9, roughness: 0.1 })
  );
  mirrorFrame.position.set(0, 0.6, 0);
  mirrorFrame.rotation.x = -Math.PI / 2;
  vanityGroup.add(mirrorFrame);

  const mirrorLights = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const light = new THREE.PointLight(0xffcc00, 1, 2);
    light.position.set(0.2 * Math.cos(i * Math.PI / 2), 0.2 * Math.sin(i * Math.PI / 2), 0);
    mirrorLights.add(light);
  }
  mirrorLights.position.set(0, 0.6, 0);
  mirrorLights.rotation.x = -Math.PI / 2;
  vanityGroup.add(mirrorLights);

  registry.vanityGroup = vanityGroup;

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 2, 16),
    new THREE.MeshStandardMaterial({ color: 0xff0000, metalness: 0.9, roughness: 0.1 })
  );
  pole.position.set(1.5, 0, 0);
  pole.rotation.x = -Math.PI / 2;
  registry.wall.add(pole);

  const poleStripes = new THREE.Group();
  for (let i = 0; i < 10; i++) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.05, 2),
      new THREE.MeshStandardMaterial({ color: i % 2 ? 0x0000ff : 0x000000 })
    );
    stripe.position.set(0, 0, 0);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.z = i * 0.2;
    stripe.position.y = i * 0.2;
    stripe.rotation.z = Math.PI / 2;
    stripe.rotation.y = i * Math.PI / 2;
    poleStripes.add(stripe);
  }
  poleStripes.position.set(1.5, 0, 0);
  poleStripes.rotation.x = -Math.PI / 2;
  registry.wall.add(poleStripes);

  const cart = new THREE.Group();
  cart.position.set(-1.5, 0, 0);
  cart.rotation.x = -Math.PI / 2;

  const cartBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.2, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.9, roughness: 0.1 })
  );
  cart.add(cartBase);

  const cartTop = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.3, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.9, roughness: 0.1 })
  );
  cartTop.position.y = 0.1;
  cart.add(cartTop);

  const cartItems = new THREE.Group();
  cartItems.position.y = 0.1;
  cart.add(cartItems);

  const clipper = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.1, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.9, roughness: 0.1 })
  );
  cartItems.add(clipper);

  const comb = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.1, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.9, roughness: 0.1 })
  );
  comb.position.set(0.2, 0, 0);
  cartItems.add(comb);

  const bottle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.2, 16),
    new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.9, roughness: 0.1 })
  );
  bottle.position.set(0.4, 0, 0);
  cartItems.add(bottle);

  registry.cart = cart;

  ui.addSlider('Chair Swivel & Recline', 0, 100, 25, 5, (val) => {
    registry.chair.rotation.z = val * 0.0174533;
    registry.chair.rotation.x = -val * 0.0174533;
  });

  ui.addToggle('Mirror & Pole Lights', true, (val) => {
    mirrorLights.children.forEach(l => l.visible = val);
    pole.children.forEach(c => c.material.color.set(val ? 0xff0000 : 0x808080));
  });

  ui.addSlider('Pole Spin Speed', 0, 10, 4, 1, (val) => {
    pole.rotation.z = val * 0.1;
    poleStripes.rotation.z = val * 0.1;
  });

  registry.chair.position.set(0, 0, 0);
  registry.vanityGroup.position.set(0, 0, 0);
  registry.cart.position.set(-1.5, 0, 0);
  registry.pole = pole;
  registry.poleStripes = poleStripes;
  registry.mirrorLights = mirrorLights;
  registry.cart = cart;
  registry.chair = chair;
  registry.vanityGroup = vanityGroup;
  registry.mirror = mirror;
  registry.mirrorFrame = mirrorFrame;
  registry.basin = basin;
  registry.faucet = faucet;
  registry.seat = seat;
  registry.backrest = backrest;
  registry.armrests = armrests;
  registry.footrest = footrest;
  registry.cartBase = cartBase;
  registry.cartTop = cartTop;
  registry.cartItems = cartItems;
  registry.clipper = clipper;
  registry.comb = comb;
  registry.bottle = bottle;

  return { update(dt, elapsed) {} };
}