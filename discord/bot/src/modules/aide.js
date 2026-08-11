'use strict';

/**
 * /aide — le mode d'emploi, dans Discord.
 *
 * Un bot dont personne ne connait les commandes ne sert a rien. Celle-ci est la
 * seule chose que tu as besoin de dire aux nouveaux, et elle repond aussi a la
 * question que tout le monde pose : « comment on gagne de l'XP ici ? ».
 */

const { SlashCommandBuilder, MessageFlags, PermissionFlagsBits: P } = require('discord.js');

const plan = require('../plan');
const { embed } = require('../core/theme');

module.exports = {
  id: 'aide',

  commandes: [
    new SlashCommandBuilder()
      .setName('aide')
      .setDescription('Tout ce que le bot sait faire.')
      .setDMPermission(false)
      .addStringOption((o) => o
        .setName('sujet')
        .setDescription('Un sujet en particulier.')
        .addChoices(
          { name: 'Les commandes', value: 'commandes' },
          { name: 'Comment gagner de l\'XP', value: 'xp' },
          { name: 'Les quêtes et les saisons', value: 'saisons' },
          { name: 'Le parrainage', value: 'parrainage' },
          { name: 'Pour le staff', value: 'staff' },
        )),
  ],

  async commande(interaction, ctx) {
    const sujet = interaction.options.getString('sujet') || 'commandes';
    const salons = ctx.store.config.d.salons || {};
    const lien = (cle, secours) => (salons[cle] ? `<#${salons[cle]}>` : secours);
    const cfg = plan.REGLAGES;

    const pages = {
      commandes: embed({
        titre: '🤖 Les commandes',
        texte: 'Tape `/` dans n\'importe quel salon pour les voir toutes.',
        champs: [
          {
            name: '📈 Progression',
            value: '`/niveau` — ton niveau et ta progression\n'
              + '`/classement` — le tableau de la saison\n'
              + '`/quetes` — tes trois objectifs du jour\n'
              + '`/saison info` — où en est la saison',
          },
          {
            name: '🤝 Communauté',
            value: '`/parrainage` — ton lien d\'invitation et ton score\n'
              + '`/suggestion` — proposer une idée pour le serveur\n'
              + '`/ticket fermer` — fermer ton ticket ouvert',
          },
          {
            name: '🔊 Vocal',
            value: `Connecte-toi à **➕ Créer un salon** : le bot te fabrique un vocal `
              + 'rien qu\'à toi, que tu peux renommer, limiter ou verrouiller.',
          },
          { name: '❓ Autre', value: '`/aide xp` · `/aide saisons` · `/aide parrainage`' },
        ],
        couleur: 'principale',
      }),

      xp: embed({
        titre: '📈 Comment on gagne de l\'XP ici',
        texte: 'Ce serveur ne récompense pas le volume. Écrire « gm » cinquante fois '
          + 'ne rapporte **rien**. Voilà les règles exactes, pour que ce soit clair :',
        champs: [
          {
            name: 'Ce qui rapporte',
            value: `• Un message d'au moins **${cfg.niveaux.longueurMin} caractères** utiles : `
              + `${cfg.niveaux.xpMin}–${cfg.niveaux.xpMax} XP\n`
              + `• Dans ${lien('entraide', '#entraide')} ou ${lien('vitrine', '#vitrine')} : **×3**\n`
              + `• Dans ${lien('presentations', '#présentations')} : **×2**\n`
              + `• Quand quelqu'un réagit à ton message : +${cfg.niveaux.xpParReaction} XP\n`
              + `• En vocal, à deux minimum : ${cfg.niveaux.xpVocalParMinute} XP par minute\n`
              + '• Les quêtes du jour : 50 à 150 XP chacune',
          },
          {
            name: 'Ce qui ne rapporte rien',
            value: `• Moins de ${cfg.niveaux.longueurMin} caractères\n`
              + '• Le même message deux fois de suite\n'
              + `• Plus d'un gain par **${cfg.niveaux.delaiSecondes} secondes**\n`
              + `• Au-delà de **${cfg.niveaux.plafondQuotidien} XP** par jour\n`
              + `• ${lien('memes', '#memes')} — aucun XP, exprès : c'est le salon où on s'amuse\n`
              + '• Être seul dans un vocal',
          },
          {
            name: 'Les paliers',
            value: plan.rolesDeProgression().reverse()
              .map((r) => `**${r.nom}** — niveau ${r.niveau}`).join('\n'),
          },
        ],
        couleur: 'info',
      }),

      saisons: embed({
        titre: '🎯 Les quêtes et les saisons',
        champs: [
          {
            name: 'Les quêtes',
            value: 'Trois objectifs par jour, **différents pour chacun**, tirés au sort '
              + 'chaque nuit. `/quetes` pour voir les tiens.\n\n'
              + 'Les finir tous les trois fait monter ta **série**. Chaque jour de série '
              + 'ajoute un bonus d\'XP, et la série ne casse qu\'après **deux** jours '
              + 'manqués — un week-end sans Discord ne te punit pas.',
          },
          {
            name: 'Les saisons',
            value: `Le classement se remet à zéro toutes les **${cfg.saison.dureeJours} jours**.\n\n`
              + `À la fin, les **${cfg.saison.recompenseTop} premiers** reçoivent un rôle permanent `
              + '(« 🏅 Top 10 · Saison 2 ») que plus personne ne pourra jamais obtenir ensuite.\n\n'
              + '**Pourquoi remettre à zéro ?** Sans ça, les premiers arrivés restent en tête '
              + 'pour toujours et plus personne n\'essaie. Là, si tu arrives aujourd\'hui, '
              + 'tu as les mêmes chances que quelqu\'un présent depuis le début.',
          },
          { name: 'Ce qui n\'est jamais effacé', value: 'Ton **XP total** et tes rôles de saison. Seul le classement repart de zéro.' },
        ],
        couleur: 'principale',
      }),

      parrainage: embed({
        titre: '🤝 Le parrainage',
        texte: `\`/parrainage\` te donne un lien personnel. Le bot sait qui arrive par quel lien.`,
        champs: [
          {
            name: 'Une invitation « validée », c\'est quoi',
            value: `• Un compte Discord de plus de **${cfg.parrainage.ageCompteMinJours} jours**\n`
              + `• Qui reste plus de **${cfg.parrainage.delaiDepartHeures} heures** sur le serveur\n`
              + '• Et qui n\'est pas un de tes propres comptes\n\n'
              + 'Le reste ne compte pas. C\'est volontairement strict : sinon le classement '
              + 'serait gagné par celui qui poste son lien sur un site d\'échange d\'invitations, '
              + 'et il ne voudrait plus rien dire.',
          },
          { name: 'La récompense', value: `Le rôle 🚀 **Recruteur** à **${cfg.parrainage.seuilRecruteur}** invitations validées.` },
        ],
        couleur: 'principale',
      }),

      staff: embed({
        titre: '🛡️ Les commandes du staff',
        champs: [
          {
            name: 'Modération',
            value: '`/avertir` · `/historique` · `/muet` · `/demuet`\n'
              + '`/expulser` · `/bannir` · `/purger`',
          },
          {
            name: 'Protection',
            value: '`/protection etat` — l\'état du bouclier\n'
              + '`/protection verrouiller` — ferme le serveur en cas d\'attaque\n'
              + '`/protection deverrouiller` — rouvre',
          },
          {
            name: 'Administration',
            value: '`/installer` — construit ou répare tout le serveur\n'
              + '`/installer simulation:true` — montre ce que ça ferait, sans rien toucher\n'
              + '`/panneaux` — re-poste les panneaux\n'
              + '`/config` — ce que le bot a mémorisé\n'
              + '`/saison cloturer` — clôt la saison et récompense le top\n'
              + '`/xp` — ajuste l\'XP de quelqu\'un',
          },
          {
            name: 'La règle du bot',
            value: 'Il ne bannit **jamais** tout seul. Il supprime, met en silence, '
              + 'met en quarantaine et vous alerte. La décision reste humaine.',
          },
        ],
        couleur: 'info',
      }),
    };

    const page = pages[sujet] || pages.commandes;
    if (sujet === 'staff' && !interaction.memberPermissions.has(P.ModerateMembers)) {
      return interaction.reply({ flags: MessageFlags.Ephemeral, embeds: [pages.commandes] });
    }

    await interaction.reply({ flags: MessageFlags.Ephemeral, embeds: [page] });
  },
};
