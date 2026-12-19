/* Photos de progression : stockage local IndexedDB, sans aucun service en ligne.
   La sauvegarde passe par le fichier « sauvegarde complète » (js/sauvegarde-complete.js). */
(function(root){
  'use strict';
  const FM=root.FM;
  if(!FM||!FM.vues||!FM.vues.suivi)return;

  const DB_NAME='forge-muscu-media-v1';
  const STORE='photos';
  const MAX_BYTES=15*1024*1024;
  const MAX_DIMENSION=1600;
  let activeUrls=[];
  let refreshToken=0;

  const node=(tag,cls,text)=>{
    const el=root.document.createElement(tag);
    if(cls)el.className=cls;
    if(text!==undefined)el.textContent=text;
    return el;
  };
  const today=()=>{
    const d=new Date();
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  };
  const openDb=()=>new Promise((resolve,reject)=>{
    if(!root.indexedDB){reject(new Error('Le stockage local des photos n’est pas disponible sur ce navigateur.'));return;}
    const request=root.indexedDB.open(DB_NAME,1);
    request.onupgradeneeded=()=>{
      const db=request.result;
      if(!db.objectStoreNames.contains(STORE)){
        const store=db.createObjectStore(STORE,{keyPath:'id'});
        store.createIndex('date','date',{unique:false});
      }
    };
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error||new Error('Ouverture du stockage photo impossible.'));
  });
  const requestValue=request=>new Promise((resolve,reject)=>{
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error||new Error('Opération de stockage impossible.'));
  });
  async function getPhotos(){
    const db=await openDb();
    try{return await requestValue(db.transaction(STORE,'readonly').objectStore(STORE).getAll())||[];}
    finally{db.close();}
  }
  async function putPhoto(photo){
    const db=await openDb();
    try{
      await new Promise((resolve,reject)=>{
        const tx=db.transaction(STORE,'readwrite');
        tx.objectStore(STORE).put(photo);
        tx.oncomplete=resolve;
        tx.onerror=()=>reject(tx.error||new Error('Enregistrement local impossible.'));
        tx.onabort=()=>reject(tx.error||new Error('Enregistrement local annulé.'));
      });
    }finally{db.close();}
  }
  async function removeLocal(id){
    const db=await openDb();
    try{
      await new Promise((resolve,reject)=>{
        const tx=db.transaction(STORE,'readwrite');
        tx.objectStore(STORE).delete(id);
        tx.oncomplete=resolve;
        tx.onerror=()=>reject(tx.error||new Error('Suppression locale impossible.'));
        tx.onabort=()=>reject(tx.error||new Error('Suppression locale annulée.'));
      });
    }finally{db.close();}
  }
  async function compressImage(file){
    let bitmap=null,source=null,width=0,height=0;
    if(root.createImageBitmap){
      try{bitmap=await root.createImageBitmap(file);source=bitmap;width=bitmap.width;height=bitmap.height;}catch(_){}
    }
    if(!source){
      const url=root.URL.createObjectURL(file);
      try{
        const image=await new Promise((resolve,reject)=>{
          const img=new Image();
          img.onload=()=>resolve(img);
          img.onerror=()=>reject(new Error('Cette image ne peut pas être ouverte. Choisis un fichier JPG, PNG ou WebP.'));
          img.src=url;
        });
        source=image;width=image.naturalWidth;height=image.naturalHeight;
      }finally{root.URL.revokeObjectURL(url);}
    }
    if(!width||!height){bitmap?.close?.();throw new Error('Dimensions de photo invalides.');}
    const scale=Math.min(1,MAX_DIMENSION/Math.max(width,height));
    const canvas=root.document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(width*scale));
    canvas.height=Math.max(1,Math.round(height*scale));
    const context=canvas.getContext('2d',{alpha:false});
    if(!context){bitmap?.close?.();throw new Error('Compression d’image indisponible sur ce navigateur.');}
    context.fillStyle='#111820';
    context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(source,0,0,canvas.width,canvas.height);
    bitmap?.close?.();
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',0.82));
    if(!blob)throw new Error('La compression de cette photo a échoué.');
    if(blob.size>MAX_BYTES)throw new Error('La photo reste trop volumineuse après compression (maximum 15 Mo).');
    return blob;
  }
  /* Accès pour la sauvegarde complète : lire toutes les photos, ajouter celles qui manquent (jamais d'écrasement). */
  FM.photosProgression=Object.freeze({
    lister:getPhotos,
    async ajouterManquantes(photos){
      const actuelles=new Set((await getPhotos()).filter(p=>p.blob).map(p=>p.id));
      let ajoutees=0;
      for(const photo of photos){
        if(!photo||!photo.id||!photo.blob||actuelles.has(photo.id))continue;
        await putPhoto(photo);actuelles.add(photo.id);ajoutees++;
      }
      return ajoutees;
    }
  });
  async function renderGallery(gallery,status){
    const token=++refreshToken;
    activeUrls.forEach(url=>root.URL.revokeObjectURL(url));
    activeUrls=[];
    gallery.replaceChildren();
    const toutes=await getPhotos();
    const photos=toutes.filter(photo=>photo.blob);
    /* Anciennes fiches de l'ex-cloud dont l'image n'a jamais été téléchargée ici : on les garde, on le signale. */
    const absentes=toutes.length-photos.length;
    if(absentes)gallery.append(node('p','discret forge-progress-photos-missing',absentes+' ancienne(s) photo(s) n’ont jamais été téléchargées sur cet appareil. Si tu as une sauvegarde complète qui les contient, restaure-la depuis Profil.'));
    photos.sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(new Date(b.createdAt||0).getTime()-new Date(a.createdAt||0).getTime()));
    if(!photos.length){
      gallery.append(node('p','forge-progress-photos-empty','Aucune photo pour le moment. Ajoute une photo de face, de profil ou de dos pour commencer ton suivi.'));
      return;
    }
    for(const photo of photos){
      if(token!==refreshToken)return;
      const card=node('article','forge-progress-photo');
      const image=node('img','forge-progress-photo-image');
      image.alt='Photo de progression · '+(photo.pose||'pose')+' · '+(photo.date||'');
      image.loading='lazy';
      let src='';
      if(photo.blob){
        src=root.URL.createObjectURL(photo.blob);
        activeUrls.push(src);
      }
      image.src=src;
      const info=node('div','forge-progress-photo-info');
      const poseLabel={face:'Face',profil:'Profil',dos:'Dos'}[photo.pose]||'Photo';
      info.append(node('strong','',poseLabel),node('span','',photo.date||'Date inconnue'));
      if(photo.note)info.append(node('p','',photo.note));
      info.append(node('small','forge-progress-photo-local','Sur cet appareil'));
      const actions=node('div','forge-progress-photo-actions');
      {
        const download=node('a','btn petit','Télécharger');
        download.href=src;
        const extension=photo.blob.type==='image/png'?'png':photo.blob.type==='image/jpeg'?'jpg':'webp';
        download.download='forge-muscu-'+(photo.date||'photo')+'-'+poseLabel.toLowerCase()+'.'+extension;
        actions.append(download);
      }
      const remove=node('button','btn petit danger','Supprimer');
      remove.type='button';
      remove.addEventListener('click',()=>FM.confirmer('Supprimer cette photo ?','La photo sera supprimée de cet appareil. Pense à garder une sauvegarde complète.','Supprimer',()=>deletePhoto(photo,status,gallery),true));
      actions.append(remove);
      card.append(image,info,actions);
      gallery.append(card);
    }
  }
  async function deletePhoto(photo,status,gallery){
    try{
      await removeLocal(photo.id);
      status.textContent='Photo supprimée.';
      await renderGallery(gallery,status);
    }catch(error){status.textContent='Suppression impossible : '+error.message;}
  }
  function buildSection(){
    const section=node('section','carte forge-progress-photos');
    section.append(node('p','surtitre','SUIVI VISUEL'),node('h2','','Photos de progression'));
    section.append(node('p','discret','Compare ton évolution dans le temps. Les photos restent privées : elles sont conservées uniquement sur cet appareil, sans aucun service en ligne. Pour les mettre à l’abri (Google Drive, ordinateur…), crée une sauvegarde complète : elle contient tes séances et tes photos.'));
    const status=node('p','forge-progress-photos-status','Les photos sont enregistrées sur cet appareil.');
    status.setAttribute('role','status');
    status.setAttribute('aria-live','polite');
    const form=node('form','forge-progress-photo-form');
    const dateLabel=node('label','forge-progress-photo-field','Date de la photo');
    const date=node('input','');
    date.type='date';date.value=today();date.required=true;
    dateLabel.append(date);
    const poseLabel=node('label','forge-progress-photo-field','Vue');
    const pose=node('select','');
    [['face','Face'],['profil','Profil'],['dos','Dos']].forEach(([value,label])=>{
      const option=node('option','',label);option.value=value;pose.append(option);
    });
    poseLabel.append(pose);
    const noteLabel=node('label','forge-progress-photo-field','Note (facultatif)');
    const note=node('input','');
    note.type='text';note.maxLength=240;note.placeholder='Ex. : début de prise de masse';
    noteLabel.append(note);
    const fileLabel=node('label','forge-progress-photo-file','Choisir ou prendre une photo');
    const file=node('input','');
    file.type='file';file.accept='image/*';file.setAttribute('capture','environment');file.required=true;
    fileLabel.append(file);
    const add=node('button','btn primaire geant','Enregistrer la photo');
    add.type='submit';
    form.append(dateLabel,poseLabel,noteLabel,fileLabel,add);
    const toolbar=node('div','forge-progress-photos-toolbar');
    const sauvegarde=node('button','btn','Créer une sauvegarde complète');
    sauvegarde.type='button';
    const profile=node('a','btn petit','Ouvrir Profil');
    profile.href='#/profil';
    toolbar.append(sauvegarde,profile);
    const gallery=node('div','forge-progress-photos-grid');
    sauvegarde.addEventListener('click',async()=>{
      if(!FM.sauvegardeComplete){status.textContent='Sauvegarde complète indisponible : recharge l’application.';return;}
      sauvegarde.disabled=true;
      try{status.textContent=await FM.sauvegardeComplete.creer(FM.app);}
      catch(error){status.textContent='Sauvegarde impossible : '+error.message;}
      finally{sauvegarde.disabled=false;}
    });
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      const selected=file.files&&file.files[0];
      if(!selected){status.textContent='Choisis une image avant de continuer.';return;}
      if(!selected.type.startsWith('image/')){status.textContent='Le fichier choisi n’est pas une image.';return;}
      if(selected.size>40*1024*1024){status.textContent='Cette image dépasse 40 Mo. Choisis une version moins volumineuse.';return;}
      add.disabled=true;
      status.textContent='Compression et enregistrement de la photo…';
      try{
        const blob=await compressImage(selected);
        const photo={
          id:root.crypto&&root.crypto.randomUUID?root.crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2),
          date:date.value||today(),
          pose:pose.value,
          note:note.value.trim(),
          blob,
          createdAt:Date.now()
        };
        await putPhoto(photo);
        file.value='';
        note.value='';
        status.textContent='Photo enregistrée sur cet appareil.';
        await renderGallery(gallery,status);
      }catch(error){status.textContent='Enregistrement impossible : '+error.message;}
      finally{add.disabled=false;}
    });
    section.append(form,status,toolbar,gallery);
    renderGallery(gallery,status).catch(error=>{status.textContent='Lecture des photos impossible : '+error.message;});
    return section;
  }

  root.addEventListener('hashchange',()=>{
    activeUrls.forEach(url=>root.URL.revokeObjectURL(url));
    activeUrls=[];
  });

  const original=FM.vues.suivi;
  FM.vues.suivi=function(app,onglet){
    const view=original(app,onglet);
    if(onglet==='progres')view.append(buildSection());
    return view;
  };
})(typeof window!=='undefined'?window:globalThis);
