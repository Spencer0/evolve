import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { SSAOPass } from "three/addons/postprocessing/SSAOPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { Vector2 } from "three";
export function grade(renderer, scene, camera) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const ao = new SSAOPass(scene, camera, innerWidth, innerHeight, 8);
  ao.kernelRadius = 0.75;
  ao.minDistance = 0.00025;
  ao.maxDistance = 0.022;
  composer.addPass(ao);
  const bloom = new UnrealBloomPass(
    new Vector2(innerWidth, innerHeight),
    0.27,
    0.4,
    0.84,
  );
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  let width = 0,
    height = 0;
  return (a) => {
    if (width !== innerWidth || height !== innerHeight) {
      width = innerWidth;
      height = innerHeight;
      composer.setSize(width, height);
    }
    bloom.enabled = a >= 3;
    composer.render();
  };
}
