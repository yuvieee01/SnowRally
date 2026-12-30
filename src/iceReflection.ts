import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

export function createFrozenPond(scene: THREE.Scene) {
  // A flat scenic lake surface for testing real reflected scenery.
  const ice = new Reflector(new THREE.CircleGeometry(1, 80), {
    color: 0xb1cad5, textureWidth: 512, textureHeight: 512, multisample: 0, clipBias: 0.002,
  });
  ice.rotation.x = -Math.PI / 2;
  ice.scale.set(38, 28, 1);
  ice.position.y = 0.065;
  const renderReflection = ice.onBeforeRender;
  let frame = 0, split = false;
  ice.onBeforeRender = function (...args: Parameters<typeof ice.onBeforeRender>) {
    if (split || frame++ % 3 === 0) renderReflection.apply(this, args);
  };
  scene.add(ice);
  return {
    ice,
    setSplit(active: boolean) { split = active; frame = 0; },
    setResolution(size: number) { ice.getRenderTarget().setSize(size, size); },
  };
}

export function addSnowScattering(material: THREE.MeshStandardMaterial) {
  // Wrapped diffuse light approximates shallow scattering in opaque snow.
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `
      #include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        float snowDot = dot(normal, directionalLights[0].direction);
        float snowWrap = max(0.0, (snowDot + 0.35) / 1.35) - max(0.0, snowDot);
        reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * snowWrap * 0.18;
      #endif
    `);
  };
  material.customProgramCacheKey = () => 'snow-wrap-v1';
}
