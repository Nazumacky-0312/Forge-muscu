/* Sauvegarde complète sans aucun serveur : un seul fichier avec les séances, réglages ET photos.
   Sur téléphone, le bouton « Envoyer » ouvre le partage Android (Google Drive, e-mail…).
   Remplace l'ancienne synchronisation Supabase (retirée en v59 pour éviter toute mise en pause). */
(function (root) {
  'use strict';
  const FM = root.FM;
  if (!FM || !FM.vues || !FM.vues.profil || !FM.store) return;
  const h = FM.h;
  const CLE = FM.store.CLE;
  const CLE_DERNIERE = CLE + ':derniere-sauvegarde-complete';
  const FORMAT = 'forge-muscu-sauvegarde-complete';
  const TAILLE_MAX = 400 * 1024 * 1024;
  const ls = () => root.localStorage;
  const lireNombre = k => { try { return Number(ls().getItem(k)) || 0; } catch (e) { return 0; } };

  const blobVersTexte = blob => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = () => reject(r.error || new Error('Lecture d’une photo impossible.'));
    r.readAsDataURL(blob);
  });
  const texteVersBlob = (base64, type) => {
    const bin = root.atob(base64);
    const octets = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) octets[i] = bin.charCodeAt(i);
    return new Blob([octets], { type: type || 'image/webp' });
  };
  const nomFichier = () => 'forge-muscu-complet-' + FM.cleJour(Date.now()) + '.json';
  const taille = o => o > 1048576 ? (o / 1048576).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' Mo' : Math.max(1, Math.round(o / 1024)) + ' Ko';

  /* Construit le fichier. Le contenu de base est exactement l'export JSON habituel :
     un fichier complet reste donc lisible par « Importer un fichier JSON » (sans les photos). */
  async function fabriquer(app) {
    const donnees = JSON.parse(FM.store.exporter(app.etat));
    let photos = [];
    if (FM.photosProgression) {
      for (const p of await FM.photosProgression.lister()) {
        if (!p || !p.blob) continue;
        photos.push({ id: p.id, date: p.date || '', pose: p.pose || '', note: p.note || '', createdAt: p.createdAt || 0, type: p.blob.type || 'image/webp', donnees: await blobVersTexte(p.blob) });
      }
    }
    donnees.sauvegardeComplete = { format: FORMAT, version: 1, creeLe: new Date().toISOString(), photos };
    const texte = JSON.stringify(donnees);
    return { fichier: new File([texte], nomFichier(), { type: 'application/json' }), seances: (donnees.seances || []).length, photos: photos.length };
  }

  function telecharger(fichier) {
    const url = URL.createObjectURL(fichier);
    const a = h('a', { href: url, download: fichier.name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  function noterSauvegarde(app) {
    const maintenant = Date.now();
    try { ls().setItem(CLE_DERNIERE, String(maintenant)); } catch (e) { /* stockage plein : le fichier est quand même créé */ }
    app.etat.dernierExport = maintenant;
    app.sauver();
  }

  /* Crée le fichier puis propose de l'envoyer (nouvel appui obligatoire pour le partage Android). */
  async function creer(app) {
    const r = await fabriquer(app);
    const resume = r.seances + ' séance(s) et ' + r.photos + ' photo(s) · ' + taille(r.fichier.size);
    const partagePossible = !!(root.navigator.canShare && root.navigator.share && root.navigator.canShare({ files: [r.fichier] }));
    const actions = [];
    if (partagePossible) actions.push({ texte: 'Envoyer (Google Drive, e-mail…)', classe: 'primaire', action: () => {
      root.navigator.share({ files: [r.fichier], title: 'Sauvegarde Forge Muscu' })
        .then(() => { noterSauvegarde(app); FM.toast('Sauvegarde envoyée.'); app.rendre(); })
        .catch(err => { if (!err || err.name !== 'AbortError') { telecharger(r.fichier); noterSauvegarde(app); FM.toast('Partage impossible : fichier téléchargé à la place.'); } });
    } });
    actions.push({ texte: 'Télécharger le fichier', classe: partagePossible ? '' : 'primaire', action: () => { telecharger(r.fichier); noterSauvegarde(app); FM.toast('Sauvegarde téléchargée.'); app.rendre(); } });
    actions.push({ texte: 'Annuler' });
    FM.modale('Sauvegarde prête', [
      h('p', {}, resume + '.'),
      h('p', { class: 'discret' }, partagePossible
        ? 'Choisis « Envoyer », puis Google Drive pour la garder en lieu sûr, même si tu perds ton téléphone.'
        : 'Télécharge le fichier, puis range-le dans Google Drive ou sur une clé USB.')
    ], actions);
    return 'Sauvegarde prête : ' + resume + '.';
  }

  function garderCopieAvantRestauration(app) {
    try {
      ls().setItem(CLE + ':copie-avant-restauration-' + Date.now(), JSON.stringify(app.etat));
      Object.keys(ls()).filter(k => k.startsWith(CLE + ':copie-avant-restauration-')).sort().slice(0, -2).forEach(k => ls().removeItem(k));
      return true;
    } catch (e) { return false; }
  }

  async function restaurer(app, fichier) {
    if (fichier.size > TAILLE_MAX) throw new Error('Fichier trop volumineux.');
    let d;
    try { d = JSON.parse(await fichier.text()); } catch (e) { throw new Error('Fichier illisible : ce n’est pas une sauvegarde Forge Muscu.'); }
    const bloc = d && d.sauvegardeComplete;
    const photos = bloc && Array.isArray(bloc.photos) ? bloc.photos : [];
    if (d) delete d.sauvegardeComplete;
    const neuf = FM.normaliser(d);
    const annexes = JSON.stringify({ annexes: d.annexes || {} });
    FM.confirmer('Restaurer cette sauvegarde ?',
      'Le fichier contient ' + neuf.seances.length + ' séance(s), ' + neuf.cardio.length + ' activité(s) et ' + photos.length + ' photo(s). Les séances et réglages de cet appareil seront remplacés par ceux du fichier (une copie de sécurité de l’état actuel est gardée). Aucune photo ne sera supprimée : seules celles qui manquent seront ajoutées.',
      'Restaurer', () => {
        Promise.resolve().then(async () => {
          if (!garderCopieAvantRestauration(app)) throw new Error('impossible de garder une copie de sécurité (stockage plein). Rien n’a été changé. Crée d’abord une sauvegarde complète de cet appareil, puis libère de l’espace.');
          FM.timer.arreter();
          FM.store.restaurerAnnexes(annexes);
          app.etat = neuf;
          app.sauver();
          let ajoutees = 0;
          if (photos.length && FM.photosProgression) {
            const blobs = photos.filter(p => p && p.id && typeof p.donnees === 'string').map(p => ({
              id: String(p.id), date: String(p.date || ''), pose: String(p.pose || ''), note: String(p.note || '').slice(0, 240),
              createdAt: Number(p.createdAt) || Date.now(), blob: texteVersBlob(p.donnees, p.type)
            }));
            ajoutees = await FM.photosProgression.ajouterManquantes(blobs);
          }
          app.aller('#/accueil');
          FM.toast('Sauvegarde restaurée · ' + ajoutees + ' photo(s) ajoutée(s).');
        }).catch(err => FM.toast('Restauration incomplète : ' + err.message));
      }, true);
  }

  function carte(app) {
    const derniere = lireNombre(CLE_DERNIERE);
    const jours = derniere ? Math.floor((Date.now() - derniere) / 86400000) : null;
    const statut = h('p', { class: 'forge-cloud-status forge-backup-status', role: 'status', 'aria-live': 'polite' },
      derniere ? 'Dernière sauvegarde complète : ' + FM.dateCourte(derniere) + (jours >= 7 ? ' (il y a ' + jours + ' jours, pense à en refaire une).' : '.') : 'Aucune sauvegarde complète pour l’instant.');
    const fichier = h('input', { type: 'file', accept: '.json,application/json', class: 'cache', 'aria-label': 'Fichier de sauvegarde complète', onchange: async ev => {
      const f = ev.target.files[0];
      ev.target.value = '';
      if (!f) return;
      try { await restaurer(app, f); } catch (err) { statut.textContent = err.message; }
    } });
    const bouton = FM.btn('Créer ma sauvegarde complète', async () => {
      bouton.disabled = true;
      statut.textContent = 'Préparation de la sauvegarde…';
      try { statut.textContent = await creer(app); } catch (err) { statut.textContent = 'Sauvegarde impossible : ' + err.message; }
      finally { bouton.disabled = false; }
    }, 'primaire geant');
    return FM.carte(h('h2', {}, 'Sauvegarde complète'),
      h('p', { class: 'discret' }, 'Tes données restent sur cet appareil, sans compte et sans serveur : rien ne peut être mis en pause. Ce fichier contient tes séances, ton programme, tes réglages et tes photos. Range-le dans Google Drive pour le retrouver sur un autre téléphone ou après une perte.'),
      statut, bouton,
      FM.btn('Restaurer une sauvegarde complète', () => fichier.click(), 'geant'), fichier);
  }

  FM.sauvegardeComplete = Object.freeze({ creer, fabriquer, restaurer });

  const profilAvant = FM.vues.profil;
  FM.vues.profil = function (app) {
    const vue = profilAvant(app);
    const c = carte(app);
    c.classList.add('forge-cloud-card', 'forge-backup-card');
    const donnees = [...vue.querySelectorAll('h2')].find(t => t.textContent.trim() === 'Mes données');
    const bloc = donnees && donnees.closest('.carte');
    if (bloc) bloc.after(c); else vue.append(c);
    return vue;
  };
})(typeof window !== 'undefined' ? window : globalThis);
