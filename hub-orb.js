import * as T from './vendor/three.module.js';

// One small transparent viewport. The book, gem and orbital marks share a camera.
export function createOrb(host,core){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-4,4,2,-2,.1,30);
  camera.position.set(0,3.8,10);camera.lookAt(0,0,0);
  const root=new T.Group(),book=new T.Group(),gem=new T.Group(),dial=new T.Group();
  scene.add(root);root.add(book,gem,dial);
  book.position.y=-.92;dial.position.y=-1.17;
  const tau=Math.PI*2;
  const basic=(color,opts={})=>new T.MeshBasicMaterial({color,side:T.DoubleSide,...opts});
  function mesh(parent,geo,mat){
    const obj=new T.Mesh(geo,mat);parent.add(obj);return obj;
  }
  function line(parent,points,color,opacity=1){
    const obj=new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color,opacity,transparent:true,depthWrite:false}));
    parent.add(obj);return obj;
  }
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  // Each leaf has a curved spine, a raised outer corner and a real front edge.
  const leaves=[];
  for(const side of [-1,1]){
    for(let layer=0;layer<6;layer++){
      const width=layer===0?1.65:1.56-layer*.018,depth=layer===0?.91:.84;
      const pos=[],rgb=[],indices=[],edge=[];
      function surface(u,z){
        return v(side*width*u,.032*layer+(.09+.055*layer)*Math.sin(u*2.44)+u*(.07+layer*.019)+.06*u*z,z*depth);
      }
      for(let k=0;k<=24;k++){
        const u=k/24;
        for(const z of [-1,1]){
          const point=surface(u,z);pos.push(...point.toArray());
          const tint=new T.Color(layer===0?0x17296c:layer===5?0xadeaff:0x325ecc);
          tint.lerp(new T.Color(layer===0?0x775bf4:layer===5?0x5b60ef:0x91ecef),Math.sqrt(u));
          rgb.push(...tint.toArray());
        }
        edge.push(surface(u,1));
        const a=2*k;if(k)indices.push(a-2,a-1,a,a,a-1,a+1);
      }
      edge.push(surface(1,-1));
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.setIndex(indices);
      const leaf=mesh(book,geo,basic(0xffffff,{vertexColors:true}));
      line(leaf,edge,layer===0?0xffc773:layer===5?0xf4ffff:0x79caff,.92);
      if(layer===5){
        leaves.push(leaf);
        for(let n=0;n<6;n++){
          const points=[];
          for(let k=0;k<=14;k++){
            const p=surface(.13+k*(n===5?.032:.052),-.63+n*.24);p.y+=.009;points.push(p);
          }
          line(leaf,points,n===0?0xffdf93:0xe3ffff,.81);
        }
      }
    }
  }
  // Cut crystal, with individually shaded facets and bright bevels.
  const cut=new T.OctahedronGeometry(.63,0),colours=[];
  const palette=[0x94faff,0x1977fd,0x895cff,0xe3ffff,0x2846ce,0x59dfff,0x704dff,0x3766ef];
  for(let i=0;i<cut.attributes.position.count;i++){
    const c=new T.Color(palette[Math.floor(i/3)]).lerp(new T.Color(0xffffff),i%3===1?.54:0);
    colours.push(...c.toArray());
  }
  cut.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  const jewel=mesh(gem,cut,basic(0xffffff,{vertexColors:true}));
  gem.scale.set(.94,1.27,.94);
  gem.add(new T.LineSegments(new T.EdgesGeometry(cut),new T.LineBasicMaterial({color:0xdfffff})));
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [r,a] of [[0,1],[.09,.84],[.28,.36],[.62,.085],[1,0]])gradient.addColorStop(r,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
  const texture=new T.CanvasTexture(canvas);
  function glow(parent,p,w,h,color,opacity){
    const flare=new T.Sprite(new T.SpriteMaterial({map:texture,color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    flare.position.copy(p);flare.scale.set(w,h,1);parent.add(flare);return flare;
  }
  const halo=glow(root,v(0,.59,-.88),4,3.6,0x3c99ff,.92);
  const spine=glow(book,v(0,.19,.72),2.6,.63,0x5edfff,.94);
  glow(book,v(0,.52,.32),.34,1.88,0x89faff,.92);
  glow(root,v(0,.8,.67),2.48,.055,0xc3ffff,.73);
  const tracks=[];
  for(let i=0;i<4;i++){
    const ring=new T.Group(),r=1.84+i*.23;
    dial.add(ring);tracks.push(ring);
    const path=Array.from({length:121},(_,n)=>v(r*Math.cos(n*tau/120),0,r*Math.sin(n*tau/120)));
    line(ring,path,0x6599ed,.35);
    line(ring,path.slice(0,22+i*3),i%2?0xf3c882:0x5fffff,.95);
    glow(ring,path[0],.41,.41,i%2?0xffac52:0x42ffff,1);
  }
  const markers=[];
  for(let n=0;n<108;n++){
    const a=n*tau/108;
    for(const r of [2.64,n%9?2.7:2.82])markers.push(r*Math.cos(a),0,r*Math.sin(a));
  }
  const marks=new T.BufferGeometry();marks.setAttribute('position',new T.Float32BufferAttribute(markers,3));
  dial.add(new T.LineSegments(marks,new T.LineBasicMaterial({color:0x749df8,transparent:true,opacity:.6})));
  for(const sign of [-1,1]){
    const arc=new T.Group();root.add(arc);arc.position.y=.6;arc.rotation.z=sign*.39;
    const pts=Array.from({length:121},(_,n)=>v(1.59*Math.cos(n*tau/120),0,.9*Math.sin(n*tau/120)));
    line(arc,pts,sign>0?0x84edff:0xffd693,.64);
    const satellite=glow(arc,pts[0],.38,.38,sign>0?0x84edff:0xffc35b,1);
    arc.userData={satellite,sign};
  }
  const floaters=root.children.filter(o=>o.userData.satellite);
  const pos=new T.BufferAttribute(new Float32Array(420*3),3),stars=new T.BufferGeometry();
  stars.setAttribute('position',pos);
  const dust=new T.Points(stars,new T.PointsMaterial({color:0xadf3ff,size:2.15,transparent:true,opacity:.87,depthWrite:false,blending:T.AdditiveBlending}));
  dust.frustumCulled=false;scene.add(dust);
  host.appendChild(renderer.domElement);
  let frame=0,last=0,time=0,angle=0,tilt=0,target=0,burst=0,on=false,lost=false;
  function resize(){
    const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
    const scale=Math.min(2,window.devicePixelRatio||1,1280/w);
    renderer.setSize(Math.round(w*scale),Math.round(h*scale),false);
    camera.right=Math.max(3,2.25*w/h);camera.left=-camera.right;
    camera.top=camera.right*h/w;camera.bottom=-camera.top;camera.updateProjectionMatrix();
    dust.material.size=1.25*scale;
  }
  if(window.ResizeObserver)new ResizeObserver(resize).observe(host);
  else window.addEventListener('resize',resize);
  host.addEventListener('pointermove',e=>{target=(e.clientX-host.getBoundingClientRect().left)/host.clientWidth-.5});
  host.addEventListener('pointerleave',()=>target=0);
  host.addEventListener('pointerdown',()=>burst=1);
  function draw(now){
    frame=requestAnimationFrame(draw);
    const active=core.dataset.working==='true',phase=core.dataset.phase;
    if(now-last<(active?32:54))return;
    const dt=Math.min(.08,(now-last)*.001);last=now;time+=dt;burst=Math.max(0,burst-dt);
    tilt+=(target-tilt)*.12;root.rotation.y=tilt*.56;
    const failed=core.classList.contains('failed'),done=core.classList.contains('complete');
    const speed=failed?.14:phase==='model'||phase==='edit'?1.35:active?.82:.36;
    angle+=dt*(speed+burst*3);
    jewel.material.color.set(failed?0xff5470:done?0x52ffae:0xffffff);
    const tint=failed?0xff4969:done?0x20ffb3:phase==='verify'?0xffbf65:0x50cfff;
    halo.material.color.set(tint);spine.material.color.set(tint);
    halo.material.opacity=.74+.15*Math.sin(time*2)+burst*.4;
    gem.position.y=.51+.085*Math.sin(time*1.9)+burst*.14;
    gem.rotation.set(.14*Math.sin(angle),angle+.53,.055*Math.cos(angle));
    leaves.forEach((leaf,i)=>leaf.rotation.z=(i?1:-1)*(.018+.016*Math.sin(time*2)+(phase==='source'?.21:0)*Math.sin(time*3)**2+burst*.15));
    tracks.forEach((track,i)=>track.rotation.y=angle*(i%2?-1:1)*(.6+i*.23)+i*1.55);
    for(const arc of floaters){
      const a=arc.userData.sign*angle*1.8+arc.userData.sign*1.8;
      arc.userData.satellite.position.set(1.59*Math.cos(a),0,.9*Math.sin(a));
    }
    for(let i=0;i<pos.count;i++){
      const u=(i*.618034+angle*.12)%1,a=i*7.61+u*3;
      if(i<170){
        const r=.46+u*1.04+burst*.78;
        pos.setXYZ(i,r*Math.sin(a),u*2.45-.76,r*Math.cos(a));
      }else pos.setXYZ(i,Math.sin(i*41.3)*camera.right,Math.sin(i*1.37+time*.06)*2.8-1,-3.5+i%5*.35);
    }
    pos.needsUpdate=true;renderer.render(scene,camera);
  }
  function show(visible){
    on=visible;host.classList.toggle('running',on&&!lost);
    if(on&&!lost&&!frame){resize();frame=requestAnimationFrame(draw)}
    if((!on||lost)&&frame){cancelAnimationFrame(frame);frame=0}
  }
  renderer.domElement.addEventListener('webglcontextlost',()=>{lost=true;show(on)});
  renderer.domElement.addEventListener('webglcontextrestored',()=>{lost=false;show(on)});
  return {show};
}
