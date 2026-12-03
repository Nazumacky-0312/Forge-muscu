/* Étend les durées de séance dans Profil et autorise leur restauration. */
(function (root) {
  'use strict';
  const FM = root.FM;
  if (!FM || typeof FM.choix !== 'function' || typeof FM.normaliser !== 'function') return;

  const durees = [30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180];
  const autorisees = new Set(durees);

  function libelle(minutes) {
    if (minutes % 60 === 0) return (minutes / 60) + ' h (' + minutes + ' min)';
    return Math.floor(minutes / 60) + ' h ' + String(minutes % 60).padStart(2, '0') + ' (' + minutes + ' min)';
  }

  /* Utilise le vrai composant de choix de Forge : les callbacks et le brouillon
     de Profil restent donc exactement les mêmes que pour les durées existantes. */
  const choixOriginal = FM.choix;
  FM.choix = function (options, valeur, onChange, etiquette) {
    if (etiquette === 'Durée') {
      const presentes = new Set(options.map(option => Number(option[0])));
      const supplementaires = durees
        .filter(minutes => !presentes.has(minutes))
        .map(minutes => [minutes, libelle(minutes)]);
      options = [...options, ...supplementaires];
    }
    return choixOriginal.call(this, options, valeur, onChange, etiquette);
  };

  /* Le chargeur de sauvegarde limitait auparavant la durée à 60 min.
     On conserve sa validation complète et on autorise uniquement les valeurs prévues. */
  const normaliserOriginal = FM.normaliser;
  FM.normaliser = function (donnees) {
    const resultat = normaliserOriginal.call(this, donnees);
    const duree = Number(donnees && donnees.profil && donnees.profil.duree);
    if (autorisees.has(duree)) resultat.profil.duree = duree;
    return resultat;
  };
})(window);
