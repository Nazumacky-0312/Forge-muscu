/* Statistiques Forge — tendances par exercice, calculées sur les séances locales. */
(function(root){
  'use strict';
  const FM=root.FM;
  if(!FM||!FM.vues)return;
  const make=(tag,cls,text)=>{
    const node=root.document.createElement(tag);
    if(cls)node.className=cls;
    if(text!==undefined)node.textContent=text;
    return node;
  };
  const timeOf=raw=>{
    if(raw===null||raw===undefined||raw==='')return 0;
    let value=typeof raw==='number'?raw:(/^\d{10,13}$/.test(String(raw).trim())?Number(raw):Date.parse(raw));
    if(!Number.isFinite(value)||value<=0)return 0;
    if(value<1e12)value*=1000;
    return value;
  };
  const estimate=set=>{
    const kg=Number(set.kg??set.charge),reps=Number(set.reps);
    if(!Number.isFinite(kg)||kg<=0||!Number.isFinite(reps)||reps<1||reps>12)return null;
    return kg*(1+reps/30);
  };
  const format=value=>value.toLocaleString('fr-FR',{maximumFractionDigits:1})+' kg';
  const dateLabel=value=>new Date(value).toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
  function collect(state){
    const byExercise=new Map();
    (Array.isArray(state&&state.seances)?state.seances:[]).forEach(session=>{
      const time=timeOf(session&&session.debut);
      if(!time||time>Date.now()+300000)return;
      const day=new Date(time).toLocaleDateString('sv-SE');
      (Array.isArray(session.exercices)?session.exercices:[]).forEach(item=>{
        const exercise=FM.EX&&FM.EX[item.exId];
        if(!exercise||exercise.mode==='temps')return;
        const values=(Array.isArray(item.series)?item.series:[])
          .filter(set=>set&&set.fait&&set.type!=='echauffement')
          .map(estimate).filter(value=>value!==null);
        if(!values.length)return;
        const best=Math.max(...values);
        if(!byExercise.has(item.exId))byExercise.set(item.exId,{id:item.exId,name:exercise.nom||item.exId,days:new Map(),latest:0});
        const entry=byExercise.get(item.exId);
        entry.days.set(day,Math.max(entry.days.get(day)||0,best));
        entry.latest=Math.max(entry.latest,time);
      });
    });
    return [...byExercise.values()].map(entry=>({
      ...entry,
      exposures:[...entry.days.entries()].map(([day,value])=>({day,value,time:Date.parse(day+'T12:00:00')})).sort((a,b)=>a.time-b.time)
    })).filter(entry=>entry.exposures.length>=2)
      .sort((a,b)=>b.exposures.length-a.exposures.length||b.latest-a.latest).slice(0,4);
  }
  function buildPanel(app){
    const section=make('section','forge-exercise-trends');
    section.setAttribute('aria-labelledby','forge-exercise-trends-title');
    section.append(make('h2','','Progression par exercice'));
    section.querySelector('h2').id='forge-exercise-trends-title';
    section.append(make('p','forge-exercise-trends-intro','Évolution de ton meilleur 1RM estimé sur les six dernières expositions de chaque exercice. Comparaison uniquement sur le même exercice ; séries d’échauffement exclues.'));
    const rows=collect(app&&app.etat);
    if(!rows.length){
      section.append(make('p','forge-exercise-trends-empty','Pas encore assez de séances comparables. Enregistre au moins deux séances avec une charge et 1 à 12 répétitions sur un même exercice.'));
      return section;
    }
    const list=make('div','forge-exercise-trends-list');
    rows.forEach(entry=>{
      const exposures=entry.exposures.slice(-6),first=exposures[0].value,last=exposures[exposures.length-1].value;
      const delta=first>0?(last-first)/first*100:0;
      const card=make('article','forge-exercise-trend-card');
      const head=make('div','forge-exercise-trend-head');
      head.append(make('strong','',entry.name),make('b','',format(last)));
      card.append(head);
      const trend=make('p','forge-exercise-trend-delta',(delta>0?'+':'')+delta.toLocaleString('fr-FR',{maximumFractionDigits:1})+' % depuis la première exposition affichée');
      trend.classList.add(delta>1?'is-up':delta< -1?'is-down':'is-steady');
      card.append(trend);
      const chart=make('div','forge-exercise-trend-bars');
      chart.setAttribute('role','img');
      chart.setAttribute('aria-label','Progression du 1RM estimé pour '+entry.name);
      const min=Math.min(...exposures.map(x=>x.value)),max=Math.max(...exposures.map(x=>x.value));
      exposures.forEach(point=>{
        const col=make('div','forge-exercise-trend-point');
        const bar=make('i','');
        const ratio=max===min?1:(point.value-min)/(max-min);
        bar.style.height=(24+ratio*48)+'px';
        bar.title=format(point.value)+' · '+dateLabel(point.time);
        col.append(bar,make('small','',dateLabel(point.time)));
        chart.append(col);
      });
      card.append(chart);
      const values=make('p','forge-exercise-trend-range','De '+format(first)+' à '+format(last)+' · '+exposures.length+' expositions');
      card.append(values);
      list.append(card);
    });
    section.append(list);
    section.append(make('p','forge-exercise-trends-note','Le 1RM est une estimation mathématique (formule d’Epley), pas un test de force maximal. Les résultats peuvent varier selon la fatigue, la technique et le matériel.'));
    return section;
  }
  const original=FM.vues.stats;
  if(typeof original==='function'){
    FM.vues.stats=function(app,...args){
      const page=original.call(this,app,...args);
      if(!page||typeof page.insertBefore!=='function'||page.querySelector('.forge-exercise-trends'))return page;
      const panel=buildPanel(app);
      const exportTitle=[...page.querySelectorAll('h2')].find(node=>node.textContent.trim()==='Exporter ton historique');
      const exportCard=exportTitle&&exportTitle.closest('.carte');
      if(exportCard&&exportCard.parentNode===page)page.insertBefore(panel,exportCard);
      else page.append(panel);
      return page;
    };
  }
})(window);
