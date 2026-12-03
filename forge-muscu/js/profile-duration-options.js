/* Étend les choix de durée d'entraînement dans Profil jusqu'à 3 heures. */
(function (root) {
  'use strict';
  const FM = root.FM;
  if (!FM || !FM.vues || typeof FM.vues.profil !== 'function') return;

  const original = FM.vues.profil;
  const minutesCibles = [];
  for (let minutes = 30; minutes <= 180; minutes += 15) minutesCibles.push(minutes);

  function minutesOption(option) {
    const value = String(option.value || '').trim().toLowerCase();
    const label = String(option.textContent || '').trim().toLowerCase();
    const numeric = Number(value.replace(',', '.'));
    if (Number.isFinite(numeric) && value !== '') {
      if (numeric > 0 && numeric <= 3 && /h|heure/.test(label)) return Math.round(numeric * 60);
      return Math.round(numeric);
    }
    const hourMinute = label.match(/(\d+(?:[,.]\d+)?)\s*h(?:\s*(\d{1,2}))?/);
    if (hourMinute) return Math.round(Number(hourMinute[1].replace(',', '.')) * 60) + Number(hourMinute[2] || 0);
    const minuteMatch = label.match(/(\d+)\s*(?:min|minutes?)/);
    return minuteMatch ? Number(minuteMatch[1]) : null;
  }

  function etendre(rootView) {
    if (!rootView || typeof rootView.querySelectorAll !== 'function') return;
    const selects = [...rootView.querySelectorAll('select')];
    for (const select of selects) {
      const label = [...(select.labels || [])].map(node => node.textContent || '').join(' ');
      const ancestors = [];
      let node = select;
      for (let depth = 0; node && depth < 4; depth++, node = node.parentElement) {
        ancestors.push(node.textContent || '');
      }
      const identity = [select.id, select.name, select.getAttribute('aria-label'), label, ...ancestors].join(' ').toLowerCase();
      const options = [...select.options];
      const optionLabels = options.map(option => option.textContent || '').join(' ').toLowerCase();
      const hasDurationContext =
        /dur[eé]e.{0,60}(?:s[eé]ance|entra[iî]nement)|(?:s[eé]ance|entra[iî]nement).{0,60}dur[eé]e|temps.{0,40}s[eé]ance|s[eé]ance.{0,40}temps|session.{0,40}duration/.test(identity) ||
        /(?:duree|duration|session.?time)/.test([select.id, select.name].join(' ').toLowerCase());
      const hasMinuteOptions = /\\b(?:min|minutes?)\\b|\\b\\d+\\s*h(?:\\s*\\d+)?\\b/.test(optionLabels);
      if (!hasDurationContext && !(hasMinuteOptions && /s[eé]ance|entra[iî]nement|session/.test(identity))) continue;

      const parsed = options.map(option => ({ option, minutes: minutesOption(option) }))
        .filter(item => item.minutes !== null && item.minutes > 0);
      if (!parsed.length) continue;
      const hourScale = parsed.some(item => {
        const value = Number(item.option.value);
        return Number.isFinite(value) && value > 0 && value <= 3 && /h|heure/.test((item.option.textContent || '').toLowerCase());
      });
      const present = new Set(parsed.map(item => item.minutes));
      for (const minutes of minutesCibles) {
        if (present.has(minutes)) continue;
        const option = root.document.createElement('option');
        option.value = hourScale ? String(Number((minutes / 60).toFixed(2))) : String(minutes);
        option.textContent = minutes % 60 === 0
          ? (minutes / 60) + ' h (' + minutes + ' min)'
          : Math.floor(minutes / 60) + ' h ' + String(minutes % 60).padStart(2, '0') + ' (' + minutes + ' min)';
        option.dataset.forgeDurationExtended = 'true';
        select.append(option);
      }
      const ordered = [...select.options].filter(option => option.value !== '')
        .sort((a, b) => (minutesOption(a) ?? 99999) - (minutesOption(b) ?? 99999));
      const placeholder = [...select.options].filter(option => option.value === '');
      select.replaceChildren(...placeholder, ...ordered);
      select.dataset.forgeDurationExtended = 'true';
    }
  }

  FM.vues.profil = function (app, ...args) {
    const view = original.call(this, app, ...args);
    etendre(view);
    return view;
  };
})(window);
