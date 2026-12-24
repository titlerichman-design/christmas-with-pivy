import * as THREE from 'three';

const mount=document.querySelector('#stage');
const loading=document.querySelector('#loading');
const errorBox=document.querySelector('#error');
let renderer,scene,camera,tree,particleMaterial,snow,bulbs=[],starLight;
let lightsOn=true,snowOn=true,autoRotate=true,dragging=false,rotY=0,lastX=0;
let intro=0,introStart=performance.now(),introEnabled=true;
let pinchDistance=0;
const pointers=new Map();
const clock=new THREE.Clock();

try{init();}catch(err){console.error(err);errorBox.hidden=false;loading.classList.add('done');}

function init(){
  scene=new THREE.Scene();scene.background=new THREE.Color(0x050914);scene.fog=new THREE.FogExp2(0x050914,.027);
  camera=new THREE.PerspectiveCamera(36,innerWidth/innerHeight,.1,100);
  camera.position.set(0,4.2,15.5);camera.lookAt(0,3.35,0);
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  const pixelRatio=Math.min(window.devicePixelRatio||1,1.6);
  renderer.setPixelRatio(pixelRatio);renderer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled=false;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;
  mount.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0x9baacb,.65));
  const moon=new THREE.DirectionalLight(0xb9cbed,1.6);moon.position.set(-5,9,-4);scene.add(moon);
  const warm=new THREE.PointLight(0xffbd68,35,14);warm.position.set(0,2.2,3);scene.add(warm);
  const rim=new THREE.PointLight(0x4a83bf,30,18);rim.position.set(4,5,-4);scene.add(rim);
  buildGround();buildTree();buildSnow();buildStars();wireControls();
  setTimeout(()=>loading.classList.add('done'),650);
  animate();
}

function buildGround(){
  const floor=new THREE.Mesh(new THREE.CircleGeometry(6,80),new THREE.MeshStandardMaterial({color:0x111a28,roughness:.92,metalness:.05}));
  floor.rotation.x=-Math.PI/2;floor.position.y=-.08;scene.add(floor);
  const halo=new THREE.Mesh(new THREE.RingGeometry(2.7,5.5,96),new THREE.MeshBasicMaterial({color:0xc6b78e,transparent:true,opacity:.12,side:THREE.DoubleSide}));
  halo.rotation.x=-Math.PI/2;halo.position.y=-.065;scene.add(halo);
}

function buildTree(){
  tree=new THREE.Group();scene.add(tree);
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.18,.3,1.9,12),new THREE.MeshStandardMaterial({color:0x49301f,roughness:1}));
  trunk.position.y=.9;tree.add(trunk);

  const count=12000,starts=new Float32Array(count*3),targets=new Float32Array(count*3),colors=new Float32Array(count*3),sizes=new Float32Array(count);
  const c1=new THREE.Color(0x355c43),c2=new THREE.Color(0xa5a27a),c3=new THREE.Color(0xd7bd82);
  for(let i=0;i<count;i++){
    const t=Math.random(),y=.9+t*6.25,rad=2.28*Math.pow(1-t,.86),a=Math.random()*Math.PI*2,rr=rad*(.68+Math.random()*.34);
    targets[i*3]=Math.cos(a)*rr;targets[i*3+1]=y+(Math.random()-.5)*.13;targets[i*3+2]=Math.sin(a)*rr;
    const angle=a+(Math.random()-.5)*2.8,cloudR=3.5+Math.random()*4.5;
    starts[i*3]=Math.cos(angle)*cloudR;starts[i*3+1]=Math.random()*8+1;starts[i*3+2]=Math.sin(angle)*cloudR;
    const col=Math.random()>.91?c3.clone():c1.clone().lerp(c2,Math.random()*.55);
    colors.set([col.r,col.g,col.b],i*3);sizes[i]=.7+Math.random()*1.5;
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(starts,3));
  geo.setAttribute('aStart',new THREE.BufferAttribute(starts,3));
  geo.setAttribute('aTarget',new THREE.BufferAttribute(targets,3));
  geo.setAttribute('aColor',new THREE.BufferAttribute(colors,3));
  geo.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));
  particleMaterial=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,vertexColors:false,
    uniforms:{uProgress:{value:0},uTime:{value:0},uPixelRatio:{value:Math.min(window.devicePixelRatio||1,1.6)}},
    vertexShader:`attribute vec3 aStart;attribute vec3 aTarget;attribute vec3 aColor;attribute float aSize;
      uniform float uProgress;uniform float uTime;uniform float uPixelRatio;varying vec3 vColor;varying float vAlpha;
      void main(){float p=smoothstep(0.0,1.0,uProgress);float rise=clamp((uProgress-aTarget.y/8.2*0.72)/0.28,0.0,1.0);p=smoothstep(0.0,1.0,rise);vec3 pos=mix(aStart,aTarget,p);
      float drift=(1.0-p)*sin(uTime*1.4+position.x*2.0)*.16;pos.x+=drift;pos.z+=cos(uTime+position.y)*drift;
      vec4 mv=modelViewMatrix*vec4(pos,1.0);gl_Position=projectionMatrix*mv;
      gl_PointSize=aSize*uPixelRatio*(150.0/-mv.z);vColor=aColor;vAlpha=.55+.45*p;}`,
    fragmentShader:`varying vec3 vColor;varying float vAlpha;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);if(d>.5)discard;
      float glow=exp(-d*13.0);gl_FragColor=vec4(vColor*(.8+glow*1.5),vAlpha*(1.0-smoothstep(.28,.5,d)));}`
  });
  tree.add(new THREE.Points(geo,particleMaterial));

  const linePositions=[];
  for(let tier=0;tier<34;tier++){
    const y=1.05+tier*.18,t=tier/34,base=2.35*Math.pow(1-t,.88)+.03;
    for(let b=0;b<25;b++){
      const a=b/25*Math.PI*2+(tier%2)*.1,len=base*(.78+Math.random()*.25),x=Math.cos(a),z=Math.sin(a),inner=.12*base;
      linePositions.push(x*inner,y,z*inner,x*len,y-.18-Math.random()*.13,z*len);
      for(let n=0;n<2;n++){const q=.35+n*.28,xx=x*(inner+(len-inner)*q),zz=z*(inner+(len-inner)*q);linePositions.push(xx,y-.08,zz,xx+x*.18,y-.2,zz+z*.18);}
    }
  }
  const bgeo=new THREE.BufferGeometry();bgeo.setAttribute('position',new THREE.Float32BufferAttribute(linePositions,3));
  tree.add(new THREE.LineSegments(bgeo,new THREE.LineBasicMaterial({color:0x5e8060,transparent:true,opacity:.5})));

  const spiral=[],turns=11.5,steps=900;
  for(let i=0;i<=steps;i++){const t=i/steps,y=1.25+t*5.75,r=2.22*Math.pow(1-t,.87)+.055,a=t*Math.PI*2*turns;spiral.push(new THREE.Vector3(Math.cos(a)*r,y,Math.sin(a)*r));}
  tree.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(spiral),new THREE.LineBasicMaterial({color:0xc6a76b,transparent:true,opacity:.5})));
  const palette=[0xff4357,0xffc75b,0x53dce9,0xa77bff,0xfff0c2,0x77e59c];
  const mats=palette.map(c=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:2.4,roughness:.18}));
  for(let i=0;i<210;i++){
    const t=.04+Math.random()*.94,y=1.25+t*5.75,r=2.22*Math.pow(1-t,.87)+.06,a=t*Math.PI*2*turns+(Math.random()-.5)*.15;
    const lamp=new THREE.Mesh(new THREE.SphereGeometry(.035+Math.random()*.025,10,8),mats[i%6]);
    lamp.position.set(Math.cos(a)*r,y,Math.sin(a)*r);tree.add(lamp);bulbs.push(lamp);
  }
  const ornamentMats=[0xb52b43,0xd4a34e,0x277e85,0x7650a3,0xe6ddc9].map(c=>new THREE.MeshStandardMaterial({color:c,metalness:.72,roughness:.19,emissive:c,emissiveIntensity:.12}));
  for(let i=0;i<62;i++){
    const t=.12+Math.random()*.8,y=1.3+t*5.65,r=2.2*Math.pow(1-t,.87),a=Math.random()*Math.PI*2,rr=r*(.86+Math.random()*.12);
    const ball=new THREE.Mesh(new THREE.SphereGeometry(.07+Math.random()*.045,14,12),ornamentMats[i%5]);
    ball.position.set(Math.cos(a)*rr,y,Math.sin(a)*rr);tree.add(ball);
  }
  buildTopper();buildGifts();
}

function buildTopper(){
  const group=new THREE.Group();group.position.set(0,7.45,0);tree.add(group);
  const shape=new THREE.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2===0?.39:.17,x=Math.cos(a)*r,y=Math.sin(a)*r;i?shape.lineTo(x,y):shape.moveTo(x,y);}shape.closePath();
  const star=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:.09,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.035,bevelThickness:.035}),new THREE.MeshStandardMaterial({color:0xffd77d,emissive:0xffad35,emissiveIntensity:3,metalness:.5,roughness:.2}));
  group.add(star);starLight=new THREE.PointLight(0xffd17b,60,9);starLight.position.set(0,7.55,0);tree.add(starLight);
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture(),color:0xffd18a,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));
  sprite.position.set(0,7.5,0);sprite.scale.set(2.5,2.5,1);tree.add(sprite);
}
function glowTexture(){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,250,220,1)');g.addColorStop(.16,'rgba(255,210,130,.7)');g.addColorStop(1,'rgba(255,170,60,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)}
function buildGifts(){
  const colors=[0x8c1d35,0x174d43,0xb28b4d,0x263d70,0x6e274f];
  for(let i=0;i<8;i++){
    const a=i/8*Math.PI*2,r=.75+Math.random()*.55,w=.42+Math.random()*.28,h=.38+Math.random()*.25,g=new THREE.Group();
    g.position.set(Math.cos(a)*r,0,Math.sin(a)*r);g.rotation.y=-a;
    const box=new THREE.Mesh(new THREE.BoxGeometry(w,h,w),new THREE.MeshStandardMaterial({color:colors[i%colors.length],roughness:.38,metalness:.15}));box.position.y=h/2;g.add(box);
    const ribbonMat=new THREE.MeshStandardMaterial({color:0xe6c77e,metalness:.65,roughness:.24});
    const r1=new THREE.Mesh(new THREE.BoxGeometry(w+.02,.035,.07),ribbonMat);r1.position.y=h+.018;g.add(r1);
    const r2=new THREE.Mesh(new THREE.BoxGeometry(.07,.035,w+.02),ribbonMat);r2.position.y=h+.018;g.add(r2);
    tree.add(g);
  }
}
function buildSnow(){
  const count=900,positions=new Float32Array(count*3),speeds=new Float32Array(count);
  for(let i=0;i<count;i++){positions[i*3]=(Math.random()-.5)*17;positions[i*3+1]=Math.random()*12;positions[i*3+2]=(Math.random()-.5)*13;speeds[i]=.35+Math.random()*1.1;}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(positions,3));
  snow=new THREE.Points(geo,new THREE.PointsMaterial({color:0xe5efff,size:.035,transparent:true,opacity:.8}));snow.userData.speeds=speeds;scene.add(snow);
}
function buildStars(){
  const arr=[];for(let i=0;i<260;i++)arr.push((Math.random()-.5)*34,Math.random()*18-1,-7-Math.random()*14);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(arr,3));
  scene.add(new THREE.Points(g,new THREE.PointsMaterial({color:0xb9c9e8,size:.018,transparent:true,opacity:.7})));
}

function wireControls(){
  const canvas=renderer.domElement;
  canvas.addEventListener('pointerdown',e=>{
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    canvas.setPointerCapture(e.pointerId);
    if(pointers.size===1){dragging=true;lastX=e.clientX;}
    if(pointers.size===2){const pts=[...pointers.values()];pinchDistance=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);dragging=false;}
  });
  canvas.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId))return;
    const prev=pointers.get(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===1&&dragging){rotY+=(e.clientX-prev.x)*.008;lastX=e.clientX;}
    if(pointers.size===2){
      const pts=[...pointers.values()],d=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
      if(pinchDistance){camera.position.z=THREE.MathUtils.clamp(camera.position.z-(d-pinchDistance)*.025,9,19);}
      pinchDistance=d;
    }
  });
  const endPointer=e=>{pointers.delete(e.pointerId);if(pointers.size===0){dragging=false;pinchDistance=0;}else if(pointers.size===1){const p=[...pointers.values()][0];lastX=p.x;dragging=true;}};
  canvas.addEventListener('pointerup',endPointer);canvas.addEventListener('pointercancel',endPointer);
  canvas.addEventListener('wheel',e=>{camera.position.z=THREE.MathUtils.clamp(camera.position.z+e.deltaY*.009,9,19)},{passive:true});
  document.querySelector('#lights-toggle').onclick=e=>{lightsOn=!lightsOn;bulbs.forEach(b=>b.visible=lightsOn);starLight.intensity=lightsOn?60:9;e.currentTarget.classList.toggle('active',lightsOn)};
  document.querySelector('#snow-toggle').onclick=e=>{snowOn=!snowOn;snow.visible=snowOn;e.currentTarget.classList.toggle('active',snowOn)};
  document.querySelector('#auto-toggle').onclick=e=>{autoRotate=!autoRotate;e.currentTarget.classList.toggle('active',autoRotate)};
  document.querySelector('#replay').onclick=()=>{intro=0;introStart=performance.now();introEnabled=true;camera.position.set(0,4.2,15.5)};
  addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));particleMaterial.uniforms.uPixelRatio.value=Math.min(window.devicePixelRatio||1,1.6)});
}

function openModal(el){el.classList.add('open');el.setAttribute('aria-hidden','false');}
function closeModal(el){el.classList.remove('open');el.setAttribute('aria-hidden','true');}
function wirePage(){
  const gift=document.querySelector('#giftModal'),letter=document.querySelector('#letterModal'),help=document.querySelector('#helpModal');
  document.querySelector('#openGift').onclick=()=>openModal(gift);
  document.querySelector('#closeGift').onclick=()=>closeModal(gift);
  document.querySelector('#revealLetter').onclick=()=>{closeModal(gift);setTimeout(()=>openModal(letter),450);};
  document.querySelector('#backToTree').onclick=()=>closeModal(letter);
  document.querySelector('#help').onclick=()=>openModal(help);
  document.querySelector('#closeHelp').onclick=()=>closeModal(help);
  document.querySelector('#language').onclick=()=>{
    const english=document.documentElement.lang!=='en';
    document.documentElement.lang=english?'en':'th';
    document.querySelectorAll('[data-th][data-en]').forEach(el=>el.innerHTML=english?el.dataset.en:el.dataset.th);
    document.querySelector('#letterThai').hidden=english;
    document.querySelector('#letterEnglish').hidden=!english;
  };
}
function animate(){
  requestAnimationFrame(animate);const t=clock.getElapsedTime();
  if(introEnabled){intro=THREE.MathUtils.clamp((performance.now()-introStart)/6200,0,1);if(intro>=1)introEnabled=false;particleMaterial.uniforms.uProgress.value=intro;}
  particleMaterial.uniforms.uTime.value=t;
  if(autoRotate&&!dragging)rotY+=.0015;
  tree.rotation.y=rotY;tree.rotation.x=0;
  for(let i=0;i<bulbs.length;i++){const b=bulbs[i];b.scale.setScalar(.78+.3*(.5+.5*Math.sin(t*3.4+i*1.73)));}
  if(snowOn){const p=snow.geometry.attributes.position,s=snow.userData.speeds;for(let i=0;i<s.length;i++){let y=p.getY(i)-s[i]*.012;if(y<-.2)y=12;p.setY(i,y);p.setX(i,p.getX(i)+Math.sin(t+i)*.0012)}p.needsUpdate=true;}
  renderer.render(scene,camera);
}
wirePage();
