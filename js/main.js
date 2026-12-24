import * as THREE from 'three';

const mount=document.querySelector('#stage');
const loading=document.querySelector('#loading');
const errorBox=document.querySelector('#error');
let renderer,scene,camera,tree,particleMaterial,snow,bulbs=[],starLight;
let lightsOn=true,snowOn=true,autoRotate=true,dragging=false,rotY=0,lastX=0;
let zoom=15.5,activePointers=new Map(),pinchStart=0,pinchZoom=15.5;
let introStart=performance.now(),introEnabled=true,lang='th',openingTimer;
const clock=new THREE.Clock();

try{init()}catch(err){console.error(err);errorBox.hidden=false;loading.classList.add('done')}

function init(){
 scene=new THREE.Scene();scene.background=new THREE.Color(0x070b16);scene.fog=new THREE.FogExp2(0x070b16,.025);
 camera=new THREE.PerspectiveCamera(36,innerWidth/innerHeight,.1,100);camera.position.set(0,4.1,zoom);camera.lookAt(0,3.35,0);
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setSize(innerWidth,innerHeight);
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.3;mount.appendChild(renderer.domElement);
 scene.add(new THREE.AmbientLight(0x9baacb,.65));
 const moon=new THREE.DirectionalLight(0xb9cbed,1.5);moon.position.set(-5,9,-4);scene.add(moon);
 const warm=new THREE.PointLight(0xffbd68,32,14);warm.position.set(0,2.2,3);scene.add(warm);
 const rim=new THREE.PointLight(0x4a83bf,25,18);rim.position.set(4,5,-4);scene.add(rim);
 buildGround();buildTree();buildSnow();buildStars();wireControls();
 setTimeout(()=>loading.classList.add('done'),500);animate();
}
function buildGround(){
 const floor=new THREE.Mesh(new THREE.CircleGeometry(6,64),new THREE.MeshStandardMaterial({color:0x111a28,roughness:.95}));
 floor.rotation.x=-Math.PI/2;floor.position.y=-.08;scene.add(floor);
 const ring=new THREE.Mesh(new THREE.RingGeometry(2.7,5.5,80),new THREE.MeshBasicMaterial({color:0xc6b78e,transparent:true,opacity:.1,side:THREE.DoubleSide}));
 ring.rotation.x=-Math.PI/2;ring.position.y=-.06;scene.add(ring);
}
function buildTree(){
 tree=new THREE.Group();scene.add(tree);
 const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.18,.3,1.9,10),new THREE.MeshStandardMaterial({color:0x49301f,roughness:1}));
 trunk.position.y=.9;tree.add(trunk);
 const count=12000,starts=new Float32Array(count*3),targets=new Float32Array(count*3),colors=new Float32Array(count*3),sizes=new Float32Array(count);
 const deep=new THREE.Color(0x244d39),light=new THREE.Color(0x71936b),gold=new THREE.Color(0xd7bd82);
 for(let i=0;i<count;i++){
  const t=Math.random(),y=.9+t*6.25,rad=2.28*Math.pow(1-t,.86),a=Math.random()*Math.PI*2,rr=rad*(.68+Math.random()*.34);
  targets.set([Math.cos(a)*rr,y+(Math.random()-.5)*.13,Math.sin(a)*rr],i*3);
  const aa=Math.random()*Math.PI*2,cloud=3.5+Math.random()*4.5;
  starts.set([Math.cos(aa)*cloud,Math.random()*9+0.5,Math.sin(aa)*cloud],i*3);
  const c=Math.random()>.94?gold.clone():deep.clone().lerp(light,Math.random()*.55);
  colors.set([c.r,c.g,c.b],i*3);sizes[i]=.7+Math.random()*1.5;
 }
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(starts,3));geo.setAttribute('aStart',new THREE.BufferAttribute(starts,3));geo.setAttribute('aTarget',new THREE.BufferAttribute(targets,3));geo.setAttribute('aColor',new THREE.BufferAttribute(colors,3));geo.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));
 particleMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uProgress:{value:0},uTime:{value:0},uPixelRatio:{value:Math.min(devicePixelRatio,1.6)}},
 vertexShader:`attribute vec3 aStart;attribute vec3 aTarget;attribute vec3 aColor;attribute float aSize;uniform float uProgress;uniform float uTime;uniform float uPixelRatio;varying vec3 vColor;varying float vAlpha;
 void main(){float p=smoothstep(0.0,1.0,uProgress);vec3 pos=mix(aStart,aTarget,p);float drift=(1.0-p)*sin(uTime*1.4+position.x*2.0)*.14;pos.x+=drift;pos.z+=cos(uTime+position.y)*drift;vec4 mv=modelViewMatrix*vec4(pos,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=aSize*uPixelRatio*(145.0/-mv.z);vColor=aColor;vAlpha=.6+.4*p;}`,
 fragmentShader:`varying vec3 vColor;varying float vAlpha;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);if(d>.5)discard;float glow=exp(-d*13.0);gl_FragColor=vec4(vColor*(.8+glow*1.4),vAlpha*(1.0-smoothstep(.28,.5,d)));}`});
 tree.add(new THREE.Points(geo,particleMaterial));
 // Natural tiered branchlets, low-cost line geometry.
 const lines=[];for(let tier=0;tier<34;tier++){const y=1.05+tier*.18,t=tier/34,base=2.35*Math.pow(1-t,.88)+.03;
  for(let b=0;b<22;b++){const a=b/22*Math.PI*2+(tier%2)*.11,len=base*(.78+Math.random()*.25),x=Math.cos(a),z=Math.sin(a),inner=.12*base;
   lines.push(x*inner,y,z*inner,x*len,y-.18-Math.random()*.13,z*len);
   for(let n=0;n<2;n++){const q=.35+n*.28,xx=x*(inner+(len-inner)*q),zz=z*(inner+(len-inner)*q);lines.push(xx,y-.08,zz,xx+x*.18,y-.2,zz+z*.18)}
  }}
 const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.Float32BufferAttribute(lines,3));tree.add(new THREE.LineSegments(bg,new THREE.LineBasicMaterial({color:0x52785a,transparent:true,opacity:.47})));
 const spiral=[],turns=11.5,steps=800;for(let i=0;i<=steps;i++){const t=i/steps,y=1.25+t*5.75,r=2.22*Math.pow(1-t,.87)+.055,a=t*Math.PI*2*turns;spiral.push(new THREE.Vector3(Math.cos(a)*r,y,Math.sin(a)*r))}
 tree.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(spiral),new THREE.LineBasicMaterial({color:0xc6a76b,transparent:true,opacity:.45})));
 const palette=[0xff4357,0xffc75b,0x53dce9,0xa77bff,0xfff0c2,0x77e59c],mats=palette.map(c=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:2,roughness:.2}));
 for(let i=0;i<180;i++){const t=.04+Math.random()*.94,y=1.25+t*5.75,r=2.22*Math.pow(1-t,.87)+.06,a=t*Math.PI*2*turns+(Math.random()-.5)*.15;
  const lamp=new THREE.Mesh(new THREE.SphereGeometry(.033+Math.random()*.022,8,8),mats[i%6]);lamp.position.set(Math.cos(a)*r,y,Math.sin(a)*r);tree.add(lamp);bulbs.push(lamp)}
 const om=[0xb52b43,0xd4a34e,0x277e85,0x7650a3,0xe6ddc9].map(c=>new THREE.MeshStandardMaterial({color:c,metalness:.7,roughness:.2,emissive:c,emissiveIntensity:.1}));
 for(let i=0;i<55;i++){const t=.12+Math.random()*.8,y=1.3+t*5.65,r=2.2*Math.pow(1-t,.87),a=Math.random()*Math.PI*2,ball=new THREE.Mesh(new THREE.SphereGeometry(.07+Math.random()*.04,12,10),om[i%5]);ball.position.set(Math.cos(a)*r*.9,y,Math.sin(a)*r*.9);tree.add(ball)}
 addStar();addGifts();
}
function addStar(){
 const g=new THREE.Group();g.position.y=7.48;tree.add(g);const shape=new THREE.Shape();
 for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2===0?.39:.17,x=Math.cos(a)*r,y=Math.sin(a)*r;i?shape.lineTo(x,y):shape.moveTo(x,y)}shape.closePath();
 const star=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:.08,bevelEnabled:true,bevelSegments:2,bevelSize:.025,bevelThickness:.025}),new THREE.MeshStandardMaterial({color:0xffd77d,emissive:0xffad35,emissiveIntensity:2.8,metalness:.5,roughness:.2}));g.add(star);
 starLight=new THREE.PointLight(0xffd17b,55,9);starLight.position.set(0,7.55,0);tree.add(starLight);
 const c=document.createElement('canvas');c.width=c.height=96;const ctx=c.getContext('2d'),grad=ctx.createRadialGradient(48,48,0,48,48,48);grad.addColorStop(0,'rgba(255,250,220,1)');grad.addColorStop(.2,'rgba(255,210,130,.65)');grad.addColorStop(1,'rgba(255,170,60,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,96,96);
 const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));sprite.position.y=7.5;sprite.scale.set(2.4,2.4,1);tree.add(sprite);
}
function addGifts(){
 const colors=[0x8c1d35,0x174d43,0xb28b4d,0x263d70];for(let i=0;i<5;i++){const a=i/5*Math.PI*2,r=.85+Math.random()*.35,w=.38+Math.random()*.22,h=.32+Math.random()*.2,g=new THREE.Group();g.position.set(Math.cos(a)*r,0,Math.sin(a)*r);
 const box=new THREE.Mesh(new THREE.BoxGeometry(w,h,w),new THREE.MeshStandardMaterial({color:colors[i%4],roughness:.35}));box.position.y=h/2;g.add(box);const ribbon=new THREE.Mesh(new THREE.BoxGeometry(.065,h+.03,w+.03),new THREE.MeshStandardMaterial({color:0xe6c77e,metalness:.6}));ribbon.position.y=h/2;g.add(ribbon);tree.add(g)}
}
function buildSnow(){const n=1000,p=new Float32Array(n*3),v=new Float32Array(n);for(let i=0;i<n;i++){p.set([(Math.random()-.5)*17,Math.random()*12,(Math.random()-.5)*13],i*3);v[i]=.35+Math.random()}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));snow=new THREE.Points(g,new THREE.PointsMaterial({color:0xe5efff,size:.035,transparent:true,opacity:.78}));snow.userData.speeds=v;scene.add(snow)}
function buildStars(){const p=[];for(let i=0;i<260;i++)p.push((Math.random()-.5)*34,Math.random()*18-1,-7-Math.random()*14);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));scene.add(new THREE.Points(g,new THREE.PointsMaterial({color:0xb9c9e8,size:.018,transparent:true,opacity:.7})))}
function wireControls(){
 const canvas=renderer.domElement;
 canvas.addEventListener('pointerdown',e=>{activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);if(activePointers.size===1){dragging=true;lastX=e.clientX}else if(activePointers.size===2){dragging=false;const pts=[...activePointers.values()];pinchStart=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);pinchZoom=zoom}});
 canvas.addEventListener('pointermove',e=>{if(!activePointers.has(e.pointerId))return;const prev=activePointers.get(e.pointerId);activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(activePointers.size===1&&dragging){rotY+=(e.clientX-lastX)*.008;lastX=e.clientX}
  if(activePointers.size===2){const pts=[...activePointers.values()],d=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);zoom=THREE.MathUtils.clamp(pinchZoom-(d-pinchStart)*.018,10,19)}
 });
 const end=e=>{activePointers.delete(e.pointerId);if(activePointers.size===0)dragging=false;if(activePointers.size===1){const p=[...activePointers.values()][0];lastX=p.x;dragging=true}};canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);
 canvas.addEventListener('wheel',e=>{zoom=THREE.MathUtils.clamp(zoom+e.deltaY*.009,10,19)},{passive:true});
 document.querySelector('#lightsBtn').onclick=e=>{lightsOn=!lightsOn;bulbs.forEach(b=>b.visible=lightsOn);starLight.intensity=lightsOn?55:8;e.currentTarget.classList.toggle('active',lightsOn)};
 document.querySelector('#snowBtn').onclick=e=>{snowOn=!snowOn;snow.visible=snowOn;e.currentTarget.classList.toggle('active',snowOn)};
 document.querySelector('#rotateBtn').onclick=e=>{autoRotate=!autoRotate;e.currentTarget.classList.toggle('active',autoRotate)};
 document.querySelector('#growthBtn').onclick=()=>replayGrowth();
 document.querySelector('#language').onclick=()=>setLanguage(lang==='th'?'en':'th');
 document.querySelector('#giftButton').onclick=()=>startOpening();
 document.querySelector('#skipOpening').onclick=()=>showLetter();
 document.querySelector('#backToTree').onclick=()=>{document.querySelector('#letterScreen').classList.remove('active');document.querySelector('#letterScreen').setAttribute('aria-hidden','true');document.querySelector('#giftArea').style.display='flex';document.querySelector('#treeControls').style.display='flex';document.querySelector('#introCopy').style.display='block';};
 addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));particleMaterial.uniforms.uPixelRatio.value=Math.min(devicePixelRatio,1.6)});
}
function setLanguage(next){lang=next;document.documentElement.lang=lang;document.querySelectorAll('[data-th][data-en]').forEach(el=>el.textContent=el.dataset[lang]);document.querySelector('.thai-letter').hidden=lang!=='th';document.querySelector('.english-letter').hidden=lang!=='en';}
function replayGrowth(){introStart=performance.now();introEnabled=true;particleMaterial.uniforms.uProgress.value=0}
function startOpening(){
 const panel=document.querySelector('#opening');panel.classList.add('active');panel.setAttribute('aria-hidden','false');
 document.querySelector('#giftArea').style.display='none';document.querySelector('#treeControls').style.display='none';document.querySelector('#introCopy').style.display='none';
 const holder=document.querySelector('#sparkles');holder.innerHTML='';for(let i=0;i<48;i++){const s=document.createElement('i');s.className='sparkle';s.style.left=Math.random()*100+'%';s.style.top=(45+Math.random()*55)+'%';s.style.animationDelay=Math.random()*2+'s';s.style.animationDuration=(2.2+Math.random()*2)+'s';holder.appendChild(s)}
 clearTimeout(openingTimer);openingTimer=setTimeout(showLetter,5400);
}
function showLetter(){clearTimeout(openingTimer);document.querySelector('#opening').classList.remove('active');document.querySelector('#opening').setAttribute('aria-hidden','true');document.querySelector('#letterScreen').classList.add('active');document.querySelector('#letterScreen').setAttribute('aria-hidden','false');}
function animate(){requestAnimationFrame(animate);const t=clock.getElapsedTime();if(introEnabled){const p=THREE.MathUtils.clamp((performance.now()-introStart)/5200,0,1);particleMaterial.uniforms.uProgress.value=p;if(p>=1)introEnabled=false}
 particleMaterial.uniforms.uTime.value=t;if(autoRotate&&!dragging)rotY+=.0014;tree.rotation.y=rotY;camera.position.z=THREE.MathUtils.damp(camera.position.z,zoom,5,clock.getDelta());
 bulbs.forEach((b,i)=>b.scale.setScalar(.8+.28*(.5+.5*Math.sin(t*3.2+i*1.7))));
 if(snowOn){const p=snow.geometry.attributes.position,v=snow.userData.speeds;for(let i=0;i<v.length;i++){let y=p.getY(i)-v[i]*.012;if(y<-.2)y=12;p.setY(i,y);p.setX(i,p.getX(i)+Math.sin(t+i)*.001)}p.needsUpdate=true}
 renderer.render(scene,camera)}
