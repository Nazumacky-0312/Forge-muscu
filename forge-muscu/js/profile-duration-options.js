/* Ajoute des durées de séance personnalisables jusqu'à 3 heures dans Profil. */
(function (root) {
  'use strict';
  const FM = root.FM;
  if (!FM || !FM.vues || typeof FM.vues.profil !== 'function') return;

  const original = FM.vues.profil;
  const cibles = [];
  for (let minutes = 75; minutes <= 180; minutes += 15) cibles.push(minutes);

  function lireMinutes(label) {
    const text = String(label || '').toLowerCase();
    const hm = text.match(/(\d+)\s*h(?:\s*(\d{1,2}))?/);
    if (hm) return Number(hm[1]) * 60 + Number(hm[2] || 0);
    const min = text.match(/(\d+)\s*min/);
    return min ? Number(min[1]) : null;
  }

  function etendre(view, app) {
    if (!view || typeof view.querySelector !== 'function') return;
    const group = view.querySelector('[role="group"][aria-label="Durée"]');
    if (!group) return;

    const buttons = [...group.querySelectorAll('button')];
    const existing = new Set(buttons.map(button => lireMinutes(button.textContent)).filter(Number.isFinite));
    const selectedInitial = buttons.find(button => button.getAttribute('aria-pressed') === 'true');
    const storedDuration = Number(app?.etat?.profil?.duree);
    const initial = Number.isFinite(storedDuration) && storedDuration > 0
      ? storedDuration
      : (selectedInitial ? lireMinutes(selectedInitial.textContent) : null);
    if (app && Number.isFinite(initial)) app.__forgeProfileDurationDraft = initial;

    for (const minutes of cibles) {
      if (existing.has(minutes)) continue;
      const button = root.document.createElement('button');
      button.type = 'button';
      button.className = buttons[0]?.className || 'btn puce';
      button.textContent = minutes % 60 === 0
        ? (minutes / 60) + ' h (' + minutes + ' min)'
        : Math.floor(minutes / 60) + ' h ' + String(minutes % 60).padStart(2, '0') + ' (' + minutes + ' min)';
      button.setAttribute('aria-pressed', String(initial === minutes));
      button.dataset.forgeDurationMinutes = String(minutes);
      button.addEventListener('click', () => {
        if (app) {
          app.__forgeProfileDurationDraft = minutes;
          app.__forgeProfileDurationPending = minutes;
          if (app.etat && app.etat.profil) {
            app.etat.profil.duree = minutes;
            app.sauver();
          }
        }
        group.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      });
      group.append(button);
    }

    /* Les boutons d'origine continuent d'utiliser leur logique de brouillon.
       On mémorise aussi leur valeur pour conserver le même comportement. */
    group.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || button.dataset.forgeDurationMinutes) return;
      const minutes = lireMinutes(button.textContent);
      if (app && Number.isFinite(minutes)) {
        app.__forgeProfileDurationDraft = minutes;
        app.__forgeProfileDurationPending = minutes;
      }
    }, true);

  }

  if (!FM.__forgeProfileDurationSaveListener) {
    FM.__forgeProfileDurationSaveListener = true;
    root.document.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || !/enregistrer le profil/i.test(button.textContent || '')) return;
      const app = FM.app;
      const chosen = Number(app?.__forgeProfileDurationPending);
      if (!Number.isFinite(chosen) || chosen < 30 || chosen > 180) return;
      root.setTimeout(() => {
        if (!app.etat || !app.etat.profil) return;
        app.etat.profil.duree = chosen;
        app.sauver();
        app.__forgeProfileDurationDraft = null;
        app.__forgeProfileDurationPending = null;
        app.rendre();
      }, 0);
    }, true);
  }

  FM.vues.profil = function (app, ...args) {
    const view = original.call(this, app, ...args);
    etendre(view, app);
    return view;
  };
})(window);
