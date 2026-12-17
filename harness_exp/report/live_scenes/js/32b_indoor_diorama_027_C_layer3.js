export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const mainStructure = registry.mainStructure;
  const balls = registry.balls;
  const lampShades = registry.lampShades;
  const lampRod = registry.lampRod;
  const cueRack = registry.cueRack;
  const felt = registry.felt;

  // Add emissive glow to lamp shades (only when toggled)
  lampShades.traverse(child => {
    if (child.isMesh && child.material) {
      child.material.emissive = new THREE.Color(0x004400);
      child.material.emissiveIntensity = 0;
    }
  });

  // Add warm spotlight lights under lamp shades
  const spotLights = [];
  for (let i = 0; i < 3; i++) {
    const spotLight = new THREE.SpotLight(0xffaa66, 0, 5, Math.PI / 4, 0.5);
    spotLight.position.set(i === 0 ? -0.5 : i === 1 ? 0 : 0.5, 2.5, 0);
    spotLight.target.position.set(0, 0.05, 0);
    spotLight.castShadow = true;
    spotLight.shadow.mapSize.set(512, 512);
    scene.add(spotLight);
    scene.add(spotLight.target);
    spotLights.push(spotLight);
  }
  registry.spotLights = spotLights;

  // Add subtle rim light to table legs
  const legRimLights = [];
  const legs = mainStructure.children.filter(c => c.isMesh && c.material.color.getHex() === 0x5c2a00 && c.position.y > 0.4);
  legs.forEach(leg => {
    const rimLight = new THREE.PointLight(0x804000, 0.3, 1);
    rimLight.position.copy(leg.position);
    rimLight.position.y += 0.1;
    scene.add(rimLight);
    legRimLights.push(rimLight);
  });
  registry.legRimLights = legRimLights;

  // Add playing cue stick behind cue ball
  const cueStick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 1.5, 16),
    new THREE.MeshStandardMaterial({ color: 0x5c2a00, roughness: 0.7, metalness: 0.2 })
  );
  cueStick.position.set(0, 0.18, 0.8);
  cueStick.rotation.x = Math.PI / 2;
  mainStructure.add(cueStick);
  registry.cueStick = cueStick;

  // UI Controls
  ui.addToggle('Three-Shade Lamp', true, (on) => {
    lampShades.traverse(child => {
      if (child.isMesh) {
        child.material.emissiveIntensity = on ? 0.8 : 0;
      }
    });
    spotLights.forEach(light => {
      light.intensity = on ? 1 : 0;
    });
  });

  ui.addButton('Break Rack Formation', () => {
    const validPositions = [
      [-0.8, 0.18, -2.0], [-0.6, 0.18, -1.8], [-0.4, 0.18, -1.6], [-0.2, 0.18, -1.4],
      [0.0, 0.18, -1.2], [0.2, 0.18, -1.0], [0.4, 0.18, -0.8], [0.6, 0.18, -0.6],
      [0.8, 0.18, -0.4], [1.0, 0.18, -0.2], [1.2, 0.18, 0.0], [1.4, 0.18, 0.2],
      [1.6, 0.18, 0.4], [1.8, 0.18, 0.6], [2.0, 0.18, 0.8], [0, 0.18, 0]
    ];
    balls.forEach((ball, i) => {
      const pos = validPositions[i];
      ball.position.set(pos[0], pos[1], pos[2]);
    });
  });

  ui.addSlider('Cue Aim Angle', -35, 35, 0, 5, (angle) => {
    const rad = angle * Math.PI / 180;
    registry.cueStick.rotation.z = rad;
  });

  // Camera framing tweak for hero 3/4 view
  camera.position.set(4, 3, 6);
  controls.target.set(0, 0.5, 0);

  // Optional update loop for smooth motion
  return {
    update(dt, elapsed) {
      // Optional: subtle lamp flicker or ambient pulse
      const t = elapsed * 0.01;
      lampShades.children.forEach(shade => {
        shade.rotation.y = Math.sin(t) * 0.05;
      });
    }
  };
}