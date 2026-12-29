import * as T from './vendor/three.module.js';
export function createOrb(host,core){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setSize(168,168,false);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1,.1,12);
  camera.position.z=4.8;
  const globe=new T.Group();
  scene.add(globe);
  const light=new T.PointLight(0x8eeaff,22);
  light.position.set(1.4,2,2.7);
  scene.add(light,new T.HemisphereLight(0xb4caff,0x5931d9,1.5));
  const shell=new T.Mesh(new T.SphereGeometry(.81,40,26),new T.MeshStandardMaterial({color:0x2047be,metalness:.45,roughness:.27}));
  scene.add(shell);
  const wire=new T.Mesh(new T.IcosahedronGeometry(.88,2),new T.MeshBasicMaterial({wireframe:true,transparent:true,opacity:.24,color:0xb4fdff}));
  globe.add(wire);
  const rings=[0,1,2].map(i=>{
    const ring=new T.Mesh(new T.TorusGeometry(1.09+.15*i,.012,6,90),new T.MeshBasicMaterial({color:[0x89edff,0xffdf9a,0x908eff][i]}));
    ring.rotation.set(.55+i*.55,.36,i*.89);
    globe.add(ring);return ring;
  });
  const coords=[];
  for(let i=0;i<220;i++){
    const a=i*2.39996,y=(i+.5)/110-1,r=Math.sqrt(1-y*y),d=1.01+.32*Math.sin(i*7)**2;
    coords.push(d*r*Math.cos(a),y*d,d*r*Math.sin(a));
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  globe.add(new T.Points(geo,new T.PointsMaterial({size:.026,color:0xb2faff})));
  host.appendChild(renderer.domElement);
  let frame=0,last=0,angle=0;
  function draw(t){
    frame=requestAnimationFrame(draw);
    if(t-last<40)return;
    const active=['model','edit','verify','source'].includes(core.dataset.phase);
    angle+=Math.min(t-last,70)*(active ? .0015 : .00038);last=t;
    globe.rotation.set(.3,angle,.17);
    rings[1].rotation.y=angle*.8;
    shell.material.color.set(core.classList.contains('failed')?0xc43257:core.classList.contains('complete')?0x089563:0x3546cf);
    globe.scale.setScalar(1+.04*Math.sin(angle*4));
    renderer.render(scene,camera);
  }
  function show(on){
    host.classList.toggle('running',on);
    if(on&&!frame)frame=requestAnimationFrame(draw);
    if(!on&&frame){cancelAnimationFrame(frame);frame=0}
  }
  renderer.domElement.addEventListener('webglcontextlost',()=>show(false));
  return {show};
}
