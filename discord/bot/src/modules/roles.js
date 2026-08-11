'use strict';

/**
 * Les roles auto-attribuables.
 *
 * Deux menus : les notifications (pour qui veut etre ping) et les centres
 * d'interet (cosmetiques + utiles pour organiser des sessions).
 *
 * Pourquoi des menus deroulants et pas des reactions : une reaction ne dit pas
 * ce qu'elle donne, se declenche par erreur, et laisse un role colle a un
 * membre qui a juste retire son emoji au mauvais moment. Un menu affiche le nom
 * ET la description de chaque role, et se corrige d'un clic.
 *
 * Regle importante : ces roles ne donnent AUCUNE permission. Un role
 * auto-attribuable qui ouvre un salon est une porte ouverte a n'importe qui.
 */

const {
  ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
  MessageFlags,
} = require('discord.js');

const plan = require('../plan');
const { embed, ok } = require('../core/theme');

/** Construit un menu a partir des roles marques `menu: <nom>` dans le plan. */
function construireMenu(nomMenu, R, placeholder) {
  const defs = plan.rolesDeMenu(nomMenu).filter((d) => R[d.cle]);
  if (!defs.length) return null;

  const menu = new StringSelectMenuBuilder()
    .setCustomId(`roles:menu:${nomMenu}`)
    .setPlaceholder(placeholder)
    .setMinValues(0)
    .setMaxValues(defs.length)
    .addOptions(defs.map((d) => {
      const opt = new StringSelectMenuOptionBuilder()
        .setValue(d.cle)
        .setLabel(d.nom.replace(/^\p{Emoji_Presentation}️?\s*/u, '').trim() || d.nom);
      if (d.description) opt.setDescription(d.description);
      const emoji = d.nom.match(/^(\p{Emoji_Presentation}|\p{Extended_Pictographic})/u)?.[0];
      if (emoji) opt.setEmoji(emoji);
      return opt;
    }));

  return new ActionRowBuilder().addComponents(menu);
}

module.exports = {
  id: 'roles',

  async panneau(ctx) {
    const R = ctx.store.config.d.roles || {};
    const lignes = [
      construireMenu('notifications', R, 'Ce pour quoi tu veux être prévenu'),
      construireMenu('interets', R, 'Ce qui t\'intéresse'),
    ].filter(Boolean);

    if (!lignes.length) return null;

    return {
      salon: 'roles',
      cle: 'roles',
      contenu: {
        embeds: [embed({
          titre: 'Choisis tes rôles',
          texte:
            '**📢 Notifications** — décide de ce pour quoi tu acceptes d\'être mentionné. '
            + 'Rien de coché = tu n\'es jamais ping, et c\'est un choix valable.\n\n'
            + '**🎨 Centres d\'intérêt** — sert à te trouver quand quelqu\'un lance une session. '
            + 'Ça ne donne accès à aucun salon caché : il n\'y en a pas.\n\n'
            + '*Tu peux tout décocher à tout moment. Aucun de ces rôles n\'est définitif.*',
          couleur: 'principale',
        })],
        components: lignes,
      },
    };
  },

  async composant(interaction, ctx) {
    const [, action, nomMenu] = interaction.customId.split(':');
    if (action !== 'menu') return;

    const R = ctx.store.config.d.roles || {};
    const defs = plan.rolesDeMenu(nomMenu).filter((d) => R[d.cle]);
    const choisis = new Set(interaction.values);

    const ajoutes = [];
    const retires = [];

    for (const d of defs) {
      const id = R[d.cle];
      const possede = interaction.member.roles.cache.has(id);

      if (choisis.has(d.cle) && !possede) {
        await interaction.member.roles.add(id, 'Rôle auto-attribuable').catch(() => {});
        ajoutes.push(d.nom);
      } else if (!choisis.has(d.cle) && possede) {
        await interaction.member.roles.remove(id, 'Rôle auto-attribuable').catch(() => {});
        retires.push(d.nom);
      }
    }

    const parties = [];
    if (ajoutes.length) parties.push(`**Ajouté** : ${ajoutes.join(', ')}`);
    if (retires.length) parties.push(`**Retiré** : ${retires.join(', ')}`);

    await interaction.reply({
      flags: MessageFlags.Ephemeral,
      embeds: [ok(parties.join('\n') || 'Rien n\'a changé.')],
    });
  },
};
