'use strict';

/**
 * Le parrainage — savoir qui fait vraiment grandir le serveur.
 *
 * Discord ne te dit pas qui a invite qui. Le bot le deduit : il garde en
 * memoire le compteur d'utilisations de chaque invitation, et quand quelqu'un
 * arrive, il regarde quel compteur a bouge.
 *
 * Le point important, c'est la definition d'une invitation VALIDE. Compter les
 * arrivees brutes produit toujours la meme chose : un classement domine par
 * celui qui a poste son lien dans un serveur d'echange d'invitations, avec
 * quatre-vingts comptes crees le matin meme qui ne parleront jamais. Ici :
 *
 *   - un compte de moins de 7 jours ne compte pas ;
 *   - quelqu'un qui repart dans les 24 h est retire du compteur ;
 *   - se faire inviter par soi-meme (alt) ne compte pas.
 *
 * Ce qui reste est un vrai indicateur, et le role 🚀 Recruteur veut dire
 * quelque chose. C'est aussi la seule metrique de croissance honnete que tu
 * auras : le nombre de membres ment, celui-la non.
 */

const { SlashCommandBuilder, MessageFlags, Events, PermissionFlagsBits: P } = require('discord.js');

const plan = require('../plan');
const { embed, ok, erreur, nombre, relatif } = require('../core/theme');

const CFG = plan.REGLAGES.parrainage;
const JOURS = 86400000;

/** code d'invitation → nombre d'utilisations connu. */
const cacheInvitations = new Map();

function base(ctx) {
  const d = ctx.store.parrainage.d;
  d.compteurs ||= {}; // parrainId → { valides, brut, perdus }
  d.origines ||= {};  // membreId  → { parrain, code, date, valide }
  return d;
}

function compteur(ctx, id) {
  const d = base(ctx);
  d.compteurs[id] ||= { valides: 0, brut: 0, perdus: 0 };
  return d.compteurs[id];
}

async function rafraichirCache(ctx, guilde) {
  try {
    const invitations = await guilde.invites.fetch();
    cacheInvitations.clear();
    for (const [, inv] of invitations) cacheInvitations.set(inv.code, inv.uses || 0);
    ctx.log.debug(`${cacheInvitations.size} invitations en cache`);
  } catch (err) {
    ctx.log.warn(`Impossible de lire les invitations : ${err.message}. `
      + 'Le bot a besoin de la permission « Gérer le serveur ».');
  }
}

module.exports = {
  id: 'parrainage',

  commandes: [
    new SlashCommandBuilder()
      .setName('parrainage')
      .setDescription('Ton lien d\'invitation, ton score, et le classement des recruteurs.')
      .setDMPermission(false)
      .addUserOption((o) => o.setName('membre').setDescription('Voir le score de quelqu\'un d\'autre.')),
  ],

  async init(ctx) {
    const guilde = ctx.client.guilds.cache.get(ctx.config.guildId);
    if (guilde) await rafraichirCache(ctx, guilde);
  },

  async commande(interaction, ctx) {
    const cible = interaction.options.getUser('membre') || interaction.user;
    const c = compteur(ctx, cible.id);
    const d = base(ctx);

    // Le classement des recruteurs.
    const top = Object.entries(d.compteurs)
      .map(([id, v]) => ({ id, ...v }))
      .filter((e) => e.valides > 0)
      .sort((a, b) => b.valides - a.valides)
      .slice(0, 10);

    const lignes = top.length
      ? top.map((e, i) => `${['🥇', '🥈', '🥉'][i] || `**${i + 1}.**`} <@${e.id}> — **${e.valides}** membre${e.valides > 1 ? 's' : ''}`)
      : ['Personne n\'a encore d\'invitation validée.'];

    // Son propre lien : on en cree un permanent s'il n'en a pas deja.
    let lien = '—';
    if (cible.id === interaction.user.id) {
      lien = await this.lienPersonnel(ctx, interaction).catch(() => null) || '—';
    }

    const R = ctx.store.config.d.roles || {};
    const restant = Math.max(0, CFG.seuilRecruteur - c.valides);

    await interaction.reply({
      flags: MessageFlags.Ephemeral,
      embeds: [embed({
        titre: '🤝 Parrainage',
        texte: cible.id === interaction.user.id
          ? `**Ton lien personnel :**\n${lien}\n\n`
            + '*Partage-le. Le bot saura que les gens viennent de toi.*'
          : `Score de ${cible}.`,
        champs: [
          { name: 'Invitations validées', value: `**${nombre(c.valides)}**`, inline: true },
          { name: 'Arrivées brutes', value: nombre(c.brut), inline: true },
          { name: 'Non retenues', value: nombre(c.perdus), inline: true },
          {
            name: 'Ce qui compte comme validé',
            value: `Un compte Discord de plus de **${CFG.ageCompteMinJours} jours**, `
              + `qui reste plus de **${CFG.delaiDepartHeures} h**. Le reste ne compte pas — `
              + 'c\'est ce qui rend ce classement crédible.',
          },
          ...(R.recruteur && restant > 0 && cible.id === interaction.user.id ? [{
            name: 'Rôle 🚀 Recruteur',
            value: `Encore **${restant}** invitation${restant > 1 ? 's' : ''} validée${restant > 1 ? 's' : ''}.`,
          }] : []),
          { name: '🏆 Meilleurs recruteurs', value: lignes.join('\n') },
        ],
        couleur: 'principale',
      })],
    });
  },

  /** Cree (ou retrouve) une invitation permanente au nom du membre. */
  async lienPersonnel(ctx, interaction) {
    const d = base(ctx);
    d.liens ||= {};

    const guilde = interaction.guild;
    const existant = d.liens[interaction.user.id];

    if (existant) {
      const invitations = await guilde.invites.fetch().catch(() => null);
      if (invitations?.has(existant)) return `https://discord.gg/${existant}`;
    }

    const idSalon = ctx.store.config.d.salons?.bienvenue
      || guilde.rulesChannelId
      || guilde.systemChannelId;
    if (!idSalon) return null;

    const salon = await ctx.client.channels.fetch(idSalon).catch(() => null);
    if (!salon) return null;

    const inv = await salon.createInvite({
      maxAge: 0,
      maxUses: 0,
      unique: true,
      reason: `Lien de parrainage de ${interaction.user.tag}`,
    }).catch(() => null);

    if (!inv) return null;

    d.liens[interaction.user.id] = inv.code;
    cacheInvitations.set(inv.code, inv.uses || 0);
    ctx.store.parrainage.marquer();
    return `https://discord.gg/${inv.code}`;
  },

  /** Recompense le parrain quand il franchit le seuil. */
  async verifierSeuil(ctx, guilde, parrainId) {
    const R = ctx.store.config.d.roles || {};
    const c = compteur(ctx, parrainId);
    if (!R.recruteur || c.valides < CFG.seuilRecruteur) return;

    const membre = await guilde.members.fetch(parrainId).catch(() => null);
    if (!membre || membre.roles.cache.has(R.recruteur)) return;

    await membre.roles.add(R.recruteur, `${c.valides} invitations validées`).catch(() => {});

    const idSalon = ctx.store.config.d.salons?.parrainage;
    const salon = idSalon ? await ctx.client.channels.fetch(idSalon).catch(() => null) : null;
    await salon?.send({
      embeds: [embed({
        texte: `🚀 ${membre} devient **Recruteur** — **${c.valides}** membres amenés, et qui sont restés.`,
        couleur: 'or',
      })],
    }).catch(() => {});
  },

  evenements: {
    async [Events.InviteCreate](ctx, invitation) {
      cacheInvitations.set(invitation.code, invitation.uses || 0);
    },

    async [Events.InviteDelete](ctx, invitation) {
      cacheInvitations.delete(invitation.code);
    },

    /** Le coeur : on repere quelle invitation a servi. */
    async [Events.GuildMemberAdd](ctx, membre) {
      if (membre.user.bot) return;
      if (membre.guild.id !== ctx.config.guildId) return;

      let utilisee = null;
      try {
        const invitations = await membre.guild.invites.fetch();
        for (const [, inv] of invitations) {
          const avant = cacheInvitations.get(inv.code);
          if (avant !== undefined && (inv.uses || 0) > avant) {
            utilisee = inv;
          }
          cacheInvitations.set(inv.code, inv.uses || 0);
        }
      } catch (err) {
        ctx.log.warn(`Lecture des invitations impossible : ${err.message}`);
        return;
      }

      const d = base(ctx);

      if (!utilisee?.inviter) {
        // Lien vanity, invitation supprimee entre-temps, ou Discovery.
        d.origines[membre.id] = { parrain: null, code: utilisee?.code || null, date: Date.now(), valide: false };
        ctx.store.parrainage.marquer();
        return;
      }

      const parrainId = utilisee.inviter.id;

      // On ne se parraine pas soi-meme.
      if (parrainId === membre.id) return;

      const c = compteur(ctx, parrainId);
      c.brut += 1;

      const compteAssezVieux = Date.now() - membre.user.createdTimestamp >= CFG.ageCompteMinJours * JOURS;

      d.origines[membre.id] = {
        parrain: parrainId,
        code: utilisee.code,
        date: Date.now(),
        valide: compteAssezVieux,
      };

      if (compteAssezVieux) {
        c.valides += 1;
        await module.exports.verifierSeuil(ctx, membre.guild, parrainId);
      } else {
        c.perdus += 1;
      }

      ctx.store.parrainage.marquer();

      ctx.log.discord('serveur', embed({
        titre: '🤝 Arrivée par parrainage',
        texte: `${membre} a été invité par <@${parrainId}>.`,
        champs: [
          { name: 'Code', value: `\`${utilisee.code}\``, inline: true },
          { name: 'Compte créé', value: relatif(membre.user.createdAt), inline: true },
          { name: 'Validée', value: compteAssezVieux ? 'oui' : `non — compte trop récent`, inline: true },
        ],
        couleur: compteAssezVieux ? 'succes' : 'attention',
        horodatage: true,
      }));
    },

    /** Parti trop vite : on retire l'invitation du compteur. */
    async [Events.GuildMemberRemove](ctx, membre) {
      const d = base(ctx);
      const origine = d.origines[membre.id];
      if (!origine?.parrain || !origine.valide) return;

      const reste = Date.now() - origine.date;
      if (reste > CFG.delaiDepartHeures * 3600000) return;

      const c = compteur(ctx, origine.parrain);
      c.valides = Math.max(0, c.valides - 1);
      c.perdus += 1;
      origine.valide = false;
      ctx.store.parrainage.marquer();

      ctx.log.debug(`Invitation retiree a ${origine.parrain} : ${membre.id} est parti en moins de ${CFG.delaiDepartHeures} h`);
    },
  },
};
