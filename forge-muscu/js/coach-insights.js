/* Coach Forge — analyses locales fondées sur les séances réellement enregistrées. */
(function(root){
  'use strict';
  const FM=root.FM;
  if(!FM||!FM.vues||typeof FM.vues.coach!=='function')return;

  const number=value=>{
    const n=Number(value);
    return Number.isFinite(n)?n:null;
  };
  const timeOf=session=>{
    const raw=session&& (session.debut||session.date||session.fin);
    const parsed=typeof raw==='string'
      ? (/^\\d{10,13}$/.test(raw.trim())?Number(raw):Date.parse(raw))
      : Number(raw);
    return Number.isFinite(parsed)?parsed:0;
  };
  const workingSets=item=>(item&&Array.isArray(item.series)?item.series:[]).filter(set=>
    set&&set.fait&&number(set.reps)>0&&set.type!=='echauffement'
  );
  const estimatedMax=set=>{
    const kg=number(set.kg),reps=number(set.reps);
    if(kg===null||kg<=0||reps===null||reps<1||reps>30)return null;
    return kg*(1+Math.min(reps,30)/30);
  };
  const formatWeight=value=>Number(value).toLocaleString('fr-FR',{maximumFractionDigits:1})+' kg';
  const formatDate=value=>new Date(value).toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
  const el=(tag,cls,content)=>{
    const node=root.document.createElement(tag);
    if(cls)node.className=cls;
    if(content!==undefined)node.textContent=content;
    return node;
  };

  function collect(state){
    const history=new Map();
    (Array.isArray(state&&state.seances)?state.seances:[]).forEach(session=>{
      const time=timeOf(session);
      if(!time||time>Date.now()+300000)return;
      (Array.isArray(session.exercices)?session.exercices:[]).forEach(item=>{
        const exercise=FM.EX&&FM.EX[item.exId];
        if(!exercise)return;
        const sets=workingSets(item);
        if(!sets.length)return;
        const valid=sets.map(set=>({set,oneRm:estimatedMax(set)})).filter(row=>row.oneRm!==null);
        const best=valid.reduce((top,row)=>!top||row.oneRm>top.oneRm?row:top,null);
        if(!history.has(item.exId))history.set(item.exId,new Map());
        const exposures=history.get(item.exId);
        let row=exposures.get(time);
        if(!row){
          row={time,name:exercise.nom||item.exId,id:item.exId,sets:0,best:null,oneRm:null,topRpe:-Infinity,lowRir:Infinity};
          exposures.set(time,row);
        }
        row.sets+=sets.length;
        if(best&&(!row.best||best.oneRm>row.oneRm)){row.best=best.set;row.oneRm=best.oneRm;}
        sets.forEach(set=>{
          const rpe=number(set.rpe),rir=number(set.rir);
          if(rpe!==null)row.topRpe=Math.max(row.topRpe,rpe);
          if(rir!==null)row.lowRir=Math.min(row.lowRir,rir);
        });
      });
    });
    return [...history.values()]
      .map(exposures=>[...exposures.values()].sort((a,b)=>a.time-b.time))
      .sort((a,b)=>b[b.length-1].time-a[a.length-1].time);
  }

