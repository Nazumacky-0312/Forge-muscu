/* Coach Forge — analyses locales fondées sur les séances réellement enregistrées. */
(function(root){
  'use strict';
  const FM=root.FM;
  if(!FM||!FM.vues||typeof FM.vues.coach!=='function')return;

  const number=value=>{
    if(value===null||value===undefined||value==='')return null;
    const n=Number(value);
    return Number.isFinite(n)?n:null;
  };
  const timeOf=session=>{
    const raw=session&&(session.debut||session.date||session.fin||session.createdAt);
    if(!raw)return 0;
    let parsed=typeof raw==='string'?(/^\d{10,13}$/.test(raw.trim())?Number(raw):Date.parse(raw)):Number(raw);
    if(parsed>0&&parsed<1e12)parsed*=1000;
    return Number.isFinite(parsed)?parsed:0;
  };
  const workingSets=item=>(item&&Array.isArray(item.series)?item.series:[]).filter(set=>
    set&&set.fait&&number(set.reps)>0&&set.type!=='echauffement'
  );
  const estimatedMax=set=>{
    const kg=number(set.kg??set.charge),reps=number(set.reps);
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
        const valid=exercise.mode==='temps'?[]:sets.map(set=>({set,oneRm:estimatedMax(set)})).filter(row=>row.oneRm!==null);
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

  function advice(rows){
    const latest=rows[rows.length-1];
    const previous=rows.length>1?rows[rows.length-2]:null;
    const effortHigh=latest.topRpe>=9||(latest.lowRir!==Infinity&&latest.lowRir<=1);
    if(!latest.best)return 'Charge non comparable : conserve ton suivi habituel et cherche d’abord des répétitions propres.';
    if(effortHigh)return 'Effort récent élevé (RPE/RIR) : conserve cette charge à la prochaine exposition et privilégie une exécution maîtrisée.';
    if(!previous||latest.oneRm===null||previous.oneRm===null)return 'Pas encore assez d’historique comparable. Reprends cette charge et essaie de gagner 1 répétition propre.';
    const change=(latest.oneRm-previous.oneRm)/previous.oneRm*100;
    if(change>1.5)return 'Progression détectée par rapport à ta séance précédente. Consolide ce niveau avant de chercher une nouvelle hausse.';
    if(change< -3)return 'Performance en baisse sur cette exposition. Ne force pas une hausse : vérifie sommeil, récupération et conditions de séance.';
    return 'Performance globalement stable. Essaie de gagner 1 répétition propre avant d’augmenter la charge.';
  }


  function collectWeeklyMuscleLoad(state){
    const now=Date.now(),week=7*86400000;
    const groups=new Map(Object.entries(FM.MUSCLES||{}).map(([id,label])=>[id,{id,label,current:0,currentDirect:0,currentIndirect:0,previous:0,previousDirect:0,previousIndirect:0}]));
    const exercises=FM.EX||Object.fromEntries((FM.EXERCICES||[]).map(ex=>[ex.id,ex]));
    (Array.isArray(state&&state.seances)?state.seances:[]).forEach(session=>{
      const raw=session&&(session.debut||session.date||session.fin||session.createdAt);
      if(raw===null||raw===undefined||raw==='')return;
      let time=Number(raw);
      if(!Number.isFinite(time)||time<=0)time=Date.parse(raw);
      if(!Number.isFinite(time)||time<=0)return;
      if(time<1e12)time*=1000;
      if(time>now+300000||time<now-2*week)return;
      const age=now-time,period=age<week?'current':'previous';
      (Array.isArray(session.exercices)?session.exercices:[]).forEach(item=>{
        const exercise=exercises[item.exId];
        if(!exercise)return;
        const sets=(Array.isArray(item.series)?item.series:[]).filter(set=>set&&set.fait&&set.type!=='echauffement');
        if(!sets.length)return;
        const primary=new Set(Array.isArray(exercise.muscles)?exercise.muscles:[]);
        const secondary=new Set(Array.isArray(exercise.secondaires)?exercise.secondaires:[]);
        secondary.forEach(id=>{if(primary.has(id))secondary.delete(id);});
        primary.forEach(id=>{
          const stat=groups.get(id);if(!stat)return;
          stat[period]+=sets.length;stat[period+'Direct']+=sets.length;
        });
        secondary.forEach(id=>{
          const stat=groups.get(id);if(!stat)return;
          stat[period]+=sets.length*.5;stat[period+'Indirect']+=sets.length;
        });
      });
    });
    return [...groups.values()].filter(x=>x.current||x.previous)
      .sort((a,b)=>b.current-a.current||b.previous-a.previous);
  }
  function appendWeeklyMuscleLoad(panel,app){
    const section=el('section','forge-coach-weekly-load');
    section.setAttribute('aria-labelledby','forge-coach-weekly-load-title');
    const head=el('div','forge-coach-weekly-head');
    head.append(el('div','forge-coach-insights-kicker','RÉPARTITION DE L’ENTRAÎNEMENT'));
    const title=el('h3','','Volume musculaire sur 7 jours');
    title.id='forge-coach-weekly-load-title';
    head.append(title);
    section.append(head);
    section.append(el('p','forge-coach-weekly-intro','Compare tes séries validées cette semaine aux 7 jours précédents. Une série principale compte 1 ; une sollicitation secondaire compte 0,5.'));
    const rows=collectWeeklyMuscleLoad(app&&app.etat);
    if(!rows.length){
      section.append(el('p','forge-coach-weekly-empty','Aucune série de travail enregistrée sur les 14 derniers jours. Les échauffements ne sont pas comptés.'));
      panel.append(section);return;
    }
    const shown=rows.slice(0,6),max=Math.max(1,...shown.map(row=>row.current));
    const list=el('div','forge-coach-weekly-list');
    shown.forEach(row=>{
      const item=el('article','forge-coach-weekly-row');
      const top=el('div','forge-coach-weekly-row-head');
      top.append(el('strong','',row.label),el('b','',row.current.toLocaleString('fr-FR',{maximumFractionDigits:1})+' série(s) eq.'));
      const track=el('div','forge-coach-weekly-track');
      const fill=el('i','');fill.style.width=(row.current/max*100)+'%';track.append(fill);
      const change=row.previous>0
        ? (row.current-row.previous>0?'+':'')+((row.current-row.previous)/row.previous*100).toLocaleString('fr-FR',{maximumFractionDigits:0})+' % vs période précédente'
        : row.current>0?'Nouvelle sollicitation cette semaine':'Aucune sollicitation cette semaine';
      const detail=el('small','forge-coach-weekly-detail',
        row.currentDirect+' directe(s) · '+row.currentIndirect+' indirecte(s) · '+change);
      item.append(top,track,detail);list.append(item);
    });
    section.append(list);
    section.append(el('p','forge-coach-weekly-note','Le volume équivalent est un indicateur de répartition, pas une mesure directe de croissance musculaire ni de récupération. Les séries indirectes sont pondérées à 0,5 pour faciliter le suivi.'));
    panel.append(section);
  }

  function makePanel(app){
    const panel=el('section','forge-coach-insights');
    panel.setAttribute('aria-labelledby','forge-coach-insights-title');
    const heading=el('div','forge-coach-insights-heading');
    heading.append(el('div','forge-coach-insights-kicker','BILAN PERSONNALISÉ'),el('h2','', 'Tes dernières performances'));
    panel.append(heading);
    appendWeeklyMuscleLoad(panel,app);
    const sessions=collect(app&&app.etat);
    const count=(app&&app.etat&&Array.isArray(app.etat.seances)?app.etat.seances:[]).length;
    if(!sessions.length){
      panel.append(el('p','forge-coach-insights-empty',count?'Aucune série de travail comparable trouvée. Enregistre tes charges et répétitions pour obtenir des conseils basés sur ton historique.':'Enregistre ta première séance pour que Coach Forge puisse analyser tes performances réelles.'));
      return panel;
    }
    panel.append(el('p','forge-coach-insights-subtitle','Conseils calculés à partir de tes séries validées, sans inventer de statistiques.'));
    const list=el('div','forge-coach-insights-list');
    sessions.slice(0,4).forEach(rows=>{
      const latest=rows[rows.length-1];
      const card=el('article','forge-coach-insight-card');
      const top=el('div','forge-coach-insight-top');
      top.append(el('strong','',latest.name),el('span','',formatDate(latest.time)));
      card.append(top);
      const metrics=el('div','forge-coach-insight-metrics');
      metrics.append(el('span','',latest.best?formatWeight(number(latest.best.kg??latest.best.charge))+' × '+latest.best.reps+' reps':'Charge non renseignée'));
      metrics.append(el('span','',latest.sets+' série'+(latest.sets>1?'s':'')+' validée'+(latest.sets>1?'s':'')));
      if(latest.oneRm!==null)metrics.append(el('span','', '1RM estimé : '+formatWeight(latest.oneRm)));
      card.append(metrics,el('p','forge-coach-insight-advice',advice(rows)));
      if(rows.length>1&&latest.oneRm!==null&&rows[rows.length-2].oneRm!==null){
        const prev=rows[rows.length-2].oneRm;
        const delta=(latest.oneRm-prev)/prev*100;
        const label=delta>1.5?'En hausse':delta< -3?'En baisse':'Stable';
        card.append(el('span','forge-coach-insight-trend',label+' · '+(delta>0?'+':'')+delta.toLocaleString('fr-FR',{maximumFractionDigits:1})+' % estimé'));
      }else card.append(el('span','forge-coach-insight-trend','Première référence enregistrée'));
      list.append(card);
    });
    panel.append(list);
    panel.append(el('p','forge-coach-insights-note','Le 1RM affiché est une estimation mathématique à partir d’une série chargée, pas une mesure réelle. Les comparaisons sont pertinentes surtout pour le même exercice et le même matériel.'));
    return panel;
  }

  const original=FM.vues.coach;
  FM.vues.coach=function(app,...args){
    const view=original.call(this,app,...args);
    if(!view||typeof view.querySelector!=='function')return view;
    const hero=view.querySelector('.coach-hero');
    if(hero&&!view.querySelector('.forge-coach-insights'))hero.after(makePanel(app));
    return view;
  };
})(window);
