export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Material polish: bronze guides, chrome springs, and emissive highlights
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x996633, metalness: 0.9, roughness: 0.1 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0x8888a0, metalness: 0.95, roughness: 0.05 });
  const springMat = new THREE.MeshStandardMaterial({ color: 0x0066ff, metalness: 0.8, roughness: 0.1, emissive: 0x0000ff, emissiveIntensity: 1 });

  // Valve guides (bronze) and springs (chrome + emissive)
  registry.valves.forEach((valve, i) => {
    const guide = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.1, 8),
      bronzeMat
    );
    guide.position.y = 0.2;
    valve.add(guide);

    const spring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8),
      springMat
    );
    spring.position.y = 0.2;
    valve.add(spring);
  });

  // Timing pulley index markings (emissive)
  const markings = new THREE.Mesh(
    new THREE.CircleGeometry(0.1, 32),
    new THREE.MeshBasicMaterial({ color: 0x00ff00, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
  );
  markings.rotation.x = -Math.PI / 2;
  markings.position.x = -1.2;
  registry.pulley.add(markings);

  // UI: Add spring compression toggle
  ui.addToggle('Compress Springs', false, (val) => {
    registry.valves.forEach((valve, i) => {
      const spring = valve.children[1];
      spring.material.emissiveIntensity = val ? 2 : 1;
      spring.material.color.setHex(val ? 0xff0000 : 0x0066ff);
    });
  });

  // UI: Add valve lift animation toggle
  ui.addToggle('Animate Valve Lift', false, (val) => {
    registry.autoLift = val;
  });

  // UI: Add camera framing toggle
  ui.addToggle('Hero Framing', false, (val) => {
    camera.position.set(val ? 0 : 0, val ? 2.5 : 2.5, val ? 5 : 5);
    controls.target.set(val ? 0 : 0, val ? 0.5 : 0.5, val ? 0 : 0);
  });

  // Update: Animate valve lift if toggled
  return { update: (dt, elapsed) => {
    if (registry.autoLift) {
      const lift = Math.sin(elapsed * 0.05) * 0.1;
      registry.valves.forEach((valve, i) => {
        const spring = valve.children[1];
        spring.position.y = lift + 0.2;
        spring.rotation.x = lift * 0.5;
      });
    }
  } };
}