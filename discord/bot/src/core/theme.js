'use strict';

/**
 * L'identite visuelle du bot.
 *
 * Tout ce qui sort du bot passe par ici : meme palette, meme ton, meme mise en
 * page. C'est 80 % de l'effet « serveur propre » — un bot dont chaque message a
 * une couleur differente fait amateur, meme si les fonctionnalites sont bonnes.
 */

const { EmbedBuilder } = require('discord.js');

const COULEURS = {
  principale: 0x7c5cff, // violet — l'identite du bot
  succes: 0x22c55e,
  info: 0x22d3ee,
  attention: 0xf59e0b,
  danger: 0xf43f5e,
  neutre: 0x2b2d31, // se fond dans le fond Discord sombre
  or: 0xfacc15,
};

/** Applique la couleur principale choisie dans le .env, si elle est valide. */
function definirCouleurPrincipale(hex) {
  if (!hex) return;
  const m = String(hex).trim().match(/^#?([0-9a-f]{6})$/i);
  if (m) COULEURS.principale = parseInt(m[1], 16);
}

const ICONES = {
  succes: '✅',
  erreur: '⛔',
  attention: '⚠️',
  info: 'ℹ️',
  niveau: '📈',
  quete: '🎯',
  parrain: '🚀',
  ticket: '🎫',
  vocal: '🔊',
  bouclier: '🛡️',
  couronne: '👑',
};

/** Un embed pre-regle. Utilise-le partout plutot que `new EmbedBuilder()`. */
function embed({ titre, texte, couleur = 'principale', champs, pied, image, vignette, auteur, horodatage = false } = {}) {
  const e = new EmbedBuilder().setColor(COULEURS[couleur] ?? couleur);
  if (titre) e.setTitle(titre);
  if (texte) e.setDescription(texte);
  if (champs?.length) e.addFields(champs);
  if (pied) e.setFooter(typeof pied === 'string' ? { text: pied } : pied);
  if (image) e.setImage(image);
  if (vignette) e.setThumbnail(vignette);
  if (auteur) e.setAuthor(auteur);
  if (horodatage) e.setTimestamp();
  return e;
}

const ok = (texte, titre) => embed({ titre, texte: `${ICONES.succes} ${texte}`, couleur: 'succes' });
const erreur = (texte, titre) => embed({ titre, texte: `${ICONES.erreur} ${texte}`, couleur: 'danger' });
const alerte = (texte, titre) => embed({ titre, texte: `${ICONES.attention} ${texte}`, couleur: 'attention' });
const info = (texte, titre) => embed({ titre, texte: `${ICONES.info} ${texte}`, couleur: 'info' });

/** Barre de progression en caracteres pleins. `ratio` entre 0 et 1. */
function barre(ratio, largeur = 12) {
  const r = Math.max(0, Math.min(1, Number(ratio) || 0));
  const plein = Math.round(r * largeur);
  return '▰'.repeat(plein) + '▱'.repeat(largeur - plein);
}

/** 12345 → « 12 345 » (espace insecable fine, lisible en francais). */
function nombre(n) {
  return Number(n || 0).toLocaleString('fr-FR').replace(/ | /g, ' ');
}

/** Coupe proprement un texte trop long pour un embed. */
function couper(texte, max = 1024) {
  const t = String(texte ?? '');
  return t.length <= max ? t : `${t.slice(0, max - 1)}…`;
}

/** Horodatage Discord relatif : « il y a 3 jours ». */
const relatif = (date) => `<t:${Math.floor(new Date(date).getTime() / 1000)}:R>`;
const dateCourte = (date) => `<t:${Math.floor(new Date(date).getTime() / 1000)}:d>`;

module.exports = {
  COULEURS, ICONES, embed, ok, erreur, alerte, info,
  barre, nombre, couper, relatif, dateCourte, definirCouleurPrincipale,
};
