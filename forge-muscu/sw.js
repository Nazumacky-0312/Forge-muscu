/* Hors ligne. Change VERSION après toute modification d'un fichier. */
const VERSION = 'forge-muscu-v54';
const FICHIERS = [
  "./","index.html","manifest.webmanifest","css/styles.css","css/liftoff.css","css/coach.css","css/navigation.css","css/premium.css","css/start-ranks.css","css/body-forge-avatar-3d.css","css/progress-photos.css","css/progression-hub.css","css/recovery.css","css/bar-calculator.css","css/nutrition-favorites.css","css/workout-structures.css","css/exercise-library.css","css/exercise-2d.css","css/home-dashboard.css",
  "js/profile-duration-options.js","js/home-dashboard.js","js/start-ranks.js","js/data-safety.js",
  "js/data.js","js/program.js","js/progression.js","js/store.js","js/timer.js","js/ui.js","js/charts.js",
  "js/view-home.js","js/view-program.js","js/view-exercises.js","js/view-session.js","js/view-track.js",
  "js/view-cardio.js","js/view-profile.js","js/view-liftoff.js","js/view-advanced.js",
  "js/view-pro.js","js/stats-insights.js","js/coach.js","js/coach-insights.js","js/exercise-library.js","js/view-seance.js","js/body-forge-ranks.js","js/body-forge-avatar-3d.js","js/progress-photos.js","js/progression-hub.js","js/recovery.js","js/bar-calculator.js","js/nutrition-favorites.js","js/session-enhancements.js","js/workout-structures.js","js/cloud-sync.js","js/coach-3d.js","js/app.js","js/exercise-2d.js",
  "images/exercises/bench-press/start.webp",
  "images/exercises/bench-press/end.webp",
  "images/exercises/dumbbell-chest-press/start.webp",
  "images/exercises/dumbbell-chest-press/end.webp",
  "images/exercises/dumbbell-shoulder-press/start.webp",
  "images/exercises/dumbbell-shoulder-press/end.webp",
  "images/exercises/lateral-raises/start.webp",
  "images/exercises/lateral-raises/end.webp",
  "images/exercises/bulgarian-split-squat/start.webp",
  "images/exercises/bulgarian-split-squat/end.webp",
  "images/exercises/hanging-knee-raise/start.webp",
  "images/exercises/hanging-knee-raise/end.webp",
  "images/exercises/incline-bench-press/start.webp",
  "images/exercises/incline-bench-press/end.webp",
  "images/exercises/incline-dumbbell-press/start.webp",
  "images/exercises/incline-dumbbell-press/end.webp",
  "images/exercises/bodyweight-squat/start.webp",
  "images/exercises/bodyweight-squat/end.webp",
  "images/exercises/goblet-squat/start.webp",
  "images/exercises/goblet-squat/end.webp",
  "images/exercises/leg-press/start.webp",
  "images/exercises/leg-press/end.webp",
  "images/exercises/romanian-deadlift/start.webp",
  "images/exercises/romanian-deadlift/end.webp",
  "images/exercises/farmers-walk/start.webp",
  "images/exercises/farmers-walk/end.webp",
  "images/exercises/suitcase-carry/start.webp",
  "images/exercises/suitcase-carry/end.webp",
  "images/exercises/bent-over-row/start.webp",
  "images/exercises/bent-over-row/end.webp",
  "images/exercises/dumbbell-row/start.webp",
  "images/exercises/dumbbell-row/end.webp",
  "images/exercises/lat-pulldown/start.webp",
  "images/exercises/lat-pulldown/end.webp",
  "images/exercises/pull-up/start.webp",
  "images/exercises/pull-up/end.webp",
  "images/exercises/barbell-curl/start.webp",
  "images/exercises/barbell-curl/end.webp",
  "images/exercises/alternating-dumbbell-curl/start.webp",
  "images/exercises/alternating-dumbbell-curl/end.webp",
  "images/exercises/hammer-curls/start.webp",
  "images/exercises/hammer-curls/end.webp",
  "images/exercises/tricep-pushdowns/start.webp",
  "images/exercises/tricep-pushdowns/end.webp",
  "images/exercises/shoulder-press-machine/start.webp",
  "images/exercises/shoulder-press-machine/end.webp",
  "images/exercises/reverse-pec-deck/start.webp",
  "images/exercises/reverse-pec-deck/end.webp",
  "images/exercises/hip-thrusts/start.webp",
  "images/exercises/hip-thrusts/end.webp",
  "images/exercises/single-leg-glute-bridge/start.webp",
  "images/exercises/single-leg-glute-bridge/end.webp",
  "images/exercises/leg-curl/start.webp",
  "images/exercises/leg-curl/end.webp",
  "images/exercises/leg-extension/start.webp",
  "images/exercises/leg-extension/end.webp",
  "images/exercises/seated-calf-raise/start.webp",
  "images/exercises/seated-calf-raise/end.webp",
  "images/exercises/crunches/start.webp",
  "images/exercises/crunches/end.webp",
  "images/exercises/cable-crunch/start.webp",
  "images/exercises/cable-crunch/end.webp",
  "images/exercises/dips/start.webp",
  "images/exercises/dips/end.webp",
  "images/exercises/push-up/start.webp",
  "images/exercises/push-up/end.webp",
  "images/exercises/deadlift/start.webp",
  "images/exercises/deadlift/end.webp",
  "images/exercises/ab-wheel-rollout/start.webp",
  "images/exercises/ab-wheel-rollout/end.webp",
  "images/exercises/wrist-curl/start.webp",
  "images/exercises/wrist-curl/end.webp",
  "images/exercises/dumbbell-reverse-wrist-curl/start.webp",
  "images/exercises/dumbbell-reverse-wrist-curl/end.webp",
  "images/exercises/leg-raises/start.webp",
  "images/exercises/leg-raises/end.webp",
  "images/exercises/dumbbell-shrug/start.webp",
  "images/exercises/dumbbell-shrug/end.webp",
  "images/exercises/shrugs/start.webp",
  "images/exercises/shrugs/end.webp",
  "images/exercises/cable-shrug/start.webp",
  "images/exercises/cable-shrug/end.webp",
  "images/exercises/prone-y-raise/start.webp",
  "images/exercises/prone-y-raise/end.webp",
  "images/exercises/towel-wring/start.webp",
  "images/exercises/towel-wring/end.webp",
  "images/exercises/rope-hammer-curl/start.webp",
  "images/exercises/rope-hammer-curl/end.webp",
  "images/exercises/band-bicep-curl/start.webp",
  "images/exercises/band-bicep-curl/end.webp",
  "images/exercises/reverse-curl/start.webp",
  "images/exercises/reverse-curl/end.webp",
  "images/exercises/cable-woodchopper/start.webp",
  "images/exercises/cable-woodchopper/end.webp",
  "images/exercises/chest-press-machine/start.webp",
  "images/exercises/chest-press-machine/end.webp",
  "images/exercises/incline-push-up/start.webp",
  "images/exercises/incline-push-up/end.webp",
  "images/exercises/decline-push-up/start.webp",
  "images/exercises/decline-push-up/end.webp",
  "images/exercises/cable-fly-high-to-low/start.webp",
  "images/exercises/cable-fly-high-to-low/end.webp",
  "images/exercises/pec-deck/start.webp",
  "images/exercises/pec-deck/end.webp",
  "images/exercises/cable-lateral-raise/start.webp",
  "images/exercises/cable-lateral-raise/end.webp",
  "images/exercises/band-lateral-raise/start.webp",
  "images/exercises/band-lateral-raise/end.webp",
  "images/exercises/face-pulls/start.webp",
  "images/exercises/face-pulls/end.webp",
  "images/exercises/band-lat-pulldown/start.webp",
  "images/exercises/band-lat-pulldown/end.webp",
  "images/exercises/seated-cable-row/start.webp",
  "images/exercises/seated-cable-row/end.webp",
  "images/exercises/diamond-push-up/start.webp",
  "images/exercises/diamond-push-up/end.webp",
  "images/exercises/towel-row/start.webp",
  "images/exercises/towel-row/end.webp",
  "images/exercises/nordic-hamstring-curl/start.webp",
  "images/exercises/nordic-hamstring-curl/end.webp",
  "images/exercises/dumbbell-floor-press/start.webp",
  "images/exercises/dumbbell-floor-press/end.webp",
  "images/exercises/dead-bug/start.webp",
  "images/exercises/dead-bug/end.webp",
  "images/exercises/pallof-press/start.webp",
  "images/exercises/pallof-press/end.webp",
  "images/exercises/reverse-lunge/start.webp",
  "images/exercises/reverse-lunge/end.webp",
  "images/exercises/overhead-triceps-extension/start.webp",
  "images/exercises/overhead-triceps-extension/end.webp",
  "images/exercises/squat/start.webp",
  "images/exercises/squat/end.webp",
  "images/exercises/dumbbell-romanian-deadlift/start.webp",
  "images/exercises/dumbbell-romanian-deadlift/end.webp",
  "images/exercises/cable-curl/start.webp",
  "images/exercises/cable-curl/end.webp",
  "images/exercises/overhead-press/start.webp",
  "images/exercises/overhead-press/end.webp",
  "images/exercises/dumbbell-fly/start.webp",
  "images/exercises/dumbbell-fly/end.webp",
  "images/exercises/glute-bridge/start.webp",
  "images/exercises/glute-bridge/end.webp",
  "images/exercises/calf-raises/start.webp",
  "images/exercises/calf-raises/end.webp",
  "images/exercises/plank/hold.webp",
  "icons/icon-192.png","icons/icon-512.png","icons/maskable-512.png"
];

self.addEventListener('install', e => {
  /* Le code est indispensable ; une illustration manquante ne doit jamais bloquer tout le hors ligne. */
  e.waitUntil(caches.open(VERSION).then(async c => {
    const requete = f => new Request(f, { cache: 'reload' });
    await c.addAll(FICHIERS.filter(f => !f.startsWith('images/')).map(requete));
    await Promise.allSettled(FICHIERS.filter(f => f.startsWith('images/')).map(f => c.add(requete(f))));
  }));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(n => n.startsWith('forge-muscu-') && n !== VERSION).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'activer') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(VERSION).then(async c => {
    const cache = await c.match(e.request, { ignoreSearch: true });
    if (cache) return cache;
    try { const response = await fetch(e.request); if (response && response.ok) c.put(e.request, response.clone()).catch(() => {}); return response; } catch (err) {
      if (e.request.mode === 'navigate') return c.match('index.html');
      throw err;
    }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => {
    const c = l.find(x => x.url.startsWith(self.registration.scope));
    return c ? c.focus() : self.clients.openWindow('./index.html#/seance');
  }));
});
