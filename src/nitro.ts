import * as T from 'three';

// Shared axial slices give both the chase and side cameras a tapered plume.
const slice = new T.PlaneGeometry(1,1);
const plume = new T.InstancedBufferGeometry();
plume.setIndex(slice.index);
plume.setAttribute('position',slice.attributes.position);
plume.setAttribute('uv',slice.attributes.uv);
plume.setAttribute('phase',new T.InstancedBufferAttribute(Float32Array.from({length:12},(_,j)=>j/12),1));
plume.instanceCount=12;
const flame = new T.ShaderMaterial({
  transparent:true, depthWrite:false, blending:T.AdditiveBlending,
  vertexShader:`
    attribute float phase;
    varying vec2 offset;
    void main(){
      offset=uv*2.-1.;
      vec4 center=modelViewMatrix*vec4(0.,.055*phase*phase,-phase,1.);
      center.xy+=position.xy*(.21+.26*sin(3.14159*sqrt(phase)))*(1.-phase*.73);
      gl_Position=projectionMatrix*center;
    }`,
  fragmentShader:`
    varying vec2 offset;
    void main(){
      float r=dot(offset,offset);
      float glow=1.-smoothstep(0.,1.,r);
      vec3 color=mix(vec3(.0,.13,1.),vec3(.0,1.,.48),glow);
      gl_FragColor=vec4(color,.43*glow*glow);
    }`
});

export function nitroJets(root:T.Group){
  const group=new T.Group();
  // View isolation toggles direct children independently of boost.
  const mount=new T.Group();
  root.add(mount);
  mount.add(group);
  group.visible=false;
  const pipes=[-1,1].map(side=>{
    const pipe=new T.Group();
    group.add(pipe);
    pipe.position.set(.69*side,.26,-2.325);
    const jet=new T.Mesh(plume,flame);
    jet.frustumCulled=false;
    pipe.add(jet);
    return pipe;
  });
  let time=0;
  return (active:boolean,dt:number)=>{
    group.visible=active;
    if(!active) return;
    time+=dt;
    pipes[0].scale.z=.93+.14*Math.sin(77*time)+.09*Math.cos(43*time);
    pipes[1].scale.z=.93+.13*Math.cos(72*time)+.11*Math.sin(57*time);
  };
}
