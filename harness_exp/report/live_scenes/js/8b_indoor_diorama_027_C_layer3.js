export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const table = registry.mainStructure;
  const ground = registry.ground;
  const lamp = registry.lamp;
  const cueGroup = registry.cueGroup;
  const shadeGroup = registry.shadeGroup;
  const balls = registry.balls;
  const pockets = registry.pockets;

  // Add fine details: pocket rims, ball highlights, cue tips
  pockets.forEach(p => p.material.color.set(0x000000));
  balls.forEach(b => {
    b.material.metalness = 0.9;
    b.material.roughness = 0.1;
    b.material.emissive.set(0x000000);
    b.material.emissiveIntensity = 0.1;
  });

  // Add cue tips (small cones on top of cues)
  const tipGeo = new THREE.ConeGeometry(0.01, 0.03, 8);
  const tipMat = new THREE.MeshStandardMaterial({ color: 0x000000 });
  cueGroup.children.forEach(cue => {
    const tip = new THREE.Mesh(tipGeo, tipMat);
    tip.position.y = 0.8;
    cue.add(tip);
  });

  // Add ball highlights (emissive glow)
  balls.forEach(b => {
    const glow = new THREE.PointLight(0x00ff00, 0.5, 1);
    b.add(glow);
  });

  // Add lamp base detail (brass plate)
  const baseGeo = new THREE.PlaneGeometry(0.1, 0.1);
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x996600 });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.rotation.x = -Math.PI / 2;
  lamp.add(baseMesh);

  // Add ambient occlusion for depth
  const ao = new THREE.AmbientLight(0x333333, 0.2);
  scene.add(ao);

  // Camera framing: pull back slightly for hero view
  camera.position.set(0, 2.2, 5.5);
  controls.target.set(0, 0.5, 0);

  // UI: Add cue ball highlight toggle
  ui.addToggle('Cue Ball Glow', true, (val) => {
    balls.forEach(b => {
      const glow = b.children[0];
      glow.intensity = val ? 0.5 : 0;
    });
  });

  // UI: Add pocket highlight toggle
  ui.addToggle('Pocket Glow', true, (val) => {
    pockets.forEach(p => {
      p.material.emissive.set(val ? 0x00ff00 : 0x000000);
      p.material.emissiveIntensity = val ? 1 : 0;
    });
  });

  // UI: Add table edge highlight toggle
  ui.addToggle('Table Edge Glow', true, (val) => {
    const tableTop = table.children[0].children[0];
    tableTop.material.emissive.set(val ? 0x008000 : 0x000000);
    tableTop.material.emissiveIntensity = val ? 0.3 : 0;
  });

  // Optional: Add subtle animation for lamp shades
  const animateShades = () => {
    shadeGroup.children.forEach((shade, i) => {
      shade.rotation.z = i * 0.5;
    });
  };
  animateShades();

  return { update(dt, elapsed) {
    if (elapsed > 0) {
      shadeGroup.rotation.y += 0.005;
      animateShades();
    }
  } };
}