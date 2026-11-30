/* Récupération musculaire — utilise les groupes musculaires déclarés dans la bibliothèque. */
(function(root){
  'use strict';
  const FM=root.FM;
  if(!FM||!FM.vues)return;
  const DAY=86400000;
  const SECONDARY_WEIGHT=.5;
  const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
  const el=(tag,cls,text)=>{
    const node=root.document.createElement(tag);
    if(cls)node.className=cls;
    if(text!==undefined)node.textContent=text;
    return node;
  };
  function sessionTime(session){
    const raw=session.debut||session.date||0;
    const numeric=typeof raw==='number'||(typeof raw==='string'&&raw.trim()!==''&&Number.isFinite(Number(raw)))?Number(raw):NaN;
    if(Number.isFinite(numeric)&&numeric>0)return numeric<1e11?numeric*1000:numeric;
    const parsed=Date.parse(raw);
    return Number.isFinite(parsed)?parsed:0;
  }
  function collect(state){
    const now=Date.now();
    const groups=Object.entries(FM.MUSCLES||{}).map(([id,label])=>({
      id,label,last:0,sets7d:0,primary7d:0,secondary7d:0,sets72:0,highEffort:false,sessions7d:new Set()
    }));
    const byId=new Map(groups.map(group=>[group.id,group]));
    const exercises=FM.EXERCICES||Object.values(FM.EX||{});
    const exerciseById=new Map(exercises.map(ex=>[ex.id,ex]));
    (state.seances||[]).forEach((session,index)=>{
      const time=sessionTime(session);
      if(!time||time>now+5*60*1000)return;
      const age=now-time;
      (session.exercices||[]).forEach(item=>{
        const exercise=exerciseById.get(item.exId);
        if(!exercise)return;
        const sets=(item.series||[]).filter(set=>set.fait&&set.type!=='echauffement');
        if(!sets.length)return;
        const primary=new Set(exercise.muscles||[]);
        const secondary=new Set(exercise.secondaires||[]);
        secondary.forEach(id=>{if(primary.has(id))secondary.delete(id);});
        const touched=new Set([...primary,...secondary]);
        touched.forEach(id=>{
          const stat=byId.get(id);
          if(!stat)return;
          const isPrimary=primary.has(id);
          const equivalent=sets.length*(isPrimary?1:SECONDARY_WEIGHT);
          stat.last=Math.max(stat.last,time);
          if(age<=7*DAY){
            stat.sets7d+=equivalent;
            if(isPrimary)stat.primary7d+=sets.length;
            else stat.secondary7d+=sets.length;
            stat.sessions7d.add(index);
          }
          if(age<=3*DAY){
            stat.sets72+=equivalent;
            if(sets.some(set=>{
              const hasRpe=set.rpe!==null&&set.rpe!==undefined&&set.rpe!=='';
              const hasRir=set.rir!==null&&set.rir!==undefined&&set.rir!=='';
              const rpe=hasRpe?Number(set.rpe):NaN,rir=hasRir?Number(set.rir):NaN;
              return (Number.isFinite(rpe)&&rpe>=9)||(Number.isFinite(rir)&&rir<=1);
            }))stat.highEffort=true;
          }
        });
      });
    });
    return groups.map(stat=>{
      stat.sessions7d=stat.sessions7d.size;
      if(!stat.last)return Object.assign(stat,{hours:null,target:48,readiness:0,remaining:null,state:'empty',statusLabel:'Pas encore de données'});
      const hours=Math.max(0,(now-stat.last)/3600000);
      const target=clamp(48+(stat.sets72>=8?24:stat.sets72>=4?12:0)+(stat.highEffort?12:0),48,84);
      const readiness=clamp(hours/target*100,0,100);
      const remaining=Math.max(0,Math.ceil(target-hours));
      const stateName=hours<24?'fresh':hours<target?'recovering':'ready';
      const statusLabel=stateName==='fresh'?'Séance récente':stateName==='recovering'?'Récupération estimée':'Délai indicatif atteint';
      const lastLabel=hours<1?'Il y a moins d’une heure':hours<24?'Il y a '+Math.floor(hours)+' h':'Il y a '+Math.floor(hours/24)+' j';
      return Object.assign(stat,{hours,target,readiness,remaining,state:stateName,statusLabel,lastLabel});
    });
  }
  function muscleCard(stat){
    const card=el('article','forge-recovery-muscle forge-recovery-'+stat.state);
    const head=el('div','forge-recovery-card-head');
    head.append(el('strong','',stat.label),el('span','forge-recovery-state',stat.statusLabel));
    const bar=el('div','forge-recovery-track');
    const fill=el('i','');
    fill.style.width=stat.readiness+'%';
    bar.append(fill);
    const details=el('div','forge-recovery-details');
    const volume=stat.sets7d.toLocaleString('fr-FR',{maximumFractionDigits:1});
    details.append(
      el('span','',stat.lastLabel||'Aucune séance enregistrée'),
      el('span','',volume+' série(s) équivalente(s) / 7 j')
    );
    const breakdown=el('small','forge-recovery-breakdown',
      stat.primary7d+' directe(s) · '+stat.secondary7d+' indirecte(s) · '+stat.sessions7d+' séance(s)');
    const estimate=stat.remaining===null
      ? 'Enregistre des séances pour obtenir une estimation.'
      : stat.remaining>0
        ? 'Encore environ '+stat.remaining+' h selon le modèle indicatif.'
        : 'Le délai indicatif est atteint ; tiens aussi compte de tes sensations.';
    card.append(head,bar,details,breakdown,el('p','forge-recovery-estimate',estimate));
    if(stat.sets72>=8||stat.highEffort)card.append(el('small','forge-recovery-warning','Sollicitation récente importante : adapte la séance à ta fatigue et à ta technique.'));
    return card;
  }
  FM.vues.recuperation=function(app){
    const stats=collect(app.etat||{});
    const page=el('div','forge-page forge-recovery-page');
    const header=el('header','forge-recovery-header');
    header.append(el('p','surtitre','RÉCUPÉRATION'),el('h1','','Récupération musculaire'));
    header.append(el('p','discret','Les sollicitations sont calculées à partir des muscles principaux et secondaires déclarés pour chaque exercice, et des séries réellement validées.'));
    const grid=el('div','forge-recovery-grid');
    stats.forEach(stat=>grid.append(muscleCard(stat)));
    const forgotten=stats.filter(stat=>stat.sets7d===0);
    const neglected=el('aside','forge-recovery-neglected');
    if(stats.some(stat=>stat.last)&&forgotten.length){
      neglected.append(el('strong','','Groupes non sollicités cette semaine'),el('p','',forgotten.map(stat=>stat.label).join(' · ')));
    }
    const note=el('aside','forge-recovery-note');
    note.append(el('strong','','Comment lire ces estimations'),el('p','','Une série compte 1 pour un muscle principal et 0,5 pour un muscle secondaire. Ce coefficient est un repère de suivi, pas une mesure scientifique de l’activation musculaire. Le délai de récupération reste une estimation : il ne mesure ni ton sommeil, ni ton stress, ni les douleurs ou la fatigue générale. Ne retravaille pas intensément un muscle douloureux ou insuffisamment récupéré.'));
    const links=el('div','forge-recovery-links');
    const programme=el('a','btn primaire','Voir mon programme');programme.href='#/programme';
    const statsLink=el('a','btn','Voir mes statistiques');statsLink.href='#/suivi/progres';
    links.append(programme,statsLink);
    page.append(header,grid);
    if(stats.some(stat=>stat.last)&&forgotten.length)page.append(neglected);
    page.append(note,links);
    return page;
  };
})(window);
