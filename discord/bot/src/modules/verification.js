'use strict';

/**
 * L'entree dans le serveur.
 *
 * Le principe : @everyone ne voit presque rien. Tout le serveur est ouvert par
 * le role ✅ Membre, et ce role s'obtient en passant la verification. Un raid de
 * comptes jetables se retrouve donc devant un seul salon en lecture seule.
 *
 * La verification n'est pas juste un bouton. Un bouton seul est clique par
 * n'importe quel selfbot ; ici il ouvre une question a quatre choix tiree au
 * hasard. Ca n'arretera pas quelqu'un de determine — rien ne l'arrete — mais ca
 * elimine la totalite des bots de spam automatises, qui sont 99 % du probleme.
 *
 * Les comptes trop recents ne sont pas refuses : ils partent en quarantaine, et
 * le staff tranche. Refuser sechement un vrai nouveau parce que son compte a
 * deux jours, c'est perdre un membre pour rien.
 */

const {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, Events,
} = require('discord.js');

const plan = require('../plan');
const { embed, ok, erreur, alerte, relatif } = require('../core/theme');

const JOURS = 24 * 60 * 60 * 1000;

// Les questions de verification. Simples pour un humain, penibles pour un script.
const QUESTIONS = [
  { consigne: 'Clique sur le **fruit**.', bonne: '🍎', leurres: ['🚗', '🔧', '📕'] },
  { consigne: 'Clique sur l\'**animal**.', bonne: '🐶', leurres: ['🌵', '🎸', '🧊'] },
  { consigne: 'Clique sur ce qui **vole**.', bonne: '✈️', leurres: ['🚢', '🚲', '🪑'] },
  { consigne: 'Clique sur la **couleur verte**.', bonne: '🟩', leurres: ['🟥', '🟦', '🟨'] },
  { consigne: 'Clique sur l\'**instrument de musique**.', bonne: '🎻', leurres: ['🍕', '⛺', '🔦'] },
  { consigne: 'Clique sur ce qui se **mange**.', bonne: '🥐', leurres: ['🔩', '🧦', '💡'] },
];

const melanger = (t) => t.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);

module.exports = {
  id: 'verification',

  /** Le panneau poste dans #bienvenue par /installer et /panneaux. */
  async panneau(ctx) {
    const nom = ctx.config.nomCommunaute;
    const salons = ctx.store.config.d.salons || {};
    const lien = (cle, secours) => (salons[cle] ? `<#${salons[cle]}>` : secours);

    return {
      salon: 'bienvenue',
      cle: 'verification',
      contenu: {
        embeds: [embed({
          titre: `Bienvenue sur ${nom}`,
          texte:
            'Le serveur est fermé tant que tu n\'as pas cliqué sur le bouton ci-dessous. '
            + 'C\'est volontaire : ça tient les bots de spam à l\'écart, et ça prend cinq secondes.\n\n'
            + '**Ce qui t\'attend derrière :**\n'
            + `> ${lien('general', '#général')} — la conversation principale\n`
            + `> ${lien('vitrine', '#vitrine')} — ce que les gens fabriquent ici\n`
            + `> ${lien('entraide', '#entraide')} — pose ta question, quelqu\'un saura\n`
            + `> ${lien('quetes', '#quêtes-du-jour')} — trois objectifs par jour, et un classement qui se remet à zéro chaque saison\n\n`
            + `**Avant de cliquer**, lis ${lien('reglement', '#règlement')}. Il fait dix lignes.`,
          couleur: 'principale',
          pied: 'En te vérifiant, tu confirmes avoir lu le règlement.',
        })],
        components: [new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId('verification:commencer')
            .setLabel('Je vérifie et j\'entre')
            .setEmoji('🔓')
            .setStyle(ButtonStyle.Success),
        )],
      },
    };
  },

  async composant(interaction, ctx) {
    const [, action, attendu] = interaction.customId.split(':');

    if (action === 'commencer') return this.poserQuestion(interaction, ctx);
    if (action === 'reponse') return this.verifierReponse(interaction, ctx, attendu);
  },

  /** Etape 1 : le membre clique, on lui pose une question a quatre choix. */
  async poserQuestion(interaction, ctx) {
    const R = ctx.store.config.d.roles || {};

    if (R.membre && interaction.member.roles.cache.has(R.membre)) {
      return interaction.reply({
        flags: MessageFlags.Ephemeral,
        embeds: [ok('Tu es déjà vérifié — le serveur est ouvert pour toi.')],
      });
    }

    const q = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)];
    const choix = melanger([q.bonne, ...q.leurres]);

    await interaction.reply({
      flags: MessageFlags.Ephemeral,
      embeds: [embed({
        titre: 'Une seule question',
        texte: q.consigne,
        couleur: 'info',
        pied: 'Si tu te trompes, tu peux recommencer.',
      })],
      components: [new ActionRowBuilder().addComponents(
        ...choix.map((emoji) => new ButtonBuilder()
          .setCustomId(`verification:reponse:${emoji === q.bonne ? 'ok' : 'non'}`)
          .setEmoji(emoji)
          .setStyle(emoji === q.bonne ? ButtonStyle.Secondary : ButtonStyle.Secondary)),
      )],
    });
  },

  /** Etape 2 : bonne reponse → role Membre, sauf compte trop recent. */
  async verifierReponse(interaction, ctx, attendu) {
    if (attendu !== 'ok') {
      return interaction.update({
        embeds: [erreur('Ce n\'était pas la bonne. Reclique sur **Je vérifie et j\'entre** pour réessayer.')],
        components: [],
      });
    }

    const R = ctx.store.config.d.roles || {};
    if (!R.membre) {
      return interaction.update({
        embeds: [erreur('Le rôle Membre n\'existe pas encore. Un admin doit lancer `/installer`.')],
        components: [],
      });
    }

    const membre = interaction.member;
    const ageCompte = Date.now() - membre.user.createdTimestamp;
    const seuil = plan.REGLAGES.protection.ageCompteSuspectJours * JOURS;

    // ── Compte tres recent : quarantaine, pas refus ────────────────────────
    if (ageCompte < seuil && R.quarantaine) {
      await membre.roles.add(R.quarantaine, 'Compte récent — vérification manuelle').catch(() => {});

      ctx.log.alerte('Compte récent mis en quarantaine',
        `${membre} (\`${membre.user.tag}\`) a passé la vérification, mais son compte a été créé ${relatif(membre.user.createdAt)}.`,
        [
          { name: 'Identifiant', value: `\`${membre.id}\``, inline: true },
          { name: 'Compte créé', value: relatif(membre.user.createdAt), inline: true },
          { name: 'Que faire', value: 'S\'il est légitime : retire-lui 🔎 Quarantaine et donne-lui ✅ Membre.' },
        ]);

      return interaction.update({
        embeds: [alerte(
          'Ton compte Discord est très récent, donc il passe par une vérification humaine — '
          + 'c\'est automatique, ce n\'est pas contre toi.\n\n'
          + 'Un modérateur va regarder et t\'ouvrir le serveur. En attendant tu as accès à un salon pour lui parler.',
        )],
        components: [],
      });
    }

    // ── Cas normal ─────────────────────────────────────────────────────────
    try {
      await membre.roles.add(R.membre, 'Vérification réussie');
    } catch (err) {
      ctx.log.error(`Impossible de donner le role Membre a ${membre.user.tag}`, err);
      return interaction.update({
        embeds: [erreur('Je n\'arrive pas à te donner le rôle. Mon propre rôle est probablement '
          + 'placé trop bas dans la hiérarchie — préviens un admin.')],
        components: [],
      });
    }

    const salons = ctx.store.config.d.salons || {};
    await interaction.update({
      embeds: [ok(
        `C\'est ouvert. Bienvenue.\n\n`
        + `**Deux choses qui valent le détour tout de suite :**\n`
        + `> ${salons.presentations ? `<#${salons.presentations}>` : '#présentations'} — dis bonjour en trois lignes, c\'est ce qui fait que les gens te reconnaîtront\n`
        + `> ${salons.roles ? `<#${salons.roles}>` : '#choisis-tes-rôles'} — choisis tes notifications, sinon tu seras ping pour tout`,
      )],
      components: [],
    });

    ctx.log.discord('serveur', embed({
      titre: '✅ Nouveau membre vérifié',
      texte: `${membre} — \`${membre.user.tag}\``,
      champs: [{ name: 'Compte créé', value: relatif(membre.user.createdAt), inline: true }],
      couleur: 'succes',
      horodatage: true,
    }));

    await this.accueillir(ctx, membre);
  },

  /** Le message public d'accueil, dans le general. */
  async accueillir(ctx, membre) {
    const idGeneral = ctx.store.config.d.salons?.general;
    if (!idGeneral) return;

    const salon = await ctx.client.channels.fetch(idGeneral).catch(() => null);
    if (!salon?.isTextBased()) return;

    const n = membre.guild.memberCount;
    const salons = ctx.store.config.d.salons || {};

    await salon.send({
      content: `${membre}`,
      embeds: [embed({
        auteur: { name: `${membre.user.username} vient d'arriver`, iconURL: membre.user.displayAvatarURL() },
        texte: `Vous êtes **${n}**.\n\n`
          + `Passe par ${salons.presentations ? `<#${salons.presentations}>` : '#présentations'} quand tu veux — `
          + 'personne ne mord, et ça rapporte de l\'XP double.',
        couleur: 'succes',
      })],
    }).catch(() => {});
  },

  evenements: {
    /** Quelqu'un arrive : on log. Il ne voit encore que l'entree. */
    async [Events.GuildMemberAdd](ctx, membre) {
      if (membre.user.bot) return;
      ctx.log.discord('serveur', embed({
        titre: '👋 Arrivée',
        texte: `${membre} — \`${membre.user.tag}\``,
        champs: [
          { name: 'Compte créé', value: relatif(membre.user.createdAt), inline: true },
          { name: 'Membres', value: String(membre.guild.memberCount), inline: true },
        ],
        couleur: 'info',
        horodatage: true,
      }));
    },

    async [Events.GuildMemberRemove](ctx, membre) {
      if (membre.user?.bot) return;
      ctx.log.discord('serveur', embed({
        titre: '🚪 Départ',
        texte: `\`${membre.user?.tag || membre.id}\``,
        champs: [{
          name: 'Était là depuis',
          value: membre.joinedAt ? relatif(membre.joinedAt) : 'inconnu',
          inline: true,
        }],
        couleur: 'neutre',
        horodatage: true,
      }));
    },
  },
};
