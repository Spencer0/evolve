import * as T from "three";

// Render just the hovered model to a mask. The edge follows animated limbs
// and remains the same screen width at every zoom level.
const mask = new T.WebGLRenderTarget(1, 1);
const white = new T.MeshBasicMaterial({ side: T.DoubleSide });
const overlay = new T.Scene();
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
const pixel = new T.Vector2();
overlay.add(
  new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        silhouette: { value: mask.texture },
        pixel: { value: pixel },
      },
      vertexShader:
        "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `uniform sampler2D silhouette;
 uniform vec2 pixel; varying vec2 v;
 void main(){
 float inside=texture2D(silhouette,v).r;
 float border=0.,glow=0.;
 for(int i=0;i<12;i++){
 float a=float(i)*.523599;
 vec2 d=vec2(cos(a),sin(a))*pixel;
 border=max(border,texture2D(silhouette,v+d*2.).r);
 glow+=texture2D(silhouette,v+d*5.).r/12.;
 }
 gl_FragColor=vec4(1.,.93,.49,mix(.89*border+.48*glow,.105,inside));
 }`,
    }),
  ),
);
export function outline(renderer, scene, cam, object) {
  if (!object?.visible) return;
  const { width, height } = renderer.domElement;
  mask.setSize(width, height);
  pixel.set(
    renderer.getPixelRatio() / width,
    renderer.getPixelRatio() / height,
  );
  const background = scene.background;
  scene.background = null;
  object.traverse((m) => {
    if (
      m.isMesh &&
      !m.geometry.isRingGeometry &&
      m.geometry.type !== "RingGeometry"
    )
      m.layers.enable(1);
  });
  cam.layers.set(1);
  scene.overrideMaterial = white;
  renderer.setRenderTarget(mask);
  renderer.shadowMap.autoUpdate = false;
  renderer.render(scene, cam);
  renderer.shadowMap.autoUpdate = true;
  renderer.setRenderTarget(null);
  scene.overrideMaterial = null;
  cam.layers.set(0);
  object.traverse((m) => m.layers.disable(1));
  scene.background = background;
  renderer.autoClear = false;
  renderer.render(overlay, camera);
  renderer.autoClear = true;
}
