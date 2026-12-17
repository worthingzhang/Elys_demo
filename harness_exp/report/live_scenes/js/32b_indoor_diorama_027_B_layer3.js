export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const { mainStructure, felt, balls, lampShades, lampSpotlight, cueStick, cueRackFrame, ground } = registry;

  // Polish Materials & Add Emissive Glow
  const feltMaterial = felt.material;
  feltMaterial.roughness = 0.2;
  feltMaterial.metalness = 0.1;
  feltMaterial.emissive = new THREE.Color(0x003300);
  feltMaterial.emissiveIntensity = 0.1;

  const ballMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.5 });
  balls.forEach((ball, i) => {
    ball.material = new THREE.MeshStandardMaterial({ color: i === 15 ? 0xffffff : 0x000000, roughness: 0.3, metalness: 0.5 });
    ball.material.emissive = new THREE.Color(0x000000);
    ball.material.emissiveIntensity = 0.05;
  });

  // Lamp Shades: Add Emissive Glow
  lampShades.forEach(shade => {
    shade.material.emissive = new THREE.Color(0x006600);
    shade.material.emissiveIntensity = 0.5;
  });

  // Refine Camera & Controls
  camera.position.set(4, 3.5, 6);
  controls.target.set(0, 0.5, 0);

  // UI: Break Rack Formation
  ui.addButton('Break Rack Formation', () => {
    const ballRadius = 0.08;
    const tableHalfX = 1.5, tableHalfZ = 3.0;
    const validPositions = [];
    for (let i = 0; i < 16; i++) {
      let x, z;
      do {
        x = Math.random() * (tableHalfX * 2) - tableHalfX;
        z = Math.random() * (tableHalfZ * 2) - tableHalfZ;
      } while (Math.abs(x) > 1.4 || Math.abs(z) > 2.8 || !isPositionValid(x, z, ballRadius, balls, i));
      validPositions.push([x, 0.08, z]);
    }
    balls.forEach((ball, i) => {
      ball.position.set(validPositions[i][0], validPositions[i][1], validPositions[i][2]);
    });
  });

  // UI: Toggle Three-Shade Lamp
  ui.addToggle('Three-Shade Lamp', true, (on) => {
    lampSpotlight.intensity = on ? 1.5 : 0;
    lampShades.forEach(shade => {
      shade.material.emissiveIntensity = on ? 0.5 : 0;
    });
  });

  // UI: Cue Aim Angle Slider
  ui.addSlider('Cue Aim Angle', -35, 35, 0, 5, (angle) => {
    const rad = THREE.MathUtils.degToRad(angle);
    cueStick.rotation.x = -Math.PI / 2 + rad;
  });

  // Helper: Check if position is valid (no overlap, within bounds)
  function isPositionValid(x, z, r, balls, excludeIndex) {
    for (let i = 0; i < balls.length; i++) {
      if (i === excludeIndex) continue;
      const dx = x - balls[i].position.x;
      const dz = z - balls[i].position.z;
      if (Math.sqrt(dx * dx + dz * dz) < 2 * r) return false;
    }
    return Math.abs(x) <= 1.4 && Math.abs(z) <= 2.8;
  }

  // Optional: Return update function for smooth motion
  return {
    update(dt, elapsed) {
      // Optional: Add subtle lamp flicker or ambient pulse
      const time = elapsed * 0.01;
      lampShades.forEach((shade, i) => {
        const offset = i * 0.2;
        shade.material.emissiveIntensity = 0.5 + 0.2 * Math.sin(time + offset);
      });
    }
  };
}