export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (geo, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.7, metalness: 0.1 }, o));
  const snow = M(0xdfe8f2, { roughness: 0.95, metalness: 0.05, flatShading: true });
  const rock = M(0x8a8f96, { roughness: 0.9 });
  const steel = M(0x3a4a55, { metalness: 0.85, roughness: 0.35 });
  const wood = M(0x6b5a44, { roughness: 0.85 });
  const glass = M(0xbfe3ff, { roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.35 });
  const pc = M(0xbfe3ff, { roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.18 });
  const red = M(0xc0392b, { roughness: 0.7 });
  const blue = M(0x2a7bdf, { roughness: 0.7 });

  scene.background = new THREE.Color(0x1a3a6a);
  scene.fog = new THREE.Fog(0x1a3a6a, 60, 160);

  // Ground terrace + twin piers
  const base = new THREE.Group(); scene.add(base);
  add(new THREE.BoxGeometry(26, 1.2, 16), snow, 0, 0.6, 0, base);
  add(new THREE.BoxGeometry(2.4, 1.2, 2.4), rock, -7.5, 0.6, 0, base);
  add(new THREE.BoxGeometry(2.4, 1.2, 2.4), rock, 7.5, 0.6, 0, base);
  add(new THREE.BoxGeometry(2.6, 0.3, 2.6), steel, -7.5, 1.35, 0, base);
  add(new THREE.BoxGeometry(2.6, 0.3, 2.6), steel, 7.5, 1.35, 0, base);

  // Judges tower plinth + timber frame
  const tower = new THREE.Group(); scene.add(tower);
  add(new THREE.BoxGeometry(4.2, 1.6, 4.2), rock, 14, 0.8, 0, tower);
  add(new THREE.BoxGeometry(3.6, 3.2, 3.6), wood, 14, 2.4, 0, tower);
  add(new THREE.BoxGeometry(3.4, 2.6, 3.4), glass, 14, 4.0, 0, tower);

  // Inrun chute: curved concrete deck + steel rails + windshields
  const chute = new THREE.Group(); scene.add(chute);
  const deck = add(new THREE.BoxGeometry(1.6, 0.5, 1.6), rock, 0, 0, 0, chute);
  deck.rotation.z = -0.12;
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7), steel, 0, 0.55, 0, chute);
  add(new THREE.BoxGeometry(1.7, 0.08, 1.7