'use strict';

/**
 * Les tickets.
 *
 * Un bouton dans #support ouvre un salon prive entre le membre et le staff.
 * A la fermeture, la conversation est archivee en texte dans #archives-tickets
 * puis le salon est supprime.
 *
 * Pourquoi ca compte : sans tickets, tout ce qui est sensible — un signalement
 * de harcelement, une contestation de sanction, une candidature — se retrouve
 * soit en public, soit en messages prives a un modo. Le premier cas humilie, le
 * second ne laisse aucune trace et repose sur une seule personne. Un ticket
 * regle les deux : c'est prive, et tout le staff peut suivre.
 *
 * L'archive n'est pas un detail. Le jour ou quelqu'un conteste une decision six
 * mois plus tard, la transcription est la seule chose qui tranche.
 */

const {
  SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType,
  MessageFlags, PermissionFlagsBits: P, AttachmentBuilder,
} = require('discord.js');

const { embed, ok, erreur, alerte, couper } = require('../core/theme');

const MOTIFS = [
  { cle: 'aide', label: 'J\'ai besoin d\'aide', emoji: '🆘', description: 'Une question, un souci sur le serveur.' },
  { cle: 'signalement', label: 'Signaler quelqu\'un', emoji: '🚨', description: 'Un comportement à remonter au staff.' },
  { cle: 'sanction', label: 'Contester une sanction', emoji: '⚖️', description: 'Tu penses qu\'une décision est injuste.' },
  { cle: 'partenariat', label: 'Partenariat / autre', emoji: '🤝', description: 'Collaboration, proposition, candidature.' },
];

function base(ctx) {
  const d = ctx.store.tickets.d;
  d.ouverts ||= {};  // salonId → { membre, motif, ouvertLe }
  d.compteur ||= 0;
  return d;
}

module.exports = {
  id: 'tickets',

  commandes: [
    new SlashCommandBuilder()
      .setName('ticket')
      .setDescription('Gérer le ticket en cours.')
      .setDMPermission(false)
      .addSubcommand((s) => s.setName('fermer').setDescription('Ferme et archive ce ticket.'))
      .addSubcommand((s) => s
        .setName('ajouter')
        .setDescription('Ajoute quelqu\'un à ce ticket.')
        .addUserOption((o) => o.setName('membre').setDescription('Qui.').setRequired(true))),
  ],

  async panneau(ctx) {
    return {
      salon: 'support',
      cle: 'tickets',
      contenu: {
        embeds: [embed({
          titre: '🎫 Parler au staff en privé',
          texte:
            'Ouvre un ticket : ça crée un salon que seuls toi et l\'équipe voyez.\n\n'
            + MOTIFS.map((m) => `${m.emoji} **${m.label}** — ${m.description}`).join('\n')
            + '\n\n*Un seul ticket ouvert à la fois. À la fermeture, la conversation '
            + 'est archivée — ça protège autant le staff que toi.*',
          couleur: 'principale',
        })],
        components: [new ActionRowBuilder().addComponents(
          ...MOTIFS.map((m) => new ButtonBuilder()
            .setCustomId(`tickets:ouvrir:${m.cle}`)
            .setLabel(m.label)
            .setEmoji(m.emoji)
            .setStyle(ButtonStyle.Secondary)),
        )],
      },
    };
  },

  async composant(interaction, ctx) {
    const [, action, arg] = interaction.customId.split(':');
    if (action === 'ouvrir') return this.ouvrir(interaction, ctx, arg);
    if (action === 'fermer') return this.demanderFermeture(interaction, ctx);
    if (action === 'confirmerFermeture') return this.fermer(interaction, ctx);
    if (action === 'annuler') {
      return interaction.update({ embeds: [ok('Fermeture annulée.')], components: [] });
    }
  },

  async commande(interaction, ctx) {
    const sub = interaction.options.getSubcommand();
    const d = base(ctx);

    if (!d.ouverts[interaction.channelId]) {
      return interaction.reply({
        flags: MessageFlags.Ephemeral,
        embeds: [erreur('Cette commande ne fonctionne que dans un salon de ticket.')],
      });
    }

    if (sub === 'fermer') return this.demanderFermeture(interaction, ctx);

    if (sub === 'ajouter') {
      const cible = interaction.options.getUser('membre');
      await interaction.channel.permissionOverwrites.edit(cible.id, {
        ViewChannel: true, SendMessages: true, ReadMessageHistory: true,
      }).catch(() => {});
      return interaction.reply({ embeds: [ok(`${cible} a été ajouté au ticket.`)] });
    }
  },

  async ouvrir(interaction, ctx, cleMotif) {
    const d = base(ctx);
    const motif = MOTIFS.find((m) => m.cle === cleMotif) || MOTIFS[0];

    const dejaOuvert = Object.entries(d.ouverts).find(([, t]) => t.membre === interaction.user.id);
    if (dejaOuvert) {
      return interaction.reply({
        flags: MessageFlags.Ephemeral,
        embeds: [erreur(`Tu as déjà un ticket ouvert : <#${dejaOuvert[0]}>.`)],
      });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const R = ctx.store.config.d.roles || {};
    const idCategorie = ctx.store.config.d.salons?.cat_tickets;

    const overwrites = [
      { id: interaction.guild.roles.everyone.id, deny: [P.ViewChannel] },
      {
        id: interaction.user.id,
        allow: [P.ViewChannel, P.SendMessages, P.ReadMessageHistory, P.AttachFiles, P.EmbedLinks],
      },
    ];
    for (const cle of ['fondateur', 'admin', 'modo']) {
      if (R[cle]) {
        overwrites.push({
          id: R[cle],
          allow: [P.ViewChannel, P.SendMessages, P.ReadMessageHistory, P.AttachFiles, P.ManageMessages],
        });
      }
    }

    d.compteur += 1;
    const numero = String(d.compteur).padStart(4, '0');

    let salon;
    try {
      salon = await interaction.guild.channels.create({
        name: `${motif.emoji}・ticket-${numero}`,
        type: ChannelType.GuildText,
        parent: idCategorie || null,
        topic: `Ticket #${numero} · ${motif.label} · ouvert par ${interaction.user.tag}`,
        permissionOverwrites: overwrites,
        reason: `Ticket ouvert par ${interaction.user.tag}`,
      });
    } catch (err) {
      ctx.log.error('Creation du ticket', err);
      return interaction.editReply({ embeds: [erreur(`Je n'arrive pas à créer le salon : ${err.message}`)] });
    }

    d.ouverts[salon.id] = {
      membre: interaction.user.id,
      motif: motif.cle,
      numero,
      ouvertLe: Date.now(),
    };
    ctx.store.tickets.marquer();

    const mentionStaff = R.modo ? `<@&${R.modo}>` : '';

    await salon.send({
      content: `${interaction.user} ${mentionStaff}`,
      embeds: [embed({
        titre: `${motif.emoji} Ticket #${numero} — ${motif.label}`,
        texte: 'Explique ta demande ici, avec le plus de détails possible : captures, '
          + 'liens, noms, heures. Plus c\'est précis, plus la réponse est rapide.\n\n'
          + 'L\'équipe voit ce salon et va te répondre.',
        couleur: 'principale',
        pied: 'À la fermeture, la conversation sera archivée.',
      })],
      components: [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('tickets:fermer').setLabel('Fermer le ticket').setEmoji('🔒').setStyle(ButtonStyle.Danger),
      )],
    }).catch(() => {});

    await interaction.editReply({ embeds: [ok(`Ton ticket est ouvert : ${salon}`)] });

    ctx.log.discord('moderation', embed({
      titre: '🎫 Ticket ouvert',
      texte: `#${numero} — ${motif.label}\nPar ${interaction.user} dans ${salon}`,
      couleur: 'info',
      horodatage: true,
    }));
  },

  async demanderFermeture(interaction, ctx) {
    await interaction.reply({
      embeds: [alerte('Fermer ce ticket ? La conversation sera archivée, puis le salon supprimé.')],
      components: [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('tickets:confirmerFermeture').setLabel('Oui, fermer').setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('tickets:annuler').setLabel('Annuler').setStyle(ButtonStyle.Secondary),
      )],
    });
  },

  async fermer(interaction, ctx) {
    const d = base(ctx);
    const ticket = d.ouverts[interaction.channelId];
    if (!ticket) {
      return interaction.update({ embeds: [erreur('Ce ticket n\'est plus suivi.')], components: [] });
    }

    await interaction.update({
      embeds: [embed({ texte: '📦 Archivage en cours…', couleur: 'neutre' })],
      components: [],
    });

    // ── La transcription ────────────────────────────────────────────────────
    const lignes = [];
    let avant;
    for (let i = 0; i < 10; i++) { // 1000 messages max, largement suffisant
      const lot = await interaction.channel.messages.fetch({ limit: 100, before: avant }).catch(() => null);
      if (!lot?.size) break;
      for (const [, m] of lot) {
        const horo = new Date(m.createdTimestamp).toISOString().replace('T', ' ').slice(0, 19);
        const texte = m.content || (m.embeds.length ? '[embed]' : '');
        const fichiers = m.attachments.map((a) => a.url).join(' ');
        lignes.push(`[${horo}] ${m.author.tag}: ${texte}${fichiers ? ` ${fichiers}` : ''}`);
      }
      avant = lot.last().id;
      if (lot.size < 100) break;
    }
    lignes.reverse();

    const membre = await ctx.client.users.fetch(ticket.membre).catch(() => null);
    const entete = [
      `TICKET #${ticket.numero}`,
      `Motif      : ${MOTIFS.find((m) => m.cle === ticket.motif)?.label || ticket.motif}`,
      `Ouvert par : ${membre?.tag || ticket.membre}`,
      `Ouvert le  : ${new Date(ticket.ouvertLe).toISOString()}`,
      `Fermé par  : ${interaction.user.tag}`,
      `Fermé le   : ${new Date().toISOString()}`,
      '─'.repeat(60),
      '',
    ].join('\n');

    const fichier = new AttachmentBuilder(
      Buffer.from(entete + lignes.join('\n'), 'utf8'),
      { name: `ticket-${ticket.numero}.txt` },
    );

    const idArchives = ctx.store.config.d.salons?.archivesTickets;
    if (idArchives) {
      const archives = await ctx.client.channels.fetch(idArchives).catch(() => null);
      await archives?.send({
        embeds: [embed({
          titre: `🗃️ Ticket #${ticket.numero} archivé`,
          champs: [
            { name: 'Ouvert par', value: membre ? `${membre}` : ticket.membre, inline: true },
            { name: 'Fermé par', value: `${interaction.user}`, inline: true },
            { name: 'Messages', value: String(lignes.length), inline: true },
          ],
          couleur: 'neutre',
          horodatage: true,
        })],
        files: [fichier],
      }).catch((err) => ctx.log.warn(`Archive du ticket : ${err.message}`));
    }

    // Une copie au membre : il garde une trace de sa propre demande.
    await membre?.send({
      embeds: [embed({
        titre: `Ton ticket #${ticket.numero} a été fermé`,
        texte: 'Voici la transcription, pour que tu en gardes une trace.',
        couleur: 'neutre',
      })],
      files: [new AttachmentBuilder(Buffer.from(entete + lignes.join('\n'), 'utf8'), { name: `ticket-${ticket.numero}.txt` })],
    }).catch(() => { /* MP fermes */ });

    delete d.ouverts[interaction.channelId];
    ctx.store.tickets.marquer();
    ctx.store.tickets.sauver();

    setTimeout(() => interaction.channel.delete('Ticket fermé').catch(() => {}), 3000);
  },
};
