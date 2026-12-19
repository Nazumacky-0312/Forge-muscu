/* V2 : page Nouveautés, sauvegardes et retour arrière, calendrier .ics, accès aux nouveaux outils. */
(function (root) {
  'use strict';
  const FM = root.FM, h = FM.h;
  if (!FM || !FM.vues) return;

  const NOUVEAUTES = [
    ['Calculs corrigés', 'Le volume compte enfin les deux haltères et les exercices faits côté par côté. Le gainage et les portés ne sont plus additionnés aux kilos. Tes anciennes séances sont recalculées automatiquement, rien n’est modifié dans ton historique.'],
    ['Programme mieux équilibré', 'Le générateur répartit les séries selon des cibles par muscle et selon ta durée de séance : plus de mollets oubliés, priorités mieux servies. Ton programme actuel n’est pas changé tant que tu ne le régénères pas.'],
    ['Mes exercices', 'Crée tes propres exercices (onglet Séance → Exercices). Ils marchent partout : programme, séance, records, volume.'],
    ['Séance libre et séance allégée', 'Depuis l’accueil : une séance où tu choisis les exercices au fur et à mesure, ou une version allégée de ta séance pour les jours de fatigue. Pendant toute séance, tu peux ajouter un exercice.'],
    ['Analyses d’équilibre', 'Progression → Analyses : séries par muscle comparées à tes cibles, volume soulevé et temps de gainage par semaine.'],
    ['Objectifs', 'Progression → Objectifs : poids, mensuration ou performance sur un exercice, avec suivi automatique.'],
    ['Mobilité', 'Quatre routines guidées de 4 à 7 minutes (épaules, hanches, poignets, dos).'],
    ['Calendrier', 'Profil → télécharge tes jours d’entraînement au format .ics pour ton agenda.'],
    ['Calculateur de disques', 'Ta barre et tes disques disponibles sont mémorisés.'],
    ['Données protégées', 'Tes données V1 ont été reprises automatiquement. L’ancienne sauvegarde reste intacte sur l’appareil et tu peux exporter au format V1 pour revenir en arrière.']
  ];

  FM.vues.nouveautes = function (app) {
    const e = app.etat;
    if (e.infoV2 && !e.infoV2.nouveautesVues) { e.infoV2.nouveautesVues = true; app.sauver(); }
    const info = e.infoV2 || {};
    return h('div', { class: 'forge-page' }, FM.lien('#/accueil', '← Accueil', 'btn'),
      h('p', { class: 'surtitre' }, 'FORGE MUSCU V2'), h('h1', {}, 'Nouveautés'),
      info.depuisV1 && info.controle ? h('p', { class: info.controle.ok ? 'info' : 'alerte' }, (info.controle.ok ? 'Reprise de tes données réussie : ' : 'Attention : ') + info.controle.details) : null,
      NOUVEAUTES.map(([t, d]) => FM.carte(h('h2', {}, t), h('p', {}, d))));
  };

  /* ---------- Calendrier .ics ---------- */
  const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const deux = n => String(n).padStart(2, '0');
  const local = d => `${d.getFullYear()}${deux(d.getMonth() + 1)}${deux(d.getDate())}T${deux(d.getHours())}${deux(d.getMinutes())}00`;
  FM.calendrierIcs = function (etat) {
    const [hh, mm] = (etat.calendrier && etat.calendrier.heure || '18:00').split(':').map(Number);
    const maintenant = new Date();
    const stamp = maintenant.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const lignes = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Forge Muscu//V2//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    for (const jour of etat.profil.joursSemaine) {
      const d = new Date(maintenant); d.setHours(hh, mm, 0, 0);
      d.setDate(d.getDate() + ((jour - d.getDay() + 7) % 7));
      lignes.push('BEGIN:VEVENT', `UID:forge-muscu-${BYDAY[jour]}-${hh}${mm}@forge-muscu`, `DTSTAMP:${stamp}`, `DTSTART:${local(d)}`,
        `DURATION:PT${etat.profil.duree}M`, `RRULE:FREQ=WEEKLY;BYDAY=${BYDAY[jour]}`, 'SUMMARY:Séance Forge Muscu',
        'DESCRIPTION:Échauffement 5 min\\, séance du programme\\, retour au calme.',
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Séance Forge Muscu dans 30 minutes', 'TRIGGER:-PT30M', 'END:VALARM', 'END:VEVENT');
    }
    lignes.push('END:VCALENDAR');
    return lignes.join('\r\n') + '\r\n';
  };
  function telechargerTexte(nom, contenu, type) {
    const url = URL.createObjectURL(new Blob([contenu], { type }));
    const a = h('a', { href: url, download: nom });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  /* ---------- Profil : sauvegardes V2, retour arrière, calendrier ---------- */
  const profilAvant = FM.vues.profil;
  FM.vues.profil = function (app) {
    const vue = profilAvant(app), e = app.etat, info = e.infoV2 || {};
    const v1 = FM.store.infoV1();
    const heure = h('input', { type: 'time', value: (e.calendrier && e.calendrier.heure) || '18:00', onchange: ev => {
      if (/^\d{2}:\d{2}$/.test(ev.target.value)) { e.calendrier = { heure: ev.target.value }; app.sauver(); }
    } });
    const carteV2 = FM.carte(h('h2', {}, 'Version 2 et retour arrière'),
      h('p', { class: 'discret' }, info.depuisV1 && info.migreLe ? `Données reprises de la V1 le ${FM.dateCourte(info.migreLe)}. ${info.controle ? info.controle.details : ''}` : 'Tes données sont enregistrées au format V2.'),
      FM.btn('Exporter au format V1', () => {
        const r = FM.store.exporterV1(e);
        telechargerTexte(`forge-muscu-format-v1-${FM.cleJour(Date.now())}.json`, r.texte, 'application/json');
        FM.toast(r.retires ? `Fichier V1 téléchargé. ${r.retires} entrée(s) d’exercices personnels n’existent pas en V1 et n’y figurent pas.` : 'Fichier au format V1 téléchargé.');
      }, 'geant'),
      h('p', { class: 'discret' }, 'À utiliser seulement si tu remets l’ancienne version de l’application : importe ce fichier dans la V1.'),
      v1 ? FM.btn('Revenir à mes données V1 de cet appareil', () => FM.confirmer('Revenir aux données V1 ?',
        `L’application reprendra la sauvegarde V1 de cet appareil (${v1.seances} séance(s)). Ce que tu as enregistré depuis le passage en V2 sera remplacé, mais une copie complète de l’état actuel est gardée sur l’appareil. Exporte d’abord tes données si tu as un doute.`,
        'Revenir aux données V1', () => {
          try { FM.timer.arreter(); app.etat = FM.store.restaurerDepuisV1(); app.etat.infoV2.nouveautesVues = true; app.sauver(); app.aller('#/accueil'); FM.toast('Données V1 reprises. L’état V2 précédent est conservé en copie.'); }
          catch (err) { FM.toast(err.message); }
        }, true), 'geant') : null,
      h('h3', {}, 'Calendrier'),
      FM.champ('Heure habituelle de séance', heure),
      FM.btn('Télécharger mes séances (.ics)', () => {
        telechargerTexte('forge-muscu-seances.ics', FM.calendrierIcs(e), 'text/calendar');
        FM.toast('Calendrier téléchargé : ouvre-le pour l’ajouter à ton agenda.');
      }, 'geant'),
      h('p', { class: 'discret' }, `Un rappel chaque ${e.profil.joursSemaine.map(j => ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][j]).join(', ')}, 30 min avant. Fichier à ouvrir avec Google Agenda ou l’agenda du téléphone.`),
      FM.lien('#/nouveautes', 'Voir les nouveautés de la V2 →', 'forge-program-link'));
    const titres = [...vue.querySelectorAll('h2')];
    const donnees = titres.find(t => t.textContent === 'Mes données');
    if (donnees && donnees.closest('section')) donnees.closest('section').after(carteV2); else vue.append(carteV2);
    return vue;
  };

  /* ---------- Hub Progression : nouveaux outils ---------- */
  const progressionAvant = FM.vues.progression;
  if (progressionAvant) FM.vues.progression = function (app) {
    const vue = progressionAvant(app);
    const grille = vue.querySelector('.forge-progression-grid');
    const carte = (href, titre, texte) => {
      const a = h('a', { class: 'forge-progression-card', href, 'aria-label': titre + '. ' + texte },
        h('span', { class: 'forge-progression-icon', 'aria-hidden': 'true' }, '◆'),
        h('span', { class: 'forge-progression-card-copy' }, h('strong', {}, titre), h('small', {}, texte)),
        h('span', { class: 'forge-progression-arrow' }, '→'));
      return a;
    };
    if (grille) grille.prepend(
      carte('#/analyses', 'Analyses d’équilibre', 'Séries par muscle face à tes cibles, volume et gainage par semaine.'),
      carte('#/objectifs', 'Mes objectifs', 'Poids, mensurations ou performances à atteindre.'),
      carte('#/mobilite', 'Mobilité', 'Routines guidées de 4 à 7 minutes.'));
    return vue;
  };

  /* ---------- Premier lancement après la reprise V1 ---------- */
  root.addEventListener('load', () => setTimeout(() => {
    const app = FM.app;
    if (!app || !app.etat || !app.etat.infoV2) return;
    const info = app.etat.infoV2;
    if (!info.depuisV1 || info.nouveautesVues) return;
    const vu = () => { info.nouveautesVues = true; app.sauver(); };
    FM.modale('Forge Muscu passe en V2', [
      h('p', {}, 'Tes données ont été reprises automatiquement.'),
      info.controle ? h('p', { class: info.controle.ok ? 'info' : 'alerte' }, info.controle.details) : null,
      h('p', { class: 'discret' }, 'Ton ancienne sauvegarde reste intacte sur cet appareil. Pense à exporter une copie (Profil → Exporter en JSON).')
    ], [{ texte: 'Voir les nouveautés', classe: 'primaire', action: () => { vu(); app.aller('#/nouveautes'); } }, { texte: 'Plus tard', action: vu }]);
  }, 50));
})(window);
