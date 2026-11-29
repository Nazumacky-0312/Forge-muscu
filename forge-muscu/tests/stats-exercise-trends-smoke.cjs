const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(process.env.FORGE_SITE||'public'),port=4195;
(async()=>{
 const server=http.createServer((req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1:'+port).pathname);
  const file=path.resolve(root,'.'+pathname);
  if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  const target=fs.existsSync(file)&&fs.statSync(file).isDirectory()?path.join(file,'index.html'):file;
  fs.readFile(target,(err,data)=>{
   if(err){res.writeHead(404).end('Not found');return;}
   const ext=path.extname(target),mime=ext==='.html'?'text/html; charset=utf-8':ext==='.js'?'text/javascript; charset=utf-8':ext==='.css'?'text/css; charset=utf-8':'application/octet-stream';
   res.writeHead(200,{'Content-Type':mime});res.end(data);
  });
 });
 await new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  for(const viewport of [{name:'mobile',width:390,height:844},{name:'desktop',width:1365,height:900}]){
   const page=await browser.newPage({viewport:{width:viewport.width,height:viewport.height}});
   page.setDefaultTimeout(20000);
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.goto('http://127.0.0.1:'+port+'/#/stats',{waitUntil:'domcontentloaded'});
   await page.getByRole('heading',{name:'Progression par exercice'}).waitFor();
   const empty=await page.locator('.forge-exercise-trends-empty').textContent();
   if(!empty.includes('deux séances'))throw new Error('L’état vide des tendances est incorrect.');
   await page.evaluate(()=>{
    const app=window.FM.app;
    const exercise=Object.values(window.FM.EX).find(ex=>ex&&ex.id&&ex.nom);
    if(!exercise)throw new Error('Aucun exercice disponible pour le test.');
    const now=Date.now();
    app.etat.seances.push(
     {id:'trend-old',debut:now-8*86400000,nom:'Test progression',exercices:[{exId:exercise.id,series:[
      {fait:true,type:'travail',kg:60,reps:8},
      {fait:true,type:'echauffement',kg:120,reps:1}
     ]}]},
     {id:'trend-new',debut:now-2*86400000,nom:'Test progression',exercices:[{exId:exercise.id,series:[
      {fait:true,type:'travail',kg:65,reps:8},
      {fait:true,type:'echauffement',kg:150,reps:1}
     ]}]}
    );
    app.sauver();app.rendre();
   });
   const card=page.locator('.forge-exercise-trend-card').first();
   await card.waitFor();
   const text=await card.textContent();
   if(!text.includes('+8,3 %')||!text.includes('2 expositions')||!text.includes('82,3 kg'))throw new Error('Le calcul de progression est incorrect : '+text);
   const bars=await card.locator('.forge-exercise-trend-point').count();
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1);
   if(bars!==2||overflow||errors.length)throw new Error('Graphique, responsive ou JS invalide : '+JSON.stringify({bars,overflow,errors}));
   console.log('Tendances statistiques '+viewport.name+' : OK');
   await page.close();
  }
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
