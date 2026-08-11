'use strict';

/**
 * Les suggestions.
 *
 * `/suggestion` publie une idee dans #suggestions avec deux boutons de vote et
 * un compteur en direct. Le staff tranche, et le message est modifie sur place
 * pour afficher la decision et sa raison.
 *
 * Le detail qui change tout : la reponse est OBLIGATOIRE et publique. Un salon
 * de suggestions ou les idees s'empilent sans jamais recevoir de reponse est
 * pire que pas de salon du tout — il prouve a tout le monde que leur avis ne
 * sert a rien. Meme un refus motive vaut mieux que le silence.
 */

const {
  SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags,
  PermissionFlagsBits: P, ModalBuilder, TextInputBuilder, TextInputStyle,
} = require('discord.js');

const { embed, ok, erreur, couper, nombre } = require('../core/theme');

function base(ctx) {
  const d = ctx.store.suggestions.d;
  d.items ||= {};   // messageId → { auteur, texte, pour: [], contre: [], statut, reponse }
  d.compteur ||= 0;
  return d;
}

function boutons(idMessage, pour, contre, close = false) {
  const rangee = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`suggestions:vote:pour:${idMessage}`)
      .setLabel(String(pour)).setEmoji('👍')
      .setStyle(ButtonStyle.Success).setDisabled(close),
    new ButtonBuilder()
      .setCustomId(`suggestions:vote:contre:${idMessage}`)
      .setLabel(String(contre)).setEmoji('👎')
      .setStyle(ButtonStyle.Danger).setDisabled(close),
  );
  if (!close) {
    rangee.addComponents(
      new ButtonBuilder()
        .setCustomId(`suggestions:trancher:${idMessage}`)
        .setLabel('Répondre (staff)').setEmoji('⚖️')
        .setStyle(ButtonStyle.Secondary),
    );
  }
  return [rangee];
}

const STATUTS = {
  ouverte: { nom: 'En discussion', couleur: 'principale', emoji: '💡' },
  acceptee: { nom: 'Acceptée', couleur: 'succes', emoji: '✅' },
  refusee: { nom: 'Refusée', couleur: 'danger', emoji: '❌' },
  plusTard: { nom: 'Plus tard', couleur: 'attention', emoji: '🕒' },
};

module.exports = {
  id: 'suggestions',

  commandes: [
    new SlashCommandBuilder()
      .setName('suggestion')
      .setDescription('Propose une idée pour le serveur.')
      .setDMPermission(false)
      .addStringOption((o) => o
        .setName('idee')
        .setDescription('Ton idée, en une ou deux phrases.')
        .setRequired(true)
        .setMinLength(10)
        .setMaxLength(900)),
  ],

  async commande(interaction, ctx) {
    const texte = interaction.options.getString('idee');
    const idSalon = ctx.store.config.d.salons?.suggestions;

    if (!idSalon) {
      return interaction.reply({
        flags: MessageFlags.Ephemeral,
        embeds: [erreur('Le salon des suggestions n\'existe pas. Un admin doit lancer `/installer`.')],
      });
    }

    const salon = await ctx.client.channels.fetch(idSalon).catch(() => null);
    if (!salon?.isTextBased()) {
      return interaction.reply({ flags: MessageFlags.Ephemeral, embeds: [erreur('Salon des suggestions illisible.')] });
    }

    const d = base(ctx);
    d.compteur += 1;
    const numero = d.compteur;

    const message = await salon.send({
      embeds: [embed({
        auteur: { name: interaction.user.username, iconURL: interaction.user.displayAvatarURL() },
        titre: `💡 Suggestion #${numero}`,
        texte,
        couleur: 'principale',
        pied: 'En discussion · votez avec les boutons',
        horodatage: true,
      })],
    });

    await message.edit({ components: boutons(message.id, 0, 0) }).catch(() => {});

    d.items[message.id] = {
      numero, auteur: interaction.user.id, texte,
      pour: [], contre: [], statut: 'ouverte', salon: salon.id,
    };
    ctx.store.suggestions.marquer();

    await interaction.reply({
      flags: MessageFlags.Ephemeral,
      embeds: [ok(`Ta suggestion **#${numero}** est publiée : ${message.url}`)],
    });

    // Fait avancer la quete « Améliorer le serveur ».
    await ctx.modules.get('quetes')?.avancer(ctx, interaction.member, 'suggestion');
  },

  async composant(interaction, ctx) {
    const parts = interaction.customId.split(':');
    const action = parts[1];

    if (action === 'vote') return this.voter(interaction, ctx, parts[2], parts[3]);
    if (action === 'trancher') return this.ouvrirDecision(interaction, ctx, parts[2]);
    if (action === 'decision') return this.appliquerDecision(interaction, ctx, parts[2], parts[3]);
    if (action === 'motif') {
      return this.finaliser(interaction, ctx, parts[2], parts[3], interaction.fields.getTextInputValue('motif'));
    }
  },

  async voter(interaction, ctx, camp, idMessage) {
    const d = base(ctx);
    const item = d.items[idMessage];
    if (!item) {
      return interaction.reply({ flags: MessageFlags.Ephemeral, embeds: [erreur('Cette suggestion n\'est plus suivie.')] });
    }
    if (item.statut !== 'ouverte') {
      return interaction.reply({ flags: MessageFlags.Ephemeral, embeds: [erreur('Les votes sont clos sur cette suggestion.')] });
    }

    const id = interaction.user.id;
    // Un vote par personne : voter dans l'autre camp change son vote.
    item.pour = item.pour.filter((v) => v !== id);
    item.contre = item.contre.filter((v) => v !== id);

    if (item.dernierVote?.[id] !== camp) {
      item[camp].push(id);
      item.dernierVote ||= {};
      item.dernierVote[id] = camp;
    } else {
      // Recliquer sur le meme bouton retire le vote.
      delete item.dernierVote[id];
    }

    ctx.store.suggestions.marquer();

    await interaction.message.edit({
      components: boutons(idMessage, item.pour.length, item.contre.length),
    }).catch(() => {});

    await interaction.reply({
      flags: MessageFlags.Ephemeral,
      embeds: [ok(item.dernierVote?.[id]
        ? `Vote enregistré : **${camp === 'pour' ? '👍 pour' : '👎 contre'}**.`
        : 'Vote retiré.')],
    });
  },

  async ouvrirDecision(interaction, ctx, idMessage) {
    if (!interaction.memberPermissions.has(P.ManageMessages)) {
      return interaction.reply({
        flags: MessageFlags.Ephemeral,
        embeds: [erreur('Seul le staff peut répondre à une suggestion. Tu peux voter avec 👍 et 👎.')],
      });
    }

    await interaction.reply({
      flags: MessageFlags.Ephemeral,
      embeds: [embed({ titre: 'Ta décision', texte: 'Choisis, puis explique-la — une réponse sans raison ne vaut rien.', couleur: 'info' })],
      components: [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`suggestions:decision:acceptee:${idMessage}`).setLabel('Accepter').setEmoji('✅').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`suggestions:decision:plusTard:${idMessage}`).setLabel('Plus tard').setEmoji('🕒').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`suggestions:decision:refusee:${idMessage}`).setLabel('Refuser').setEmoji('❌').setStyle(ButtonStyle.Danger),
      )],
    });
  },

  async appliquerDecision(interaction, ctx, statut, idMessage) {
    if (interaction.isButton()) {
      const modal = new ModalBuilder()
        .setCustomId(`suggestions:motif:${statut}:${idMessage}`)
        .setTitle(`Suggestion — ${STATUTS[statut].nom}`)
        .addComponents(new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId('motif')
            .setLabel('Pourquoi ? (le membre le lira)')
            .setStyle(TextInputStyle.Paragraph)
            .setRequired(true)
            .setMaxLength(500),
        ));
      return interaction.showModal(modal);
    }
  },

  async finaliser(interaction, ctx, statut, idMessage, motif) {
    const d = base(ctx);
    const item = d.items[idMessage];
    if (!item) return interaction.reply({ flags: MessageFlags.Ephemeral, embeds: [erreur('Suggestion introuvable.')] });

    item.statut = statut;
    item.reponse = motif;
    item.repondPar = interaction.user.id;
    ctx.store.suggestions.marquer();

    const s = STATUTS[statut];
    const salon = await ctx.client.channels.fetch(item.salon).catch(() => null);
    const message = await salon?.messages.fetch(idMessage).catch(() => null);

    if (message) {
      const auteur = await ctx.client.users.fetch(item.auteur).catch(() => null);
      await message.edit({
        embeds: [embed({
          auteur: auteur ? { name: auteur.username, iconURL: auteur.displayAvatarURL() } : undefined,
          titre: `${s.emoji} Suggestion #${item.numero} — ${s.nom}`,
          texte: item.texte,
          champs: [
            { name: 'Votes', value: `👍 ${item.pour.length}  ·  👎 ${item.contre.length}`, inline: true },
            { name: 'Réponse du staff', value: couper(motif, 1000) },
          ],
          couleur: s.couleur,
          pied: `Tranché par ${interaction.user.username}`,
          horodatage: true,
        })],
        components: boutons(idMessage, item.pour.length, item.contre.length, true),
      }).catch(() => {});
    }

    // On previent l'auteur : c'est ce qui donne envie d'en proposer une autre.
    const auteur = await ctx.client.users.fetch(item.auteur).catch(() => null);
    await auteur?.send({
      embeds: [embed({
        titre: `${s.emoji} Ta suggestion #${item.numero} : ${s.nom}`,
        texte: `> ${couper(item.texte, 400)}\n\n**Réponse du staff :**\n${motif}`,
        couleur: s.couleur,
      })],
    }).catch(() => {});

    await interaction.reply({ flags: MessageFlags.Ephemeral, embeds: [ok(`Suggestion #${item.numero} : **${s.nom}**.`)] });
  },
};
