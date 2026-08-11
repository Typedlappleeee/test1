'use strict';

/**
 * La moderation.
 *
 * Rien d'exotique ici, et c'est voulu : les commandes font ce qu'elles disent,
 * verifient la hierarchie, previennent la personne sanctionnee et laissent une
 * trace. Trois details qui manquent a beaucoup de serveurs :
 *
 *   - LA PERSONNE EST PREVENUE, avec le motif et la duree. Une sanction muette
 *     produit un membre qui ne comprend pas, revient en double compte, ou
 *     raconte partout qu'il a ete banni « sans raison ».
 *
 *   - TOUT EST LOGGE, y compris qui a sanctionne. Le jour ou un modo derape,
 *     c'est la seule facon de le voir.
 *
 *   - LES AVERTISSEMENTS S'ACCUMULENT et le bot rappelle l'historique au
 *     moment de la sanction suivante. Ca evite qu'un membre penible passe entre
 *     les gouttes parce que ce n'est jamais le meme modo qui tombe dessus.
 */

const {
  SlashCommandBuilder, PermissionFlagsBits: P, MessageFlags,
} = require('discord.js');

const { embed, ok, erreur, alerte, couper, relatif, nombre } = require('../core/theme');

const DUREES = [
  { nom: '60 secondes', valeur: 60 },
  { nom: '5 minutes', valeur: 300 },
  { nom: '10 minutes', valeur: 600 },
  { nom: '1 heure', valeur: 3600 },
  { nom: '6 heures', valeur: 21600 },
  { nom: '1 jour', valeur: 86400 },
  { nom: '1 semaine', valeur: 604800 },
];

function historique(ctx, id) {
  const d = ctx.store.sanctions.entree(id, { avertissements: [], sanctions: [] });
  d.avertissements ||= [];
  d.sanctions ||= [];
  return d;
}

/** Verifie qu'un modo a le droit d'agir sur une cible. */
function peutAgir(auteur, cible, moi) {
  if (cible.id === auteur.id) return 'Tu ne peux pas te sanctionner toi-même.';
  if (cible.id === moi.id) return 'Je ne vais pas me sanctionner moi-même.';
  if (cible.id === cible.guild.ownerId) return 'C\'est le propriétaire du serveur.';
  if (auteur.id !== cible.guild.ownerId && cible.roles.highest.position >= auteur.roles.highest.position) {
    return 'Cette personne a un rôle aussi haut ou plus haut que le tien.';
  }
  if (cible.roles.highest.position >= moi.roles.highest.position) {
    return 'Son rôle est plus haut que le mien — je ne peux rien faire. Remonte mon rôle dans la hiérarchie.';
  }
  return null;
}

/** Previent la personne, sans jamais faire echouer la sanction si les MP sont fermes. */
async function prevenir(cible, { titre, texte, couleur }) {
  return cible.send({ embeds: [embed({ titre, texte, couleur })] })
    .then(() => true)
    .catch(() => false);
}

async function journaliser(ctx, { titre, cible, moderateur, motif, extra = [], couleur = 'attention' }) {
  ctx.log.discord('moderation', embed({
    titre,
    texte: `**${cible.user.tag}** — ${cible}`,
    champs: [
      { name: 'Modérateur', value: `${moderateur}`, inline: true },
      { name: 'Identifiant', value: `\`${cible.id}\``, inline: true },
      ...extra,
      { name: 'Motif', value: couper(motif || 'Non précisé', 1000) },
    ],
    couleur,
    horodatage: true,
  }));
}

module.exports = {
  id: 'moderation',

  commandes: [
    new SlashCommandBuilder()
      .setName('avertir')
      .setDescription('Donne un avertissement à un membre.')
      .setDefaultMemberPermissions(P.ModerateMembers)
      .setDMPermission(false)
      .addUserOption((o) => o.setName('membre').setDescription('Qui.').setRequired(true))
      .addStringOption((o) => o.setName('motif').setDescription('Pourquoi.').setRequired(true).setMaxLength(500)),

    new SlashCommandBuilder()
      .setName('historique')
      .setDescription('Les avertissements et sanctions d\'un membre.')
      .setDefaultMemberPermissions(P.ModerateMembers)
      .setDMPermission(false)
      .addUserOption((o) => o.setName('membre').setDescription('Qui.').setRequired(true)),

    new SlashCommandBuilder()
      .setName('muet')
      .setDescription('Réduit un membre au silence pour une durée donnée.')
      .setDefaultMemberPermissions(P.ModerateMembers)
      .setDMPermission(false)
      .addUserOption((o) => o.setName('membre').setDescription('Qui.').setRequired(true))
      .addIntegerOption((o) => o
        .setName('duree').setDescription('Combien de temps.').setRequired(true)
        .addChoices(...DUREES.map((d) => ({ name: d.nom, value: d.valeur }))))
      .addStringOption((o) => o.setName('motif').setDescription('Pourquoi.').setMaxLength(500)),

    new SlashCommandBuilder()
      .setName('demuet')
      .setDescription('Rend la parole à un membre.')
      .setDefaultMemberPermissions(P.ModerateMembers)
      .setDMPermission(false)
      .addUserOption((o) => o.setName('membre').setDescription('Qui.').setRequired(true)),

    new SlashCommandBuilder()
      .setName('expulser')
      .setDescription('Expulse un membre. Il peut revenir avec une nouvelle invitation.')
      .setDefaultMemberPermissions(P.KickMembers)
      .setDMPermission(false)
      .addUserOption((o) => o.setName('membre').setDescription('Qui.').setRequired(true))
      .addStringOption((o) => o.setName('motif').setDescription('Pourquoi.').setRequired(true).setMaxLength(500)),

    new SlashCommandBuilder()
      .setName('bannir')
      .setDescription('Bannit un membre définitivement.')
      .setDefaultMemberPermissions(P.BanMembers)
      .setDMPermission(false)
      .addUserOption((o) => o.setName('membre').setDescription('Qui.').setRequired(true))
      .addStringOption((o) => o.setName('motif').setDescription('Pourquoi.').setRequired(true).setMaxLength(500))
      .addIntegerOption((o) => o
        .setName('supprimer')
        .setDescription('Supprimer ses messages récents ?')
        .addChoices(
          { name: 'Non', value: 0 },
          { name: 'Dernières 24 h', value: 1 },
          { name: 'Derniers 7 jours', value: 7 },
        )),

    new SlashCommandBuilder()
      .setName('purger')
      .setDescription('Supprime des messages récents dans ce salon.')
      .setDefaultMemberPermissions(P.ManageMessages)
      .setDMPermission(false)
      .addIntegerOption((o) => o
        .setName('nombre').setDescription('Combien (1 à 100).')
        .setRequired(true).setMinValue(1).setMaxValue(100))
      .addUserOption((o) => o.setName('membre').setDescription('Ne supprimer que ses messages.')),
  ],

  async commande(interaction, ctx) {
    switch (interaction.commandName) {
      case 'avertir': return this.avertir(interaction, ctx);
      case 'historique': return this.historique(interaction, ctx);
      case 'muet': return this.muet(interaction, ctx);
      case 'demuet': return this.demuet(interaction, ctx);
      case 'expulser': return this.expulser(interaction, ctx);
      case 'bannir': return this.bannir(interaction, ctx);
      case 'purger': return this.purger(interaction, ctx);
    }
  },

  async recuperer(interaction) {
    const utilisateur = interaction.options.getUser('membre');
    const cible = await interaction.guild.members.fetch(utilisateur.id).catch(() => null);
    if (!cible) {
      await interaction.reply({ flags: MessageFlags.Ephemeral, embeds: [erreur('Ce membre n\'est pas sur le serveur.')] });
      return null;
    }
    const moi = await interaction.guild.members.fetchMe();
    const probleme = peutAgir(interaction.member, cible, moi);
    if (probleme) {
      await interaction.reply({ flags: MessageFlags.Ephemeral, embeds: [erreur(probleme)] });
      return null;
    }
    return cible;
  },

  async avertir(interaction, ctx) {
    const cible = await this.recuperer(interaction);
    if (!cible) return;

    const motif = interaction.options.getString('motif');
    const h = historique(ctx, cible.id);
    h.avertissements.push({ motif, par: interaction.user.id, date: Date.now() });
    ctx.store.sanctions.marquer();

    const total = h.avertissements.length;
    const recu = await prevenir(cible, {
      titre: `⚠️ Avertissement sur ${interaction.guild.name}`,
      texte: `**Motif :** ${motif}\n\nC'est ton **${total}${total === 1 ? 'er' : 'e'}** avertissement.\n\n`
        + 'Si tu penses que c\'est une erreur, ouvre un ticket dans le salon de support — '
        + 'c\'est fait pour, et ça sera lu.',
      couleur: 'attention',
    });

    await interaction.reply({
      embeds: [alerte(`${cible} a été averti. C'est son **${total}${total === 1 ? 'er' : 'e'}** avertissement.`
        + (recu ? '' : '\n\n*Ses messages privés sont fermés : il n\'a pas reçu la notification.*')
        + (total >= 3 ? '\n\n⚠️ **Trois avertissements ou plus** — une sanction plus ferme se justifie.' : ''))],
    });

    await journaliser(ctx, {
      titre: '⚠️ Avertissement',
      cible, moderateur: interaction.user, motif,
      extra: [{ name: 'Total', value: `${total} avertissement(s)`, inline: true }],
    });
  },

  async historique(interaction, ctx) {
    const utilisateur = interaction.options.getUser('membre');
    const h = historique(ctx, utilisateur.id);

    const format = (liste, vide) => (liste.length
      ? couper(liste.slice(-10).reverse().map((a) => `• ${relatif(a.date)} — <@${a.par}> : ${a.motif}`).join('\n'))
      : vide);

    await interaction.reply({
      flags: MessageFlags.Ephemeral,
      embeds: [embed({
        titre: `Historique — ${utilisateur.tag}`,
        champs: [
          { name: `⚠️ Avertissements (${h.avertissements.length})`, value: format(h.avertissements, 'Aucun.') },
          { name: `🔨 Sanctions (${h.sanctions.length})`, value: format(h.sanctions, 'Aucune.') },
        ],
        couleur: h.avertissements.length >= 3 ? 'danger' : 'info',
        vignette: utilisateur.displayAvatarURL(),
      })],
    });
  },

  async muet(interaction, ctx) {
    const cible = await this.recuperer(interaction);
    if (!cible) return;

    const secondes = interaction.options.getInteger('duree');
    const motif = interaction.options.getString('motif') || 'Non précisé';
    const libelle = DUREES.find((d) => d.valeur === secondes)?.nom || `${secondes} s`;

    try {
      await cible.timeout(secondes * 1000, `${motif} — par ${interaction.user.tag}`);
    } catch (err) {
      return interaction.reply({ flags: MessageFlags.Ephemeral, embeds: [erreur(`Échec : ${err.message}`)] });
    }

    const h = historique(ctx, cible.id);
    h.sanctions.push({ type: 'muet', motif: `${libelle} — ${motif}`, par: interaction.user.id, date: Date.now() });
    ctx.store.sanctions.marquer();

    await prevenir(cible, {
      titre: `🔇 Tu es réduit au silence sur ${interaction.guild.name}`,
      texte: `**Durée :** ${libelle}\n**Motif :** ${motif}\n\n`
        + 'Tu retrouveras la parole automatiquement à la fin du délai.',
      couleur: 'attention',
    });

    await interaction.reply({ embeds: [alerte(`${cible} est réduit au silence pour **${libelle}**.`)] });
    await journaliser(ctx, {
      titre: '🔇 Silence',
      cible, moderateur: interaction.user, motif,
      extra: [{ name: 'Durée', value: libelle, inline: true }],
    });
  },

  async demuet(interaction, ctx) {
    const cible = await this.recuperer(interaction);
    if (!cible) return;

    await cible.timeout(null, `Levée par ${interaction.user.tag}`).catch(() => {});
    await interaction.reply({ embeds: [ok(`${cible} retrouve la parole.`)] });
    await journaliser(ctx, {
      titre: '🔊 Silence levé', cible, moderateur: interaction.user,
      motif: 'Levée manuelle', couleur: 'succes',
    });
  },

  async expulser(interaction, ctx) {
    const cible = await this.recuperer(interaction);
    if (!cible) return;
    const motif = interaction.options.getString('motif');

    await prevenir(cible, {
      titre: `👢 Tu as été expulsé de ${interaction.guild.name}`,
      texte: `**Motif :** ${motif}\n\nTu peux revenir avec une nouvelle invitation.`,
      couleur: 'danger',
    });

    try {
      await cible.kick(`${motif} — par ${interaction.user.tag}`);
    } catch (err) {
      return interaction.reply({ flags: MessageFlags.Ephemeral, embeds: [erreur(`Échec : ${err.message}`)] });
    }

    const h = historique(ctx, cible.id);
    h.sanctions.push({ type: 'expulsion', motif, par: interaction.user.id, date: Date.now() });
    ctx.store.sanctions.marquer();

    await interaction.reply({ embeds: [alerte(`**${cible.user.tag}** a été expulsé.`)] });
    await journaliser(ctx, { titre: '👢 Expulsion', cible, moderateur: interaction.user, motif, couleur: 'danger' });
  },

  async bannir(interaction, ctx) {
    const cible = await this.recuperer(interaction);
    if (!cible) return;

    const motif = interaction.options.getString('motif');
    const jours = interaction.options.getInteger('supprimer') || 0;

    await prevenir(cible, {
      titre: `🔨 Tu as été banni de ${interaction.guild.name}`,
      texte: `**Motif :** ${motif}\n\nCette décision est définitive.`,
      couleur: 'danger',
    });

    try {
      await cible.ban({ reason: `${motif} — par ${interaction.user.tag}`, deleteMessageSeconds: jours * 86400 });
    } catch (err) {
      return interaction.reply({ flags: MessageFlags.Ephemeral, embeds: [erreur(`Échec : ${err.message}`)] });
    }

    const h = historique(ctx, cible.id);
    h.sanctions.push({ type: 'bannissement', motif, par: interaction.user.id, date: Date.now() });
    ctx.store.sanctions.marquer();
    ctx.store.sanctions.sauver();

    await interaction.reply({ embeds: [alerte(`**${cible.user.tag}** a été banni.`)] });
    await journaliser(ctx, {
      titre: '🔨 Bannissement',
      cible, moderateur: interaction.user, motif, couleur: 'danger',
      extra: jours ? [{ name: 'Messages supprimés', value: `${jours} jour(s)`, inline: true }] : [],
    });
  },

  async purger(interaction, ctx) {
    const nombreDemande = interaction.options.getInteger('nombre');
    const membre = interaction.options.getUser('membre');

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const messages = await interaction.channel.messages.fetch({ limit: 100 }).catch(() => null);
    if (!messages) return interaction.editReply({ embeds: [erreur('Lecture des messages impossible.')] });

    // Discord refuse de supprimer en masse au-dela de 14 jours.
    const limite = Date.now() - 13.5 * 86400000;
    let cibles = messages.filter((m) => m.createdTimestamp > limite);
    if (membre) cibles = cibles.filter((m) => m.author.id === membre.id);

    const aSupprimer = [...cibles.values()].slice(0, nombreDemande);
    if (!aSupprimer.length) {
      return interaction.editReply({ embeds: [erreur('Rien à supprimer (les messages de plus de 14 jours ne peuvent pas l\'être en masse).')] });
    }

    const supprimes = await interaction.channel.bulkDelete(aSupprimer, true).catch(() => null);
    if (!supprimes) return interaction.editReply({ embeds: [erreur('Suppression refusée par Discord.')] });

    await interaction.editReply({
      embeds: [ok(`**${supprimes.size}** message(s) supprimé(s)${membre ? ` de ${membre}` : ''}.`)],
    });

    ctx.log.discord('moderation', embed({
      titre: '🧹 Purge',
      texte: `${interaction.user} a supprimé **${supprimes.size}** messages dans ${interaction.channel}`
        + (membre ? `\nCiblait : ${membre}` : ''),
      couleur: 'attention',
      horodatage: true,
    }));
  },
};
