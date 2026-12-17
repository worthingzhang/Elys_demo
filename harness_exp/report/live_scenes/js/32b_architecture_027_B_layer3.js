export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const shellGroup = registry.shellGroup;
  const curtainGroup = registry.curtainGroup;
  const bollardGroup = registry.bollardGroup;
  const mainStructure = registry.mainStructure;
  const ground = registry.ground;
  const promenade = registry.promenade;

  // Refine materials: add emissive glow to shells for golden-hour effect
  shellGroup.children.forEach(shell => {
    shell.material.emissive = new THREE.Color(0xf0f0f0);
    shell.material.emissiveIntensity = 0.1;
  });

  // Add interior amber glow to curtain glass (initially off)
  curtainGroup.children.forEach(curtain => {
    const glass = curtain.children[0];
    glass.material.emissive = new THREE.Color(0xffa500);
    glass.material.emissiveIntensity = 0;
  });

  // Add warm glow to bollard tops (initially off)
  bollardGroup.children.forEach(bollard => {
    const lightTop = bollard.children[0];
    lightTop.material.emissiveIntensity = 0;
  });

  // Add golden-hour sunlight sweep (azimuth control)
  const sunLight = new THREE.DirectionalLight(0xffd700, 1.0);
  sunLight.position.set(10, 10, 5);
  scene.add(sunLight);
  registry.sunLight = sunLight;

  // UI: Foyer Gala Glow toggle
  ui.addToggle('Foyer Gala Glow', true, (value) => {
    curtainGroup.children.forEach(curtain => {
      const glass = curtain.children[0];
      glass.material.emissiveIntensity = value ? 0.8 : 0;
    });
    bollardGroup.children.forEach(bollard => {
      const lightTop = bollard.children[0];
      lightTop.material.emissiveIntensity = value ? 0.5 : 0;
    });
  });

  // UI: Sunset Azimuth slider
  ui.addSlider('Sunset Azimuth', 0, 360, 140, 10, (azimuth) => {
    const rad = THREE.MathUtils.degToRad(azimuth);
    sunLight.position.set(Math.cos(rad) * 10, 10, Math.sin(rad) * 10);
    sunLight.lookAt(0, 0, 0);
  });

  // UI: Glass Transparency slider
  ui.addSlider('Glass Transparency', 0.15, 0.80, 0.35, 0.05, (opacity) => {
    curtainGroup.children.forEach(curtain => {
      const glass = curtain.children[0];
      glass.material.opacity = opacity;
      glass.material.transparent = true;
    });
  });

  // Hero camera framing
  camera.position.set(15, 12, 15);
  controls.target.set(0, 2.5, 0);

  // Optional: smooth update for procedural motion
  return {
    update(dt, elapsed) {
      // Optional: subtle shell ripple animation
      shellGroup.children.forEach((shell, i) => {
        shell.rotation.z = Math.sin(elapsed * 0.01 + i * 0.5) * 0.05;
      });
    }
  };
}