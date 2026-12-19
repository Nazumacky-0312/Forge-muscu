/* Body Forge — vrai atlas musculaire 3D Open Anatomy, homme et femme. */
let THREE, GLTFLoader, MeshoptDecoder;
/* Le moteur et les modèles sont fournis avec l'appli (dossiers vendor/ et models/) : ils
   ne dépendent plus d'un CDN, marchent hors ligne après une première visite et dans l'aperçu.
   Les CDN restent une solution de secours si un fichier local manque. */
const LOCAL_ENGINE=new URL('../vendor/three-0.160.0/',import.meta.url).href;
const LOCAL_MODELS=new URL('../models/open-anatomy/',import.meta.url).href;
const ENGINE_SOURCES={
  local:[LOCAL_ENGINE+'three.module.min.js',LOCAL_ENGINE+'GLTFLoader.js',LOCAL_ENGINE+'meshopt_decoder.module.js'],
  esm:['https://esm.sh/three@0.160.0','https://esm.sh/three@0.160.0/examples/jsm/loaders/GLTFLoader.js','https://esm.sh/three@0.160.0/examples/jsm/libs/meshopt_decoder.module.js'],
  jsdelivr:['https://cdn.jsdelivr.net/npm/three@0.160.0/+esm','https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js/+esm','https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/meshopt_decoder.module.js/+esm']
};
async function loadEngine(base) {
  const [three, loader, meshopt] = await Promise.all(ENGINE_SOURCES[base].map(url=>import(url)));
  THREE = three;
  GLTFLoader = loader.GLTFLoader;
  MeshoptDecoder = meshopt.MeshoptDecoder;
}
let engineError=null;
for(const base of ['local','esm','jsdelivr']){
  try{await loadEngine(base);engineError=null;break;}catch(error){engineError=engineError||error;}
}
if(engineError){
  console.warn('Forge Muscu — moteur 3D indisponible, le bodygraph de secours reste actif.', engineError);
  window.dispatchEvent(new CustomEvent('forge-avatar-error', {detail:'Le moteur 3D ne s’est pas chargé. Le bodygraph de secours reste disponible.'}));
}

const activeMuscleColor=()=>(window.FM&&window.FM.couleurAccent)||'#c5f36b';
const BASE_COLOR='#788792';
const SKIN_COLOR='#c3cbd2';
const STUDIO_ACCENT='#b8c5ce';
const MUSCLE_GROUP={
  abdominal_muscles:'abs', intercostals_l:'abs', intercostals_r:'abs',
  back_muscles_l:'back', back_muscles_r:'back',
  calf_l:'calves', calf_r:'calves', shin_muscles_l:'calves', shin_muscles_r:'calves',
  chest_muscles_l:'chest', chest_muscles_r:'chest',
  deltoid_l:'shoulders', deltoid_r:'shoulders',
  shoulder_muscles_l:'shoulders', shoulder_muscles_r:'shoulders',
  rotator_cuff_l:'shoulders', rotator_cuff_r:'shoulders',
  forearm_muscles_l:'forearms', forearm_muscles_r:'forearms',
  gluteal_l:'glutes', gluteal_r:'glutes',
  hamstrings_l:'hamstrings', hamstrings_r:'hamstrings',
  quadriceps_l:'quads', quadriceps_r:'quads',
  trapezius_l:'traps', trapezius_r:'traps',
  upper_arm_muscles_l:'upperarms', upper_arm_muscles_r:'upperarms'
};
/* V2 : chaque maillage est découpé en muscles précis (js/body-forge-zones.js). */
const SELECT_COLOR='#fff2a8';
const ZONES=()=>window.ForgeMuscleZones||null;
const ZKEYS=()=>Object.keys(ZONES()?.MUSCLES||{});
function isMuscleOwner(name){return Object.prototype.hasOwnProperty.call(MUSCLE_GROUP,name)||!!ZONES()?.connu(name);}
function zoneGroup(key){return ZONES()?.MUSCLES[key]?.groupe||'';}
function zoneColor(key,ranks,selected){
  if(selected&&key===selected)return SELECT_COLOR;
  const group=zoneGroup(key);
  return group&&(ranks[group]??-1)>=0?activeMuscleColor():BASE_COLOR;
}
/* Calcule une fois, pour chaque sommet, le muscle précis auquel il appartient. */
function buildZones(model){
  const Z=ZONES();if(!Z)return;
  const keys=ZKEYS();model.updateMatrixWorld(true);
  const P=new THREE.Vector3(),N=new THREE.Vector3(),nm=new THREE.Matrix3();
  model.traverse(node=>{
    if(!node.isMesh||!node.userData.forgeOwner)return;
    const owner=node.userData.forgeOwner;
    if(!owner.userData.zoneBox)owner.userData.zoneBox=new THREE.Box3().setFromObject(owner);
    const box=owner.userData.zoneBox;
    node.geometry=node.geometry.clone();
    const pos=node.geometry.attributes.position,nor=node.geometry.attributes.normal;
    nm.getNormalMatrix(node.matrixWorld);
    const zones=new Uint8Array(pos.count);
    for(let i=0;i<pos.count;i++){
      P.fromBufferAttribute(pos,i).applyMatrix4(node.matrixWorld);
      if(nor)N.fromBufferAttribute(nor,i).applyMatrix3(nm).normalize();else N.set(0,0,1);
      const k=keys.indexOf(Z.zone(owner.name,P,N,box));
      zones[i]=k<0?255:k;
    }
    node.userData.forgeZones=zones;
    node.geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(pos.count*3),3));
  });
}
function paintZones(model,ranks,selected){
  const keys=ZKEYS();const cache=new Map();const c=new THREE.Color();
  model.traverse(node=>{
    const zones=node.userData?.forgeZones;if(!zones)return;
    const col=node.geometry.attributes.color;
    for(let i=0;i<zones.length;i++){
      const key=keys[zones[i]]||'';
      let rgb=cache.get(key);
      if(!rgb){c.set(zoneColor(key,ranks,selected));rgb=[c.r,c.g,c.b];cache.set(key,rgb);}
      col.setXYZ(i,rgb[0],rgb[1],rgb[2]);
    }
    col.needsUpdate=true;
  });
}
const loader=GLTFLoader?new GLTFLoader():null;
if(loader)loader.setMeshoptDecoder(MeshoptDecoder);
const modelCache=new Map();
async function getModel(sex,onProgress){
  const key=sex==='f'?'female':'male';
  if(!loader)throw new Error('Moteur 3D indisponible hors ligne.');
  if(modelCache.has(key))return modelCache.get(key);
  const file='anatomy-'+key+'.glb';
  const promise=loader.loadAsync(LOCAL_MODELS+file,onProgress)
    .catch(()=>loader.loadAsync('https://cdn.jsdelivr.net/npm/open-anatomy-3d@0.1.0/models/'+file,onProgress))
    .then(gltf=>gltf.scene);
  modelCache.set(key,promise);
  try{return await promise;}catch(error){modelCache.delete(key);throw error;}
}
function rankColor(key,ranks){
  const group=MUSCLE_GROUP[key];
  if(!group)return BASE_COLOR;
  let rank=ranks[group]??-1;
  if(group==='upperarms')rank=Math.max(ranks.biceps??-1,ranks.triceps??-1);
  return rank>=0?activeMuscleColor():BASE_COLOR;
}
function makeAnatomy(source,ranks){
  const model=source.clone(true);
  model.name='forge-anatomy-model';
  model.traverse(node=>{
    if(node.parent===model){
      node.visible=node.name==='muscles'||node.name==='skin';
    }
  });
  let muscleCount=0,skinMeshCount=0;
  model.traverse(node=>{
    if(!node.isMesh)return;
    let systemRoot=node;
    while(systemRoot&&systemRoot!==model&&systemRoot.parent!==model)systemRoot=systemRoot.parent;
    if(systemRoot?.name==='skin'){
      node.material=new THREE.MeshPhysicalMaterial({
        color:SKIN_COLOR,roughness:.58,metalness:0,transparent:true,opacity:.2,
        depthWrite:false,side:THREE.DoubleSide,clearcoat:.08,clearcoatRoughness:.72
      });
      node.renderOrder=2;
      node.raycast=()=>{};
      node.castShadow=false;
      node.receiveShadow=true;
      skinMeshCount++;
      return;
    }
    let owner=node;
    while(owner&&owner!==model&&!isMuscleOwner(owner.name))owner=owner.parent;
    if(!owner||owner===model)return;
    node.userData.forgeOwner=owner;
    if(ZONES()){
      /* Couleur par sommet : chaque muscle précis garde sa propre couleur (ex. biceps suivi, triceps non suivi). */
      node.material=new THREE.MeshPhysicalMaterial({
        color:'#ffffff',vertexColors:true,roughness:.5,metalness:0,side:THREE.DoubleSide,
        clearcoat:.16,clearcoatRoughness:.62
      });
    }else{
      const color=rankColor(owner.name,ranks);
      const highlighted=color===activeMuscleColor();
      node.material=new THREE.MeshPhysicalMaterial({
        color,roughness:highlighted?.42:.56,metalness:0,side:THREE.DoubleSide,
        clearcoat:highlighted?.22:.12,clearcoatRoughness:.62,
        emissive:highlighted?activeMuscleColor():'#000000',
        emissiveIntensity:highlighted?.045:0
      });
    }
    node.renderOrder=1;
    node.castShadow=true;
    node.receiveShadow=true;
    muscleCount++;
  });
  if(!muscleCount)throw new Error('Aucun muscle détecté dans le modèle anatomique.');
  if(ZONES()){buildZones(model);paintZones(model,ranks,'');model.userData.preciseZones=true;}
  model.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(model);
  const size=bounds.getSize(new THREE.Vector3());
  const center=bounds.getCenter(new THREE.Vector3());
  model.position.set(-center.x,-bounds.min.y,-center.z);
  model.userData.bodyHeight=size.y;
  model.userData.muscleCount=muscleCount;
  model.userData.skinMeshCount=skinMeshCount;
  return model;
}
function mount(container,initial){
  if(container.__forge3d?.dispose)container.__forge3d.dispose();
  const width=Math.max(220,container.clientWidth||300),height=Math.max(320,container.clientHeight||390);
  const scene=new THREE.Scene();
  scene.background=null;
  const camera=new THREE.PerspectiveCamera(31,width/height,.01,100);
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65));
  renderer.setSize(width,height);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.04;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  container.replaceChildren(renderer.domElement);
  const hemi=new THREE.HemisphereLight('#edf3f7','#303b45',1.55);scene.add(hemi);
  const keyLight=new THREE.DirectionalLight('#fff2e4',2.65);
  keyLight.position.set(-2.8,4.5,3.8);keyLight.castShadow=true;
  keyLight.shadow.mapSize.set(1024,1024);
  keyLight.shadow.camera.left=-2;keyLight.shadow.camera.right=2;keyLight.shadow.camera.top=2.2;keyLight.shadow.camera.bottom=-.2;
  keyLight.shadow.camera.near=.1;keyLight.shadow.camera.far=12;
  keyLight.shadow.camera.updateProjectionMatrix();
  keyLight.shadow.bias=-.00018;keyLight.shadow.normalBias=.025;
  scene.add(keyLight);
  const fill=new THREE.DirectionalLight('#b7c9d8',.92);fill.position.set(3,2,-3);scene.add(fill);
  const rim=new THREE.DirectionalLight('#e4edf4',1.65);rim.position.set(-1,2.4,-4);scene.add(rim);
  const front=new THREE.DirectionalLight('#ffffff',.52);front.position.set(0,1,5);scene.add(front);
  const ground=new THREE.Mesh(new THREE.CircleGeometry(.82,80),new THREE.MeshPhysicalMaterial({color:'#202a33',roughness:.72,metalness:.08,clearcoat:.18}));
  ground.rotation.x=-Math.PI/2;ground.position.y=-.026;ground.scale.set(1.2,1.2,1);ground.receiveShadow=true;scene.add(ground);
  const pedestal=new THREE.Mesh(new THREE.CylinderGeometry(.43,.47,.035,72),new THREE.MeshPhysicalMaterial({color:'#303c46',roughness:.48,metalness:.22,clearcoat:.3}));
  pedestal.position.y=-.012;pedestal.receiveShadow=true;pedestal.castShadow=true;scene.add(pedestal);
  const rimRing=new THREE.Mesh(new THREE.TorusGeometry(.435,.008,8,80),new THREE.MeshStandardMaterial({color:STUDIO_ACCENT,roughness:.42,metalness:.28}));
  rimRing.rotation.x=Math.PI/2;rimRing.position.y=.008;scene.add(rimRing);
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=256;shadowCanvas.height=256;
  const shadowContext=shadowCanvas.getContext('2d');
  const shadowGradient=shadowContext.createRadialGradient(128,128,8,128,128,124);
  shadowGradient.addColorStop(0,'rgba(0,0,0,.42)');shadowGradient.addColorStop(.48,'rgba(0,0,0,.2)');shadowGradient.addColorStop(1,'rgba(0,0,0,0)');
  shadowContext.fillStyle=shadowGradient;shadowContext.fillRect(0,0,256,256);
  const contactShadow=new THREE.Mesh(new THREE.PlaneGeometry(1.8,1.25),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false,opacity:.72}));
  contactShadow.rotation.x=-Math.PI/2;contactShadow.position.y=.012;contactShadow.renderOrder=1;scene.add(contactShadow);
  let sex=initial.sex==='f'?'f':'m',ranks=initial.ranks||{},avatar=null,disposed=false,loadingToken=0,raf=0,observer=null,inViewport=false;
  container.dataset.avatarRendering='false';
  let targetRotation=0,targetDistance=2.7,dragging=false,lastX=0;
  const pointers=new Map();let pinchStart=0,pinchDistance=targetDistance;
  const status=document.createElement('div');status.className='forge-avatar-model-status';status.textContent='Chargement du modèle anatomique…';container.append(status);
  function frameModel(model,modelSex){
    avatar=model;scene.add(avatar);
    container.dataset.avatarLoaded='true';container.dataset.avatarSex=modelSex==='f'?'female':'male';
    container.dataset.muscleMeshes=String(model.userData.muscleCount||0);
    container.dataset.skinMeshes=String(model.userData.skinMeshCount||0);
    container.dataset.avatarRenderStyle='studio-v2';
    delete container.dataset.avatarError;
    const h=avatar.userData.bodyHeight||1.7;
    const targetY=h*.51;
    camera.position.set(0,targetY+h*.035,h*1.95);
    camera.lookAt(0,targetY,0);
    targetDistance=camera.position.z;
    targetRotation=0;
    avatar.rotation.y=0;
  }
  async function changeModel(nextSex){
    const token=++loadingToken;
    if(!status.isConnected)container.append(status);
    status.style.display='grid';status.textContent='Chargement du modèle anatomique…';
    try{
      const source=await getModel(nextSex,p=>{
        if(p.total&&status.isConnected)status.textContent='Chargement du modèle anatomique… '+Math.round(p.loaded/p.total*100)+' %';
      });
      if(disposed||token!==loadingToken)return;
      if(avatar){scene.remove(avatar);avatar.traverse(n=>{if(n.isMesh&&n.material)n.material.dispose();});}
      frameModel(makeAnatomy(source,ranks),nextSex);
      sex=nextSex;
      status.remove();
    }catch(error){
      if(disposed||token!==loadingToken)return;
      console.error('Forge Muscu — modèle anatomique :',error);
      container.dataset.avatarLoaded='false';container.dataset.avatarError=String(error?.message||error);
      status.style.display='grid';
      status.textContent='Le modèle anatomique n’a pas pu être chargé. Vérifie ta connexion puis appuie sur Réessayer.';
      let retry=status.querySelector('button');
      if(!retry){retry=document.createElement('button');retry.type='button';retry.className='btn primaire';retry.textContent='Réessayer';retry.addEventListener('click',()=>changeModel(sex));status.append(retry);}
    }
  }
  const canvas=renderer.domElement;
  const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();
  let pointerStartX=0,pointerStartY=0,pointerMoved=false,selectedGroup='',selectedZone='';
  function pointerDown(e){
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture?.(e.pointerId);
    pointerStartX=e.clientX;pointerStartY=e.clientY;pointerMoved=false;
    if(pointers.size===1){dragging=true;lastX=e.clientX;}
    else if(pointers.size===2){const p=[...pointers.values()];pinchStart=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);pinchDistance=targetDistance;dragging=false;pointerMoved=true;}
  }
  function pointerMove(e){
    if(!pointers.has(e.pointerId)||!avatar)return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(Math.abs(e.clientX-pointerStartX)>5||Math.abs(e.clientY-pointerStartY)>5)pointerMoved=true;
    if(pointers.size>=2){const p=[...pointers.values()];const span=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);if(pinchStart>0)targetDistance=THREE.MathUtils.clamp(pinchDistance*(pinchStart/Math.max(1,span)),(avatar.userData.bodyHeight||1.7)*1.25,(avatar.userData.bodyHeight||1.7)*3.5);}
    else if(dragging){const dx=e.clientX-lastX;lastX=e.clientX;targetRotation+=dx*.009;}
  }
  function selectMuscle(e){
    if(!avatar||pointerMoved)return;
    const rect=canvas.getBoundingClientRect();
    pointer.set(((e.clientX-rect.left)/rect.width)*2-1,-((e.clientY-rect.top)/rect.height)*2+1);
    raycaster.setFromCamera(pointer,camera);
    /* Premier muscle touché (le squelette et les organes, masqués, sont ignorés). */
    const hit=raycaster.intersectObject(avatar,true).find(x=>x.object.visible&&x.object.userData.forgeOwner);
    if(!hit)return;
    let owner=hit.object;
    while(owner&&owner!==avatar&&!isMuscleOwner(owner.name))owner=owner.parent;
    if(!owner||owner===avatar)return;
    const zones=hit.object.userData.forgeZones;
    if(zones&&hit.face&&ZONES()){
      /* Muscle précis : vote des trois sommets du triangle touché. */
      const votes=[hit.face.a,hit.face.b,hit.face.c].map(i=>zones[i]);
      const idx=votes[0]===votes[1]||votes[0]===votes[2]?votes[0]:votes[1];
      const key=ZKEYS()[idx]||'';
      const info=ZONES().MUSCLES[key];
      if(info){
        selectedZone=key;selectedGroup=info.groupe;
        paintZones(avatar,ranks,key);
        container.dataset.selectedMuscle=key;
        container.dispatchEvent(new CustomEvent('forge-muscle-select',{detail:{muscle:info.groupe,zone:key,nom:info.nom,detail:info.detail,structure:owner.name}}));
        return;
      }
    }
    selectedGroup=MUSCLE_GROUP[owner.name]||'';
    if(!selectedGroup)return;
    avatar.traverse(node=>{
      if(!node.isMesh||!node.material?.emissive)return;
      let part=node;
      while(part&&part!==avatar&&!Object.prototype.hasOwnProperty.call(MUSCLE_GROUP,part.name))part=part.parent;
      const active=part&&part!==avatar&&MUSCLE_GROUP[part.name]===selectedGroup;
      node.material.emissive.set(active?'#344d24':'#000000');
      node.material.emissiveIntensity=active ? .65 : 0;
    });
    container.dispatchEvent(new CustomEvent('forge-muscle-select',{detail:{muscle:selectedGroup,structure:owner.name}}));
  }
  function pointerUp(e){const canSelect=pointers.size===1&&!pointerMoved;pointers.delete(e.pointerId);dragging=pointers.size===1;if(dragging)lastX=[...pointers.values()][0].x;if(!pointers.size)pinchStart=0;if(canSelect)selectMuscle(e);}
  function pointerCancel(e){pointers.delete(e.pointerId);dragging=false;pointerMoved=true;if(!pointers.size)pinchStart=0;}
  function wheel(e){e.preventDefault();targetDistance=THREE.MathUtils.clamp(targetDistance+Math.sign(e.deltaY)*.12,1.65,4.8);}
  canvas.addEventListener('pointerdown',pointerDown);
  canvas.addEventListener('pointermove',pointerMove);
  canvas.addEventListener('pointerup',pointerUp);
  canvas.addEventListener('pointercancel',pointerCancel);
  canvas.addEventListener('wheel',wheel,{passive:false});
  canvas.tabIndex=0;canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Atlas musculaire 3D interactif. Flèches pour tourner, plus et moins pour zoomer.');
  canvas.addEventListener('keydown',e=>{
    const h=avatar?.userData.bodyHeight||1.7;
    if(e.key==='ArrowLeft'){targetRotation-=.16;e.preventDefault();}
    else if(e.key==='ArrowRight'){targetRotation+=.16;e.preventDefault();}
    else if(e.key==='+'||e.key==='='){targetDistance=THREE.MathUtils.clamp(targetDistance-h*.12,h*1.25,h*3.5);e.preventDefault();}
    else if(e.key==='-'||e.key==='_'){targetDistance=THREE.MathUtils.clamp(targetDistance+h*.12,h*1.25,h*3.5);e.preventDefault();}
  });
  canvas.style.touchAction='none';
  function stopAnimation(){
    if(raf)cancelAnimationFrame(raf);
    raf=0;
    container.dataset.avatarRendering='false';
  }
  function scheduleAnimation(){
    if(disposed||!inViewport||document.visibilityState==='hidden'||raf)return;
    container.dataset.avatarRendering='true';
    raf=requestAnimationFrame(animate);
  }
  function onVisibilityChange(){
    if(document.visibilityState==='hidden')stopAnimation();
    else scheduleAnimation();
  }
  function animate(){
    raf=0;
    if(disposed||!inViewport||document.visibilityState==='hidden'){
      stopAnimation();
      return;
    }
    if(avatar)avatar.rotation.y+=(targetRotation-avatar.rotation.y)*.09;
    container.dataset.avatarZoom=targetDistance.toFixed(2);
    const wantedZ=targetDistance;
    camera.position.z+=(wantedZ-camera.position.z)*.08;
    renderer.render(scene,camera);
    scheduleAnimation();
  }
  document.addEventListener('visibilitychange',onVisibilityChange);
  const resize=new ResizeObserver(()=>{
    if(disposed)return;
    const w=Math.max(220,container.clientWidth||300),h=Math.max(320,container.clientHeight||390);
    camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);
  });
  resize.observe(container);
  if('IntersectionObserver' in window){
    observer=new IntersectionObserver(entries=>{
      inViewport=entries.some(entry=>entry.isIntersecting);
      if(inViewport)scheduleAnimation();
      else stopAnimation();
    },{rootMargin:'0px'});
    observer.observe(container);
  }else{
    inViewport=true;
    scheduleAnimation();
  }
  changeModel(sex);
  const api={
    setSex(value){const next=value==='f'?'f':'m';if(next!==sex)changeModel(next);},
    setView(value){targetRotation=value==='back'?Math.PI:0;},
    reset(){targetRotation=0;const h=avatar?.userData.bodyHeight||1.7;targetDistance=h*1.95;},
    zoom(direction){const h=avatar?.userData.bodyHeight||1.7;targetDistance=THREE.MathUtils.clamp(targetDistance+(direction>0?-h*.18:h*.18),h*1.25,h*3.5);},
    dispose(){
      if(disposed)return;disposed=true;loadingToken++;stopAnimation();observer?.disconnect();document.removeEventListener('visibilitychange',onVisibilityChange);resize.disconnect();
      canvas.removeEventListener('pointerdown',pointerDown);canvas.removeEventListener('pointermove',pointerMove);
      canvas.removeEventListener('pointerup',pointerUp);canvas.removeEventListener('pointercancel',pointerCancel);
      canvas.removeEventListener('wheel',wheel);
      if(avatar){scene.remove(avatar);avatar.traverse(n=>{if(n.isMesh&&n.material)n.material.dispose();});}
      renderer.dispose();delete container.dataset.avatarLoaded;delete container.dataset.avatarSex;delete container.dataset.muscleMeshes;delete container.dataset.skinMeshes;delete container.dataset.avatarRenderStyle;delete container.dataset.avatarRendering;container.replaceChildren();
    }
  };
  container.__forge3d=api;return api;
}
window.ForgeAvatar3D={mount};
window.dispatchEvent(new Event('forge-avatar-ready'));
