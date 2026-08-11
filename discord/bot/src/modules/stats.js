'use strict';

/**
 * Les compteurs en haut de la liste des salons.
 *
 * Trois salons vocaux dont le nom affiche le nombre de membres, de connectes et
 * de boosts. C'est purement cosmetique, et pourtant c'est une des premieres
 * choses qu'un visiteur regarde : un serveur qui affiche « 👥 Membres : 1 240 »
 * a l'air installe.
 *
 * ATTENTION AU RATE LIMIT : Discord n'autorise que **2 renommages par salon
 * toutes les 10 minutes**. Beaucoup de bots de compteurs mal ecrits essaient de
 * mettre a jour a chaque arrivee, se font limiter, et le compteur reste bloque
 * sur une vieille valeur pendant des heures. Ici, une seule passe toutes les
 * 10 minutes, et on ne renomme que si la valeur a reellement change.
 */

const { Events } = require('discord.js');

const INTERVALLE = 10 * 60 * 1000;

/** Derniere valeur ecrite, pour ne pas renommer inutilement. */
const derniere = new Map();

module.exports = {
  id: 'stats',

  async init(ctx) {
    setTimeout(() => this.mettreAJour(ctx).catch(() => {}), 15_000).unref();
    setInterval(() => this.mettreAJour(ctx).catch((e) => ctx.log.warn(`Compteurs : ${e.message}`)), INTERVALLE).unref();
  },

  async mettreAJour(ctx) {
    const guilde = ctx.client.guilds.cache.get(ctx.config.guildId);
    if (!guilde) return;

    const salons = ctx.store.config.d.salons || {};

    // Membres humains, hors bots.
    let membres = guilde.memberCount;
    try {
      const tous = await guilde.members.fetch();
      membres = tous.filter((m) => !m.user.bot).size;
    } catch { /* cache incomplet : on garde memberCount */ }

    const valeurs = {
      statMembres: { modele: '👥 Membres : {v}', valeur: membres },
      statBoosts: { modele: '💎 Boosts : {v}', valeur: guilde.premiumSubscriptionCount || 0 },
    };

    // « En ligne » n'est possible qu'avec l'intent Presences.
    if (ctx.config.intentPresences) {
      const enLigne = guilde.members.cache.filter(
        (m) => !m.user.bot && m.presence && m.presence.status !== 'offline',
      ).size;
      valeurs.statEnLigne = { modele: '🟢 En ligne : {v}', valeur: enLigne };
    }

    for (const [cle, { modele, valeur }] of Object.entries(valeurs)) {
      const id = salons[cle];
      if (!id) continue;
      if (derniere.get(cle) === valeur) continue;

      const salon = guilde.channels.cache.get(id);
      if (!salon) continue;

      const nom = modele.replace('{v}', valeur.toLocaleString('fr-FR').replace(/ /g, ' '));
      try {
        await salon.setName(nom, 'Mise à jour des compteurs');
        derniere.set(cle, valeur);
      } catch (err) {
        // Rate limit : on retentera dans 10 minutes, sans insister.
        ctx.log.debug(`Compteur ${cle} non mis a jour : ${err.message}`);
        break;
      }
    }
  },
};
