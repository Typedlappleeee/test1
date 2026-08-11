'use strict';

/**
 * Les salons vocaux temporaires.
 *
 * On se connecte au salon « ➕ Créer un salon », le bot fabrique un vocal rien
 * qu'a soi et y deplace la personne. Le salon disparait quand il se vide.
 *
 * Pourquoi c'est important pour un serveur qui demarre : une liste de six
 * vocaux vides donne l'impression d'un serveur mort, et deux personnes qui
 * veulent parler tranquillement n'ont nulle part ou aller sans squatter le
 * general. Avec ce systeme, la liste des vocaux affiche exactement les
 * conversations en cours — jamais plus, jamais moins. Un serveur ou l'on voit
 * « 🔊 Salon de Marie · 3 » donne envie d'entrer ; « Vocal 4 · vide » non.
 *
 * Le proprietaire recoit un petit panneau pour renommer, limiter, verrouiller.
 * Il n'a PAS la permission Discord « Gerer le salon » : tout passe par les
 * boutons, sinon il pourrait deplacer son salon ailleurs dans le serveur.
 */

const {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, MessageFlags, Events,
  PermissionFlagsBits: P, ModalBuilder, TextInputBuilder, TextInputStyle,
} = require('discord.js');

const plan = require('../plan');
const { embed, ok, erreur } = require('../core/theme');

const CFG = plan.REGLAGES.vocauxTemporaires;

function base(ctx) {
  const d = ctx.store.config.d;
  d.vocauxTemporaires ||= {}; // salonId → { proprietaire, cree }
  return d.vocauxTemporaires;
}

function panneauControle() {
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('vocaux:renommer').setLabel('Renommer').setEmoji('✏️').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('vocaux:limite').setLabel('Nombre de places').setEmoji('👥').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('vocaux:verrou').setLabel('Verrouiller').setEmoji('🔒').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('vocaux:ouvrir').setLabel('Déverrouiller').setEmoji('🔓').setStyle(ButtonStyle.Secondary),
    ),
  ];
}

module.exports = {
  id: 'vocaux',

  async init(ctx) {
    // Au demarrage, on nettoie les vocaux temporaires laisses vides par un
    // redemarrage du bot — sinon ils s'accumulent a chaque relance.
    const guilde = ctx.client.guilds.cache.get(ctx.config.guildId);
    if (!guilde) return;

    const suivis = base(ctx);
    for (const id of Object.keys(suivis)) {
      const salon = guilde.channels.cache.get(id);
      if (!salon) {
        delete suivis[id];
        continue;
      }
      if (salon.members.size === 0) {
        await salon.delete('Vocal temporaire vide au démarrage').catch(() => {});
        delete suivis[id];
      }
    }
    ctx.store.config.marquer();
  },

  async composant(interaction, ctx) {
    const [, action] = interaction.customId.split(':');
    const salon = interaction.member.voice?.channel;
    const suivis = base(ctx);

    if (action === 'modalRenommer') return this.appliquerNom(interaction, ctx);
    if (action === 'modalLimite') return this.appliquerLimite(interaction, ctx);

    if (!salon || !suivis[salon.id]) {
      return interaction.reply({
        flags: MessageFlags.Ephemeral,
        embeds: [erreur('Tu dois être dans ton propre salon temporaire pour utiliser ces boutons.')],
      });
    }
    if (suivis[salon.id].proprietaire !== interaction.user.id) {
      return interaction.reply({
        flags: MessageFlags.Ephemeral,
        embeds: [erreur('Ce salon n\'est pas le tien.')],
      });
    }

    switch (action) {
      case 'renommer': {
        const modal = new ModalBuilder()
          .setCustomId('vocaux:modalRenommer')
          .setTitle('Renommer le salon')
          .addComponents(new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId('nom').setLabel('Nouveau nom').setStyle(TextInputStyle.Short)
              .setMaxLength(40).setRequired(true).setValue(salon.name),
          ));
        return interaction.showModal(modal);
      }

      case 'limite': {
        const modal = new ModalBuilder()
          .setCustomId('vocaux:modalLimite')
          .setTitle('Nombre de places')
          .addComponents(new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId('limite').setLabel('Combien de personnes ? (0 = illimité)')
              .setStyle(TextInputStyle.Short).setMaxLength(2).setRequired(true)
              .setValue(String(salon.userLimit || 0)),
          ));
        return interaction.showModal(modal);
      }

      case 'verrou': {
        await salon.permissionOverwrites.edit(interaction.guild.roles.everyone, { Connect: false })
          .catch(() => {});
        return interaction.reply({
          flags: MessageFlags.Ephemeral,
          embeds: [ok('Salon verrouillé. Seules les personnes déjà dedans peuvent rester.')],
        });
      }

      case 'ouvrir': {
        await salon.permissionOverwrites.edit(interaction.guild.roles.everyone, { Connect: null })
          .catch(() => {});
        return interaction.reply({ flags: MessageFlags.Ephemeral, embeds: [ok('Salon rouvert.')] });
      }
    }
  },

  async appliquerNom(interaction, ctx) {
    const salon = interaction.member.voice?.channel;
    const suivis = base(ctx);
    if (!salon || suivis[salon.id]?.proprietaire !== interaction.user.id) {
      return interaction.reply({ flags: MessageFlags.Ephemeral, embeds: [erreur('Ce salon n\'est plus le tien.')] });
    }

    const nom = interaction.fields.getTextInputValue('nom').slice(0, 40);
    // Discord limite a 2 renommages par 10 min et par salon : on previent.
    await salon.setName(nom, 'Renommage par le propriétaire').catch(() => {});
    await interaction.reply({
      flags: MessageFlags.Ephemeral,
      embeds: [ok(`Salon renommé en **${nom}**.\n\n`
        + '*Discord n\'autorise que 2 renommages toutes les 10 minutes : si le nom '
        + 'n\'a pas changé, réessaie dans quelques minutes.*')],
    });
  },

  async appliquerLimite(interaction, ctx) {
    const salon = interaction.member.voice?.channel;
    const suivis = base(ctx);
    if (!salon || suivis[salon.id]?.proprietaire !== interaction.user.id) {
      return interaction.reply({ flags: MessageFlags.Ephemeral, embeds: [erreur('Ce salon n\'est plus le tien.')] });
    }

    const brut = parseInt(interaction.fields.getTextInputValue('limite'), 10);
    if (Number.isNaN(brut) || brut < 0 || brut > 99) {
      return interaction.reply({ flags: MessageFlags.Ephemeral, embeds: [erreur('Donne un nombre entre 0 et 99.')] });
    }

    await salon.setUserLimit(brut, 'Limite modifiée par le propriétaire').catch(() => {});
    await interaction.reply({
      flags: MessageFlags.Ephemeral,
      embeds: [ok(brut === 0 ? 'Salon illimité.' : `Salon limité à **${brut}** personnes.`)],
    });
  },

  evenements: {
    async [Events.VoiceStateUpdate](ctx, avant, apres) {
      const suivis = base(ctx);
      const idHub = ctx.store.config.d.salons?.hubVocal;

      // ── Arrivee dans le hub : on cree son salon ────────────────────────────
      if (idHub && apres.channelId === idHub && apres.member) {
        const membre = apres.member;
        const hub = apres.channel;

        const nom = CFG.modele.replace('{pseudo}', membre.displayName).slice(0, 100);

        try {
          const salon = await apres.guild.channels.create({
            name: nom,
            type: ChannelType.GuildVoice,
            parent: hub.parentId,
            userLimit: CFG.limiteParDefaut,
            reason: `Vocal temporaire de ${membre.user.tag}`,
            permissionOverwrites: [
              ...hub.permissionOverwrites.cache.map((o) => ({
                id: o.id, allow: o.allow.bitfield, deny: o.deny.bitfield, type: o.type,
              })),
              {
                id: membre.id,
                allow: [P.Connect, P.Speak, P.Stream, P.ViewChannel, P.MuteMembers, P.MoveMembers],
              },
            ],
          });

          suivis[salon.id] = { proprietaire: membre.id, cree: Date.now() };
          ctx.store.config.marquer();

          await membre.voice.setChannel(salon, 'Vocal temporaire').catch(() => {});

          // Le panneau de controle, dans le chat integre au salon vocal.
          await salon.send({
            content: `${membre}`,
            embeds: [embed({
              titre: '🔊 Ton salon',
              texte: 'Il est à toi, et il disparaîtra tout seul quand tout le monde sera parti.\n\n'
                + 'Tu peux le renommer, limiter le nombre de places, ou le verrouiller pour '
                + 'que personne d\'autre n\'entre.',
              couleur: 'principale',
            })],
            components: panneauControle(),
          }).catch(() => {});
        } catch (err) {
          ctx.log.error('Creation d\'un vocal temporaire', err);
        }
      }

      // ── Depart : si le salon temporaire est vide, on le supprime ───────────
      const quitte = avant.channelId;
      if (quitte && suivis[quitte] && quitte !== apres.channelId) {
        const salon = avant.guild.channels.cache.get(quitte);
        if (salon && salon.members.filter((m) => !m.user.bot).size === 0) {
          await salon.delete('Vocal temporaire vide').catch(() => {});
          delete suivis[quitte];
          ctx.store.config.marquer();
        }
      }
    },
  },
};
