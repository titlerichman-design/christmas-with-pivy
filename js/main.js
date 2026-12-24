import * as THREE from 'three';

const $ = (s)=>document.querySelector(s);
const stage=$('#stage'), loading=$('#loading'), errorPanel=$('#errorPanel');
let renderer,scene,camera,tree,snow,bulbs=[],ornaments=[],starLight,mainGift;
let autoRotate=true,lightsOn=true,snowOn=true,dragging=false,rotY=0,rotX=0,lastX=0,lastY=0;
let introStart=performance.now(),introProgress=0,introActive=true;
let lang='th',audioCtx=null,masterGain=null,musicTimer=null,soundOn=false;
const clock=new THREE.Clock();
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;

try{init();}catch(e){console.error(e);errorPanel.hidden=false;loading.classList.add('done');}

function init(){
  scene=new THREE.Scene();scene.background=new THREE.Color(0x07101a);scene.fog=new THREE.FogExp2(0x07101a,.024);
  camera=new THREE.PerspectiveCamera(36,innerWidth/innerHeight,.1,100);camera.position.set(0,4.4,16.2);camera.lookAt(0,3.5,0);
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
  stage.appendChild(renderer.domElement);
  scene.add(new THREE.AmbientLight(0x9baacb,.72));
  const moon=new THREE.DirectionalLight(0xb9cbed,1.7);moon.position.set(-5,10,-4);moon.castShadow=true;scene.add(moon);
  const warm=new THREE.PointLight(0xffbd68,42,17);warm.position.set(0,2.5,4);scene.add(warm);
  const rim=new THREE.PointLight(0x4a83bf,32,20);rim.position.set(4,5,-4);scene.add(rim);
  makeGround();makeTree();makeSnow();makeStars();makeMainGift();wireControls();animate();
  setTimeout(()=>loading.classList.add('done'),650);
}

function makeGround(){
  const floor=new THREE.Mesh(new THREE.CircleGeometry(6.5,96),new THREE.MeshStandardMaterial({color:0x101c2a,roughness:.95}));floor.rotation.x=-Math.PI/2;floor.position.y=-.08;floor.receiveShadow=true;scene.add(floor);
  const halo=new THREE.Mesh(new THREE.RingGeometry(2.6,5.8,96),new THREE.MeshBasicMaterial({color:0xc6b78e,transparent:true,opacity:.13,side:THREE.DoubleSide}));halo.rotation.x=-Math.PI/2;halo.position.y=-.06;scene.add(halo);
}
function makeTree(){
  tree=new THREE.Group();scene.add(tree);
  // One continuous, tapered trunk reaches almost to the star.
  const trunkMat=new THREE.MeshStandardMaterial({color:0x503421,roughness:1});
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.035,.28,7.05,14,12),trunkMat);trunk.position.y=3.48;trunk.castShadow=true;tree.add(trunk);
  // Dense layered fir boughs: each branch starts at the trunk and fans outward/down.
  const branchMat=new THREE.MeshStandardMaterial({color:0x244a36,roughness:.88});
  const branchDark=new THREE.MeshStandardMaterial({color:0x173c2c,roughness:.94});
  const needleMats=[0x244f39,0x2d6043,0x356b49,0x1c432f,0x416f4d].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.84}));
  for(let tier=0;tier<27;tier++){
    const y=.62+tier*.235, t=tier/27, radius=2.45*Math.pow(1-t,.88)+.12;
    const count=8+(tier%3);
    for(let b=0;b<count;b++){
      const a=(b/count)*Math.PI*2+(tier%2)*.19;
      const length=radius*(.86+Math.random()*.2);
      const start=new THREE.Vector3(0,y,0);
      const end=new THREE.Vector3(Math.cos(a)*length,y-.22-Math.random()*.12,Math.sin(a)*length);
      addBranch(tree,start,end,branchMat,.035*(1-t)+.009);
      // Smaller side shoots, attached to the main branch, create irregular natural tiers.
      for(let k=1;k<=5;k++){
        const f=k/6, p=start.clone().lerp(end,f);
        const side=(Math.random()>.5?1:-1)*(.18+Math.random()*.24);
        const tip=p.clone().add(new THREE.Vector3(Math.cos(a+side)*(.25+radius*.12),-.12-Math.random()*.09,Math.sin(a+side)*(.25+radius*.12)));
        addBranch(tree,p,tip,branchDark,.014);
        addNeedleCluster(tree,tip,a+side,needleMats[Math.floor(Math.random()*needleMats.length)],.23+radius*.1);
      }
      addNeedleCluster(tree,end,a,needleMats[Math.floor(Math.random()*needleMats.length)],.32+radius*.13);
    }
  }
  // Fine pine sprays distributed over the silhouette; oriented outward and slightly down.
  for(let i=0;i<1350;i++){
    const y=.65+Math.random()*6.15,t=(y-.65)/6.15,r=2.45*Math.pow(1-t,.88);
    const a=Math.random()*Math.PI*2,rr=r*(.72+Math.random()*.27);
    const p=new THREE.Vector3(Math.cos(a)*rr,y,Math.sin(a)*rr);
    const dir=new THREE.Vector3(Math.cos(a)*(.45+Math.random()*.55),-.45-Math.random()*.5,Math.sin(a)*(.45+Math.random()*.55)).normalize();
    addNeedleCluster(tree,p,Math.atan2(dir.z,dir.x),needleMats[Math.floor(Math.random()*needleMats.length)],.16+Math.random()*.2);
  }
  // Warm spiralling string and lights.
  const pts=[];const turns=10.5,steps=850;
  for(let i=0;i<=steps;i++){const t=i/steps,y=.9+t*5.85,r=2.35*Math.pow(1-t,.88)+.07,a=t*Math.PI*2*turns;pts.push(new THREE.Vector3(Math.cos(a)*r,y,Math.sin(a)*r));}
  tree.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0xd5b778,transparent:true,opacity:.48})));
  const lampColors=[0xffd27b,0xffe7b4,0xe9b96c,0xf6d8a0];
  const lampMats=lampColors.map(c=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:2.2,roughness:.22}));
  for(let i=0;i<190;i++){const t=.03+Math.random()*.94,y=.9+t*5.85,r=2.35*Math.pow(1-t,.88)+.08,a=t*Math.PI*2*turns+(Math.random()-.5)*.13;const m=new THREE.Mesh(new THREE.SphereGeometry(.025+Math.random()*.018,9,8),lampMats[i%lampMats.length]);m.position.set(Math.cos(a)*r,y,Math.sin(a)*r);tree.add(m);bulbs.push(m);}
  const baubles=[0xb52b43,0xd5ad65,0xc9c8c0,0x28604b].map(c=>new THREE.MeshStandardMaterial({color:c,metalness:.72,roughness:.2}));
  for(let i=0;i<52;i++){const t=.13+Math.random()*.77,y=.9+t*5.75,r=2.35*Math.pow(1-t,.88),a=Math.random()*Math.PI*2,rr=r*(.78+Math.random()*.18);const ball=new THREE.Mesh(new THREE.SphereGeometry(.065+Math.random()*.045,14,12),baubles[i%baubles.length]);ball.position.set(Math.cos(a)*rr,y,Math.sin(a)*rr);ball.castShadow=true;tree.add(ball);ornaments.push(ball);}
  makeTopper();
}
function addBranch(parent,a,b,mat,r){
  const d=b.clone().sub(a),len=d.length(),mesh=new THREE.Mesh(new THREE.CylinderGeometry(r*.22,r,len,5),mat);
  mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());mesh.castShadow=true;parent.add(mesh);
}
function addNeedleCluster(parent,p,angle,mat,size){
  const group=new THREE.Group();group.position.copy(p);group.rotation.y=angle;group.rotation.z=-.28;parent.add(group);
  for(let i=0;i<7;i++){const spread=(i-3)*.17, len=size*(.72+Math.random()*.5);const needle=new THREE.Mesh(new THREE.ConeGeometry(.025,len,4),mat);needle.position.set(spread,-len*.28,Math.sin(i*1.7)*.045);needle.rotation.z=-.55+(Math.random()-.5)*.5;needle.rotation.x=(Math.random()-.5)*.45;group.add(needle);}
}
function makeTopper(){
  const g=new THREE.Group();g.position.set(0,7.12,0);tree.add(g);
  const shape=new THREE.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2===0?.34:.15,x=Math.cos(a)*r,y=Math.sin(a)*r;i?shape.lineTo(x,y):shape.moveTo(x,y);}shape.closePath();
  const star=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:.08,bevelEnabled:true,bevelSegments:3,bevelSize:.025,bevelThickness:.025}),new THREE.MeshStandardMaterial({color:0xffd77d,emissive:0xffad35,emissiveIntensity:3,metalness:.5,roughness:.2}));g.add(star);
  starLight=new THREE.PointLight(0xffd17b,55,10);starLight.position.set(0,7.2,0);tree.add(starLight);
}
function makeSnow(){
  const count=1100,arr=new Float32Array(count*3),speeds=new Float32Array(count);
  for(let i=0;i<count;i++){arr[i*3]=(Math.random()-.5)*18;arr[i*3+1]=Math.random()*12;arr[i*3+2]=(Math.random()-.5)*14;speeds[i]=.35+Math.random()*.8;}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(arr,3));
  snow=new THREE.Points(geo,new THREE.PointsMaterial({color:0xe5efff,size:.032,transparent:true,opacity:.78}));snow.userData.speeds=speeds;scene.add(snow);
}
function makeStars(){const arr=[];for(let i=0;i<300;i++)arr.push((Math.random()-.5)*36,Math.random()*18-1,-8-Math.random()*14);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(arr,3));scene.add(new THREE.Points(g,new THREE.PointsMaterial({color:0xb9c9e8,size:.018,transparent:true,opacity:.72})));}
function makeMainGift(){
  mainGift=new THREE.Group();mainGift.position.set(0,.42,2.35);scene.add(mainGift);
  const blue=new THREE.MeshStandardMaterial({color:0x102b50,roughness:.35,metalness:.22}),gold=new THREE.MeshStandardMaterial({color:0xd8bd83,metalness:.72,roughness:.22});
  const box=new THREE.Mesh(new THREE.BoxGeometry(1.18,.82,.95),blue);box.position.y=.42;box.castShadow=true;mainGift.add(box);
  const lid=new THREE.Mesh(new THREE.BoxGeometry(1.28,.18,1.05),blue);lid.position.y=.93;mainGift.add(lid);
  const v=new THREE.Mesh(new THREE.BoxGeometry(.13,.84,.98),gold);v.position.set(0,.43,0);mainGift.add(v);
  const h=new THREE.Mesh(new THREE.BoxGeometry(1.2,.1,.12),gold);h.position.set(0,.9,0);mainGift.add(h);
  const bow1=new THREE.Mesh(new THREE.TorusGeometry(.17,.035,8,18,Math.PI*1.65),gold);bow1.position.set(-.13,1.08,0);bow1.rotation.z=.3;mainGift.add(bow1);
  const bow2=bow1.clone();bow2.position.x=.13;bow2.rotation.z=-.3;mainGift.add(bow2);
  const glow=new THREE.PointLight(0xffc66d,5,3.5);glow.position.set(0,1.3,0);mainGift.add(glow);
  mainGift.userData.glow=glow;
  mainGift.userData.hit=new THREE.Mesh(new THREE.BoxGeometry(1.6,1.55,1.4),new THREE.MeshBasicMaterial({visible:false}));mainGift.userData.hit.position.y=.65;mainGift.add(mainGift.userData.hit);
}
function wireControls(){
  const canvas=renderer.domElement;
  canvas.addEventListener('pointerdown',e=>{dragging=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{if(!dragging)return;rotY+=(e.clientX-lastX)*.008;rotX=THREE.MathUtils.clamp(rotX+(e.clientY-lastY)*.003,-.18,.18);lastX=e.clientX;lastY=e.clientY;});
  canvas.addEventListener('pointerup',e=>{dragging=false;const rect=canvas.getBoundingClientRect();const x=((e.clientX-rect.left)/rect.width)*2-1,y=-((e.clientY-rect.top)/rect.height)*2+1;const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(x,y),camera);if(ray.intersectObject(mainGift,true).length)showGift();});
  canvas.addEventListener('pointercancel',()=>dragging=false);
  let pinchStart=0,startZ=0;
  canvas.addEventListener('touchstart',e=>{if(e.touches.length===2){pinchStart=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);startZ=camera.position.z;}},{passive:true});
  canvas.addEventListener('touchmove',e=>{if(e.touches.length===2){const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);camera.position.z=THREE.MathUtils.clamp(startZ-(d-pinchStart)*.018,10,20);}},{passive:true});
  canvas.addEventListener('wheel',e=>{camera.position.z=THREE.MathUtils.clamp(camera.position.z+e.deltaY*.009,10,20);},{passive:true});
  $('#rotateBtn').onclick=e=>{autoRotate=!autoRotate;e.currentTarget.classList.toggle('active',autoRotate);};
  $('#lightsBtn').onclick=e=>{lightsOn=!lightsOn;bulbs.forEach(b=>b.visible=lightsOn);starLight.intensity=lightsOn?55:7;e.currentTarget.classList.toggle('active',lightsOn);};
  $('#snowBtn').onclick=e=>{snowOn=!snowOn;snow.visible=snowOn;e.currentTarget.classList.toggle('active',snowOn);};
  $('#replayBtn').onclick=()=>{introStart=performance.now();introProgress=0;introActive=true;};
  $('#soundBtn').onclick=()=>{if(!soundOn){startAudio();soundOn=true;$('#soundBtn').classList.add('active');$('#volumePanel').classList.add('show');}else{stopAudio();soundOn=false;$('#soundBtn').classList.remove('active');$('#volumePanel').classList.remove('show');}};
  $('#volume').addEventListener('input',e=>{if(masterGain)masterGain.gain.value=Number(e.target.value);});
  $('#langBtn').onclick=()=>setLanguage(lang==='th'?'en':'th');
  $('#helpBtn').onclick=()=>openModal('helpModal');
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>closeModal(b.dataset.close));
  $('#giftBox').onclick=beginGiftSequence;$('#giftBox').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();beginGiftSequence();}};
  $('#skipGift').onclick=showLetter;
  $('#backToTree').onclick=()=>{$('#letterOverlay').classList.remove('show');$('#letterOverlay').setAttribute('aria-hidden','true');};
  $('#replayGift').onclick=()=>{$('#letterOverlay').classList.remove('show');showGift();};
  let idleTimer;const fadeControls=()=>{clearTimeout(idleTimer);$('#bottomUi').style.opacity='1';idleTimer=setTimeout(()=>$('#bottomUi').style.opacity='.28',5000);};
  ['pointermove','touchstart','click'].forEach(ev=>window.addEventListener(ev,fadeControls,{passive:true}));fadeControls();
  addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));});
}
function setLanguage(value){lang=value;document.documentElement.lang=lang;document.querySelectorAll('[data-th][data-en]').forEach(el=>{el.innerHTML=el.dataset[lang];});$('#langBtn').textContent=lang==='th'?'EN / TH':'TH / EN';}
function openModal(id){$('#'+id).classList.add('show');$('#'+id).setAttribute('aria-hidden','false');}
function closeModal(id){$('#'+id).classList.remove('show');$('#'+id).setAttribute('aria-hidden','true');}
function showGift(){$('#giftOverlay').classList.add('show');$('#giftOverlay').classList.remove('opening');$('#giftOverlay').setAttribute('aria-hidden','false');}
function beginGiftSequence(){
  if(!$('#giftOverlay').classList.contains('show'))showGift();
  $('#giftOverlay').classList.add('opening');playBell();
  setTimeout(showLetter,5200);
}
function showLetter(){$('#giftOverlay').classList.remove('show','opening');$('#giftOverlay').setAttribute('aria-hidden','true');$('#letterOverlay').classList.add('show');$('#letterOverlay').setAttribute('aria-hidden','false');}
function startAudio(){
  try{audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();audioCtx.resume();masterGain=audioCtx.createGain();masterGain.gain.value=Number($('#volume').value);masterGain.connect(audioCtx.destination);
    // Original, synthesized gentle bell-like arpeggio; no third-party recording.
    const notes=[523.25,659.25,783.99,659.25,587.33,698.46,880,698.46];let i=0;
    musicTimer=setInterval(()=>{if(!soundOn&&i>0)return;const f=notes[i%notes.length];tone(f,.95,.13);i++;},1150);
  }catch(e){console.warn('Audio unavailable',e);}
}
function stopAudio(){if(musicTimer)clearInterval(musicTimer);musicTimer=null;if(masterGain)masterGain.gain.setTargetAtTime(0,audioCtx.currentTime,.15);}
function tone(freq,duration,volume){if(!audioCtx||!masterGain)return;const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();osc.type='sine';osc.frequency.value=freq;gain.gain.setValueAtTime(0,audioCtx.currentTime);gain.gain.linearRampToValueAtTime(volume,audioCtx.currentTime+.025);gain.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);osc.connect(gain);gain.connect(masterGain);osc.start();osc.stop(audioCtx.currentTime+duration+.03);}
function playBell(){if(!audioCtx){try{audioCtx=new (window.AudioContext||window.webkitAudioContext)();masterGain=audioCtx.createGain();masterGain.gain.value=.35;masterGain.connect(audioCtx.destination);}catch(e){return;}}[784,988,1175].forEach((f,i)=>setTimeout(()=>tone(f,.8,.12),i*150));}
function animate(){
  requestAnimationFrame(animate);const t=clock.getElapsedTime();
  if(introActive){introProgress=THREE.MathUtils.clamp((performance.now()-introStart)/4800,0,1);if(introProgress>=1)introActive=false;tree.scale.setScalar(.12+.88*THREE.MathUtils.easeOutCubic(introProgress));}
  if(autoRotate&&!dragging)rotY+=.0012;tree.rotation.y=rotY;tree.rotation.x=rotX;
  bulbs.forEach((b,i)=>b.scale.setScalar(.82+.22*(.5+.5*Math.sin(t*2.5+i*1.7))));
  if(snowOn){const p=snow.geometry.attributes.position,s=snow.userData.speeds;for(let i=0;i<s.length;i++){let y=p.getY(i)-s[i]*.009;if(y<-.2)y=12;p.setY(i,y);p.setX(i,p.getX(i)+Math.sin(t+i)*.0009);}p.needsUpdate=true;}
  if(mainGift){mainGift.position.y=.42+Math.sin(t*1.1)*.035;mainGift.userData.glow.intensity=4.3+.8*Math.sin(t*2);}
  renderer.render(scene,camera);
}
