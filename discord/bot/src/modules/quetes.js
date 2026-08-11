'use strict';

/**
 * Les quetes du jour.
 *
 * Trois objectifs par membre, tires au hasard, remis a zero chaque nuit. C'est
 * la fonctionnalite qui donne une raison de revenir DEMAIN, et c'est le vrai
 * sujet quand on veut faire grandir un serveur : le probleme n'est jamais de
 * faire venir des gens, c'est qu'ils reviennent le lendemain.
 *
 * Les quetes sont choisies pour pousser exactement les comportements qui font
 * qu'un serveur se sent vivant : repondre a quelqu'un, montrer ce qu'on fait,
 * accueillir un nouveau, aller dans un salon ou on ne va jamais. Aucune quete
 * ne demande d'envoyer beaucoup de messages : ca produirait du bruit, et le
 * bruit tue les serveurs plus surement que le silence.
 *
 * La serie (le nombre de jours d'affilee) est volontairement genereuse : elle
 * ne casse qu'apres deux jours manques, pas un. Une serie qui casse pendant un
 * week-end en famille, c'est un membre qui arrete d'essayer.
 */

const { SlashCommandBuilder, MessageFlags, Events } = require('discord.js');

const plan = require('../plan');
const { embed, ok, erreur, barre, nombre } = require('../core/theme');

// ─────────────────────────────────────────────────────────────────────────────
//  Le catalogue
// ─────────────────────────────────────────────────────────────────────────────

const CATALOGUE = [
  {
    cle: 'discussion', titre: 'Prendre part à la conversation',
    texte: 'Envoie {cible} messages qui comptent (8 caractères minimum).',
    cibles: [3, 5], xp: 60, evenement: 'message',
  },
  {
    cle: 'entraide', titre: 'Donner un coup de main',
    texte: 'Écris {cible} message(s) dans #entraide.',
    cibles: [1, 2], xp: 120, evenement: 'salon', salon: 'entraide',
  },
  {
    cle: 'vitrine', titre: 'Montrer ce que tu fais',
    texte: 'Poste {cible} chose(s) dans #vitrine.',
    cibles: [1], xp: 150, evenement: 'salon', salon: 'vitrine',
  },
  {
    cle: 'accueil', titre: 'Accueillir quelqu\'un',
    texte: 'Écris {cible} message(s) dans #présentations.',
    cibles: [1, 2], xp: 100, evenement: 'salon', salon: 'presentations',
  },
  {
    cle: 'reactions', titre: 'Faire signe',
    texte: 'Réagis à {cible} messages de quelqu\'un d\'autre.',
    cibles: [3, 5], xp: 50, evenement: 'reaction',
  },
  {
    cle: 'vocal', titre: 'Passer en vocal',
    texte: 'Reste {cible} minutes en vocal avec au moins une autre personne.',
    cibles: [10, 15, 20], xp: 130, evenement: 'vocal',
  },
  {
    cle: 'exploration', titre: 'Sortir de ton salon habituel',
    texte: 'Écris dans {cible} salons différents.',
    cibles: [2, 3], xp: 80, evenement: 'exploration',
  },
  {
    cle: 'suggestion', titre: 'Améliorer le serveur',
    texte: 'Propose une idée avec /suggestion.',
    cibles: [1], xp: 90, evenement: 'suggestion',
  },
];

const NB_QUETES = 3;
const BONUS_SERIE = 25; // XP par jour de serie, plafonne
const BONUS_SERIE_MAX = 250;

const aujourdhui = () => new Date().toISOString().slice(0, 10);
const hier = () => new Date(Date.now() - 86400000).toISOString().slice(0, 10);
const avantHier = () => new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);

const auHasard = (t) => t[Math.floor(Math.random() * t.length)];

/** Tire NB_QUETES quetes distinctes. */
function tirerQuetes(ctx) {
  const salons = ctx.store.config.d.salons || {};
  // On n'inflige pas une quete « poste dans #vitrine » si le salon n'existe pas.
  const possibles = CATALOGUE.filter((q) => !q.salon || salons[q.salon]);

  const choisies = [];
  const restantes = [...possibles];
  while (choisies.length < NB_QUETES && restantes.length) {
    const i = Math.floor(Math.random() * restantes.length);
    const def = restantes.splice(i, 1)[0];
    choisies.push({
      cle: def.cle,
      cible: auHasard(def.cibles),
      progres: 0,
      fini: false,
      vu: [], // pour la quete « exploration » : les salons deja visites
    });
  }
  return choisies;
}

function etatQuetes(ctx, id) {
  const membres = ctx.store.membres;
  const m = membres.entree(id, {});
  m.q ||= { jour: '', quetes: [], serie: 0, dernierJourComplet: '', totalCompletes: 0 };

  if (m.q.jour !== aujourdhui()) {
    // La serie ne casse qu'apres DEUX jours manques.
    const dj = m.q.dernierJourComplet;
    if (dj && dj !== hier() && dj !== avantHier() && dj !== aujourdhui()) m.q.serie = 0;

    m.q.jour = aujourdhui();
    m.q.quetes = tirerQuetes(ctx);
    membres.marquer();
  }
  return m.q;
}

function definition(cle) {
  return CATALOGUE.find((q) => q.cle === cle);
}

// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  id: 'quetes',

  commandes: [
    new SlashCommandBuilder()
      .setName('quetes')
      .setDescription('Tes trois quêtes du jour.')
      .setDMPermission(false),
  ],

  async init(ctx) {
    // Le rappel quotidien dans #quêtes-du-jour, une fois par heure on verifie
    // s'il faut poster celui du jour.
    setInterval(() => this.rappelQuotidien(ctx).catch(() => {}), 3600_000).unref();
    setTimeout(() => this.rappelQuotidien(ctx).catch(() => {}), 20_000).unref();
  },

  async rappelQuotidien(ctx) {
    const c = ctx.store.config.d;
    if (c.dernierRappelQuetes === aujourdhui()) return;

    const id = c.salons?.quetes;
    if (!id) return;
    const salon = await ctx.client.channels.fetch(id).catch(() => null);
    if (!salon?.isTextBased()) return;

    c.dernierRappelQuetes = aujourdhui();
    ctx.store.config.marquer();

    await salon.send({
      embeds: [embed({
        titre: '🎯 Nouvelles quêtes',
        texte: 'Trois nouveaux objectifs t\'attendent. Ils sont **différents pour chacun** — '
          + 'tape `/quetes` pour voir les tiens.\n\n'
          + 'Les finir tous les trois dans la journée fait monter ta **série**, '
          + 'et la série rapporte un bonus qui grimpe chaque jour.',
        couleur: 'principale',
        pied: 'Remise à zéro chaque nuit · la série ne casse qu\'après deux jours manqués',
      })],
    }).catch(() => {});
  },

  async commande(interaction, ctx) {
    const q = etatQuetes(ctx, interaction.user.id);
    const salons = ctx.store.config.d.salons || {};

    const lignes = q.quetes.map((inst) => {
      const def = definition(inst.cle);
      if (!def) return null;
      const texte = def.texte
        .replace('{cible}', `**${inst.cible}**`)
        .replace(/#(\w+)/g, (m, nom) => {
          const cle = { entraide: 'entraide', vitrine: 'vitrine', présentations: 'presentations' }[nom] || nom;
          return salons[cle] ? `<#${salons[cle]}>` : m;
        });

      const etat = inst.fini ? '✅' : barre(inst.progres / inst.cible, 8);
      const compte = inst.fini ? '**terminé**' : `${inst.progres}/${inst.cible}`;
      return `${etat}  **${def.titre}**\n> ${texte}\n> ${compte} · récompense **${def.xp} XP**`;
    }).filter(Boolean);

    const finies = q.quetes.filter((x) => x.fini).length;
    const bonus = Math.min(q.serie * BONUS_SERIE, BONUS_SERIE_MAX);

    await interaction.reply({
      flags: MessageFlags.Ephemeral,
      embeds: [embed({
        titre: '🎯 Tes quêtes du jour',
        texte: lignes.join('\n\n'),
        champs: [
          { name: 'Avancement', value: `${finies} / ${q.quetes.length}`, inline: true },
          { name: 'Série', value: q.serie ? `🔥 **${q.serie}** jour${q.serie > 1 ? 's' : ''}` : '—', inline: true },
          { name: 'Bonus de série', value: bonus ? `+${bonus} XP` : '—', inline: true },
        ],
        couleur: finies === q.quetes.length ? 'succes' : 'principale',
        pied: finies === q.quetes.length
          ? 'Tout est fait. Reviens demain pour continuer ta série.'
          : 'Nouvelles quêtes chaque nuit',
      })],
    });
  },

  // ── Suivi de la progression ───────────────────────────────────────────────

  /**
   * Fait avancer les quetes d'un type donne.
   * @param {string} type    'message' | 'salon' | 'reaction' | 'vocal' | 'exploration' | 'suggestion'
   * @param {object} details { cleSalon }
   */
  async avancer(ctx, membre, type, details = {}) {
    if (!membre || membre.user?.bot) return;

    const q = etatQuetes(ctx, membre.id);
    let changement = false;

    for (const inst of q.quetes) {
      if (inst.fini) continue;
      const def = definition(inst.cle);
      if (!def || def.evenement !== type) continue;

      if (type === 'salon') {
        if (details.cleSalon !== def.salon) continue;
        inst.progres += 1;
      } else if (type === 'exploration') {
        if (!details.cleSalon && !details.idSalon) continue;
        const marqueur = details.idSalon || details.cleSalon;
        if (inst.vu.includes(marqueur)) continue;
        inst.vu.push(marqueur);
        inst.progres = inst.vu.length;
      } else {
        inst.progres += details.montant || 1;
      }

      changement = true;

      if (inst.progres >= inst.cible) {
        inst.fini = true;
        await this.recompenser(ctx, membre, def, q);
      }
    }

    if (changement) ctx.store.membres.marquer();
  },

  async recompenser(ctx, membre, def, q) {
    const niveaux = ctx.modules.get('niveaux');
    await niveaux?.ajouterXp(ctx, membre, def.xp, { respecterPlafond: false });

    const toutesFinies = q.quetes.every((x) => x.fini);
    let bonus = 0;

    if (toutesFinies && q.dernierJourComplet !== aujourdhui()) {
      q.serie += 1;
      q.dernierJourComplet = aujourdhui();
      q.totalCompletes += 1;
      bonus = Math.min(q.serie * BONUS_SERIE, BONUS_SERIE_MAX);
      await niveaux?.ajouterXp(ctx, membre, bonus, { respecterPlafond: false });
      ctx.store.membres.marquer();
    }

    // On previent en message prive : une notification publique a chaque quete
    // finie transformerait le general en flux de notifications.
    const texte = toutesFinies
      ? `**Les trois quêtes du jour sont faites.**\n\n`
        + `+${def.xp} XP pour « ${def.titre} »\n`
        + `+${bonus} XP de bonus — série de **${q.serie} jour${q.serie > 1 ? 's' : ''}** 🔥\n\n`
        + 'Nouvelles quêtes cette nuit.'
      : `Quête terminée : **${def.titre}** — +${def.xp} XP.\n\n`
        + `Il t'en reste ${q.quetes.filter((x) => !x.fini).length}. \`/quetes\` pour les voir.`;

    await membre.send({
      embeds: [embed({ titre: '🎯 Quête terminée', texte, couleur: toutesFinies ? 'or' : 'succes' })],
    }).catch(() => { /* MP fermes : tant pis, /quetes reste dispo */ });
  },

  evenements: {
    async [Events.MessageCreate](ctx, message) {
      if (message.author.bot || !message.guild || message.guildId !== ctx.config.guildId) return;

      const contenu = message.content.replace(/\s+/g, ' ').trim();
      if (contenu.length < 8 && message.attachments.size === 0) return;

      const salons = ctx.store.config.d.salons || {};
      const cleSalon = Object.keys(salons).find((k) => salons[k] === message.channelId);

      const mod = module.exports;
      await mod.avancer(ctx, message.member, 'message');
      await mod.avancer(ctx, message.member, 'exploration', { idSalon: message.channelId });
      if (cleSalon) await mod.avancer(ctx, message.member, 'salon', { cleSalon });
    },

    async [Events.MessageReactionAdd](ctx, reaction, utilisateur) {
      try {
        if (utilisateur.bot) return;
        if (reaction.partial) await reaction.fetch();
        if (reaction.message.partial) await reaction.message.fetch();
        if (reaction.message.author?.id === utilisateur.id) return;

        const guilde = ctx.client.guilds.cache.get(ctx.config.guildId);
        const membre = await guilde?.members.fetch(utilisateur.id).catch(() => null);
        if (membre) await module.exports.avancer(ctx, membre, 'reaction');
      } catch { /* ignore */ }
    },
  },
};
