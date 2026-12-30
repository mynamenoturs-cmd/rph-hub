import * as T from './vendor/three.module.js';

// Dashboard and source library share a canvas. Only the visible view renders.
export function createScenes(){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setSize(264,264,false);
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1.62,1.62,1.62,-1.62,.1,20);
  camera.position.z=6;
  const key=new T.DirectionalLight(0xedfaff,3),rim=new T.PointLight(0x8c91ff,12);
  key.position.set(-2,4,4);rim.position.set(2,-1,2);
  const meter=new T.Group(),book=new T.Group();
  scene.add(new T.HemisphereLight(0xe5f8ff,0x6078ca,1.6),key,rim,meter,book);
  const material=(color,metalness=.3)=>new T.MeshStandardMaterial({color,metalness,roughness:.28});
  function mesh(group,geo,mat){
    const m=new T.Mesh(geo,mat);group.add(m);return m;
  }
  const ring=(r,t,c,n=160)=>mesh(meter,new T.TorusGeometry(r,t,12,n),material(c));
  ring(1.18,.106,0x203860);
  const arc=ring(1.18,.114,0x43edce);
  // A single radial strip per angular segment allows a continuous draw range.
  const positions=[],indices=[];
  for(let i=0;i<=200;i++)for(let j=0;j<=12;j++){
    const a=Math.PI/2-i*Math.PI/100,b=j*Math.PI/6,r=1.18+.118*Math.cos(b);
    positions.push(r*Math.cos(a),r*Math.sin(a),.015+.118*Math.sin(b));
    const k=i*13+j;
    if(i<200&&j<12)indices.push(k,k+1,k+13,k+13,k+1,k+14);
  }
  arc.geometry.dispose();
  arc.geometry=new T.BufferGeometry();
  arc.geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  arc.geometry.setIndex(indices);arc.geometry.computeVertexNormals();
  const tickMat=material(0x84b8e8);
  for(let i=0;i<60;i++){
    const a=i*Math.PI/30;
    const tick=mesh(meter,new T.BoxGeometry(.016,i%5?.046:.115,.025),tickMat);
    tick.position.set(1.435*Math.sin(a),1.435*Math.cos(a),0);tick.rotation.z=-a;
  }
  const bead=mesh(meter,new T.SphereGeometry(.085,20,14),material(0xffdc8e));
  // Curved page surfaces, hard covers, spine and printed lines.
  const cover=material(0x375ccf),paper=material(0xf5faff,.04),ink=material(0x5788bd,.05);
  paper.side=T.DoubleSide;
  const leaves=[];
  for(const side of [-1,1]){
    const half=new T.Group();book.add(half);
    const board=mesh(half,new T.BoxGeometry(1.27,1.84,.112),cover);
    board.position.set(side*.636,0,-.095);
    for(let i=0;i<6;i++){
      const page=new T.PlaneGeometry(1.2,1.72,24,1),p=page.attributes.position;
      for(let j=0;j<p.count;j++){
        const u=(p.getX(j)*side+.6)/1.2;
        p.setX(j,side*(.012+u*1.2));p.setZ(j,.034*i*u+.15*Math.sin(Math.PI*u));
      }
      page.computeVertexNormals();
      const leaf=mesh(half,page,paper);
      if(i===5){
        leaves.push({leaf,side});
        for(let l=0;l<7;l++){
          const path=[];
          for(let j=0;j<=18;j++){
            const u=.13+j*(l===6?.025:.04);
            path.push(new T.Vector3(side*(.012+u*1.2),.58-l*.166,.17*u+.15*Math.sin(Math.PI*u)+.012));
          }
          mesh(leaf,new T.TubeGeometry(new T.CatmullRomCurve3(path),18,l===0?.028:.012,5,false),ink);
        }
      }
    }
    half.rotation.y=-side*.16;
  }
  mesh(book,new T.BoxGeometry(.065,1.87,.14),material(0xf6bb54)).position.z=-.07;
  let host,frame=0,last=-100,lost=false;
  function draw(t){
    frame=requestAnimationFrame(draw);
    if(t-last<50)return;
    last=t;
    if(meter.visible){
      const ratio=Math.min(1,Math.max(0,Number(host.dataset.ratio)||0));
      arc.geometry.setDrawRange(0,Math.round(ratio*200)*72);
      bead.visible=ratio>0;
      bead.position.set(1.18*Math.sin(ratio*Math.PI*2),1.18*Math.cos(ratio*Math.PI*2),.14);
      meter.rotation.set(.11*Math.cos(t*.00075),.18*Math.sin(t*.00065),0);
      rim.position.x=2*Math.sin(t*.0016);
    }else{
      book.rotation.set(-.48,.24*Math.sin(t*.00068),-.17);
      book.position.y=.06*Math.sin(t*.0015);
      for(const {leaf,side} of leaves)leaf.rotation.y=-side*.11*(1+Math.sin(t*.0017+side));
    }
    renderer.render(scene,camera);
  }
  function show(next){
    if(lost||host===next)return;
    host?.classList.remove('running');host=next;
    if(frame)cancelAnimationFrame(frame);frame=0;
    if(!host){renderer.domElement.remove();return}
    meter.visible=host.id==='mapScene';book.visible=!meter.visible;
    host.appendChild(renderer.domElement);host.classList.add('running');draw(performance.now());
  }
  renderer.domElement.addEventListener('webglcontextlost',()=>{show(null);lost=true});
  return {show};
}
