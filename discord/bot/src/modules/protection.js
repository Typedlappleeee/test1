'use strict';

/**
 * La protection du serveur.
 *
 * Ce module est celui qui decide si ton serveur tient le jour ou il devient
 * visible. Un serveur qui grossit se fait spammer — ce n'est pas une
 * eventualite, c'est un calendrier. Ce qui suit couvre les quatre attaques
 * qu'on voit reellement :
 *
 *   1. LE SPAM SIMPLE — trop de messages trop vite. Timeout automatique.
 *   2. LE PING DE MASSE — un message qui mentionne 20 personnes. Suppression.
 *   3. LES LIENS D'ARNAQUE — « nitro gratuit », faux Steam, typosquats de
 *      discord.com. Suppression + quarantaine, jamais de ban automatique.
 *   4. LE RAID — vingt comptes qui arrivent en dix secondes. Le serveur se
 *      ferme tout seul et le staff est prevenu.
 *
 * UN PRINCIPE, ET IL COMPTE PLUS QUE LES REGLES : ce module ne bannit jamais
 * tout seul. Il supprime, il met en timeout, il met de cote, il alerte. Un
 * faux positif coute alors dix minutes de gene a un membre, pas un membre
 * perdu pour toujours. Les detections automatiques se trompent, et la personne
 * qui se fait bannir a tort par un bot ne revient pas, ne le dit a personne, et
 * raconte a ses amis que ton serveur est mal gere.
 */

const {
  SlashCommandBuilder, PermissionFlagsBits: P, MessageFlags, Events, ChannelType,
} = require('discord.js');

const plan = require('../plan');
const { embed, ok, erreur, alerte, relatif, couper } = require('../core/theme');

const CFG = plan.REGLAGES.protection;
const JOURS = 86400000;

// ─────────────────────────────────────────────────────────────────────────────
//  Detection des liens d'arnaque
// ─────────────────────────────────────────────────────────────────────────────

/** Domaines connus pour distribuer des arnaques Discord. */
const DOMAINES_INTERDITS = [
  'discordgift', 'discord-gift', 'discordnitro', 'discord-nitro', 'nitro-discord',
  'discordapp.gift', 'dicsord', 'discrod', 'discordc', 'disccord', 'dlscord',
  'discörd', 'steamcommunuty', 'steamcomunity', 'steamcommunlty', 'stearncommunity',
  'discord-airdrop', 'discordapp-gift',
];

/** Mots qui, combines a un lien, sentent l'arnaque a plein nez. */
const MOTS_APPAT = [
  'nitro gratuit', 'free nitro', 'nitro free', 'cadeau nitro', 'gift nitro',
  'steam gift', 'airdrop', 'claim your', 'récupère ton', 'recupere ton',
  '50$ steam', 'free gift', 'giveaway nitro', 'first 10', 'les 10 premiers',
];

const REGEX_LIEN = /https?:\/\/([^\s/$.?#]+\.?)+[^\s]*/gi;
const REGEX_INVITATION = /(?:discord\.(?:gg|io|me|li)|discordapp\.com\/invite|discord\.com\/invite)\/([\w-]+)/gi;

/**
 * @returns {{suspect:boolean, raison?:string}}
 */
function analyserLiens(contenu) {
  const bas = contenu.toLowerCase();
  const liens = bas.match(REGEX_LIEN) || [];
  if (!liens.length) return { suspect: false };

  for (const lien of liens) {
    for (const domaine of DOMAINES_INTERDITS) {
      if (lien.includes(domaine)) return { suspect: true, raison: `domaine interdit : \`${domaine}\`` };
    }
    // Typosquat de discord.com : un lien qui contient « discord » sans etre un
    // vrai domaine Discord.
    if (/discord/.test(lien) && !/(^|\/\/|\.)(discord\.com|discord\.gg|discordapp\.com|discord\.media|discordstatus\.com)([/:]|$)/.test(lien)) {
      return { suspect: true, raison: 'lien imitant un domaine Discord' };
    }
  }

  for (const appat of MOTS_APPAT) {
    if (bas.includes(appat)) return { suspect: true, raison: `formulation d'arnaque : « ${appat} »` };
  }

  return { suspect: false };
}

// ─────────────────────────────────────────────────────────────────────────────
//  Etat en memoire (volontairement non persistant : ca doit repartir a neuf)
// ─────────────────────────────────────────────────────────────────────────────

const recentsParMembre = new Map(); // membreId → [{ t, contenu, salonId }]
const arriveesRecentes = [];        // horodatages
let modeRaid = false;
let finModeRaid = 0;

function enregistrerMessage(id, message) {
  const liste = recentsParMembre.get(id) || [];
  liste.push({ t: Date.now(), contenu: message.content, salonId: message.channelId });
  // On ne garde qu'une fenetre courte : la memoire ne doit pas grossir.
  const limite = Date.now() - 60_000;
  const propre = liste.filter((e) => e.t > limite);
  recentsParMembre.set(id, propre);
  return propre;
}

// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  id: 'protection',

  commandes: [
    new SlashCommandBuilder()
      .setName('protection')
      .setDescription('Le bouclier du serveur : état, verrouillage, déverrouillage.')
      .setDefaultMemberPermissions(P.ModerateMembers)
      .setDMPermission(false)
      .addSubcommand((s) => s.setName('etat').setDescription('Où en est la protection.'))
      .addSubcommand((s) => s
        .setName('verrouiller')
        .setDescription('Ferme le serveur : plus personne de nouveau ne peut écrire.')
        .addStringOption((o) => o.setName('raison').setDescription('Pourquoi.')))
      .addSubcommand((s) => s.setName('deverrouiller').setDescription('Rouvre le serveur.')),
  ],

  async commande(interaction, ctx) {
    const sub = interaction.options.getSubcommand();

    if (sub === 'etat') {
      return interaction.reply({
        flags: MessageFlags.Ephemeral,
        embeds: [embed({
          titre: '🛡️ Protection',
          texte: modeRaid
            ? `**Mode raid ACTIF** — il se coupera tout seul ${relatif(finModeRaid)}.`
            : 'Aucune alerte en cours.',
          champs: [
            { name: 'Anti-spam', value: `${CFG.spamMessages} messages / ${CFG.spamFenetreSecondes} s → timeout ${CFG.timeoutSpamMinutes} min`, inline: false },
            { name: 'Mentions', value: `plus de ${CFG.mentionsMax} → suppression + timeout`, inline: false },
            { name: 'Anti-raid', value: `${CFG.raidJoins} arrivées / ${CFG.raidFenetreSecondes} s → fermeture automatique`, inline: false },
            { name: 'Comptes récents', value: `moins de ${CFG.ageCompteSuspectJours} jours → quarantaine à la vérification`, inline: false },
            { name: 'Liens', value: `${DOMAINES_INTERDITS.length} domaines bloqués + détection de typosquats`, inline: false },
            { name: 'Bannissement automatique', value: '**Jamais.** Le bot supprime, met en timeout et alerte — un humain tranche.', inline: false },
          ],
          couleur: modeRaid ? 'danger' : 'succes',
        })],
      });
    }

    if (sub === 'verrouiller') {
      const raison = interaction.options.getString('raison') || 'Verrouillage manuel';
      await this.activerModeRaid(ctx, interaction.guild, raison, interaction.user);
      return interaction.reply({ embeds: [alerte(`Serveur verrouillé. ${raison}`)] });
    }

    if (sub === 'deverrouiller') {
      await this.desactiverModeRaid(ctx, interaction.guild);
      return interaction.reply({ embeds: [ok('Serveur rouvert.')] });
    }
  },

  // ── Mode raid ─────────────────────────────────────────────────────────────

  async activerModeRaid(ctx, guilde, raison, parQui = null) {
    if (modeRaid) return;
    modeRaid = true;
    finModeRaid = Date.now() + 15 * 60_000;

    // On monte le niveau de verification natif de Discord : c'est ce qui bloque
    // reellement les comptes jetables, cote serveur.
    await guilde.setVerificationLevel(3, `Mode raid : ${raison}`).catch(() => {});

    ctx.log.alerte('MODE RAID ACTIVÉ', raison, [
      { name: 'Déclenché par', value: parQui ? `${parQui}` : 'détection automatique', inline: true },
      { name: 'Fin automatique', value: relatif(finModeRaid), inline: true },
      {
        name: 'Ce qui vient de changer',
        value: '• Niveau de vérification Discord monté au maximum\n'
          + '• Les nouveaux arrivants partent en quarantaine\n'
          + '• `/protection deverrouiller` pour tout remettre comme avant',
      },
    ]);

    setTimeout(() => {
      if (modeRaid && Date.now() >= finModeRaid) this.desactiverModeRaid(ctx, guilde).catch(() => {});
    }, 15 * 60_000).unref();
  },

  async desactiverModeRaid(ctx, guilde) {
    if (!modeRaid) return;
    modeRaid = false;
    arriveesRecentes.length = 0;
    await guilde.setVerificationLevel(1, 'Fin du mode raid').catch(() => {});
    ctx.log.discord('alertes', embed({
      titre: '🛡️ Mode raid désactivé',
      texte: 'Le serveur est revenu à son fonctionnement normal.',
      couleur: 'succes',
      horodatage: true,
    }));
  },

  // ── Sanctions douces ──────────────────────────────────────────────────────

  async sanctionner(ctx, membre, { minutes, raison, details }) {
    try {
      await membre.timeout(minutes * 60_000, raison);
    } catch (err) {
      ctx.log.warn(`Timeout impossible sur ${membre.user.tag} : ${err.message}`);
    }

    ctx.log.discord('moderation', embed({
      titre: '🤖 Sanction automatique',
      texte: `${membre} — \`${membre.user.tag}\``,
      champs: [
        { name: 'Motif', value: raison, inline: true },
        { name: 'Durée', value: `${minutes} min`, inline: true },
        ...(details ? [{ name: 'Détail', value: couper(details, 1000) }] : []),
      ],
      couleur: 'attention',
      horodatage: true,
    }));
  },

  async mettreEnQuarantaine(ctx, membre, raison) {
    const R = ctx.store.config.d.roles || {};
    if (!R.quarantaine) return;
    await membre.roles.add(R.quarantaine, raison).catch(() => {});
    if (R.membre) await membre.roles.remove(R.membre, raison).catch(() => {});
  },

  // ── Les evenements ────────────────────────────────────────────────────────

  evenements: {
    async [Events.MessageCreate](ctx, message) {
      if (!message.guild || message.author.bot) return;
      if (message.guildId !== ctx.config.guildId) return;

      const membre = message.member;
      if (!membre) return;

      // Le staff n'est jamais filtre : sinon un modo qui poste un lien pour
      // prevenir d'une arnaque se fait sanctionner par le bot.
      if (membre.permissions.has(P.ManageMessages)) return;

      const mod = module.exports;
      const contenu = message.content || '';

      // ── 1. Ping de masse ──────────────────────────────────────────────────
      const mentions = message.mentions.users.size + message.mentions.roles.size;
      if (mentions > CFG.mentionsMax) {
        await message.delete().catch(() => {});
        await mod.sanctionner(ctx, membre, {
          minutes: CFG.timeoutSpamMinutes,
          raison: 'Mention de masse',
          details: `${mentions} mentions dans un seul message.`,
        });
        return;
      }

      // ── 2. Lien d'arnaque ─────────────────────────────────────────────────
      const analyse = analyserLiens(contenu);
      if (analyse.suspect) {
        await message.delete().catch(() => {});
        await mod.mettreEnQuarantaine(ctx, membre, `Lien suspect : ${analyse.raison}`);

        ctx.log.alerte('Lien d\'arnaque supprimé',
          `${membre} (\`${membre.user.tag}\`) a posté un lien suspect dans ${message.channel}.`,
          [
            { name: 'Détection', value: analyse.raison, inline: true },
            { name: 'Compte créé', value: relatif(membre.user.createdAt), inline: true },
            { name: 'Message', value: `\`\`\`${couper(contenu.replace(/`/g, "'"), 900)}\`\`\`` },
            {
              name: 'Le membre est en quarantaine',
              value: 'Il n\'est **pas** banni. Si c\'est un faux positif, retire-lui '
                + '🔎 Quarantaine et rends-lui ✅ Membre.',
            },
          ]);
        return;
      }

      // ── 3. Invitation vers un autre serveur ───────────────────────────────
      REGEX_INVITATION.lastIndex = 0;
      if (REGEX_INVITATION.test(contenu)) {
        await message.delete().catch(() => {});
        await message.channel.send({
          embeds: [alerte(`${membre}, les invitations vers d'autres serveurs ne sont pas autorisées ici. `
            + 'Si c\'est pour un partenariat, ouvre un ticket.')],
        }).then((m) => setTimeout(() => m.delete().catch(() => {}), 12_000)).catch(() => {});

        ctx.log.discord('moderation', embed({
          titre: '🔗 Invitation supprimée',
          texte: `${membre} dans ${message.channel}`,
          couleur: 'attention',
          horodatage: true,
        }));
        return;
      }

      // ── 4. Spam ───────────────────────────────────────────────────────────
      const recents = enregistrerMessage(membre.id, message);
      const fenetre = Date.now() - CFG.spamFenetreSecondes * 1000;
      const dansFenetre = recents.filter((e) => e.t > fenetre);

      if (dansFenetre.length >= CFG.spamMessages) {
        await mod.sanctionner(ctx, membre, {
          minutes: CFG.timeoutSpamMinutes,
          raison: 'Spam',
          details: `${dansFenetre.length} messages en ${CFG.spamFenetreSecondes} s.`,
        });
        // On nettoie ce qu'il vient d'envoyer.
        for (const e of dansFenetre) {
          const salon = message.guild.channels.cache.get(e.salonId);
          if (salon?.isTextBased()) {
            const msgs = await salon.messages.fetch({ limit: 20 }).catch(() => null);
            const siens = msgs?.filter((m) => m.author.id === membre.id && m.createdTimestamp > fenetre);
            if (siens?.size) await salon.bulkDelete(siens, true).catch(() => {});
          }
        }
        recentsParMembre.delete(membre.id);
        return;
      }

      // ── 5. Le meme message dans plusieurs salons (bot de spam classique) ──
      const identiques = recents.filter(
        (e) => e.contenu === contenu && contenu.length > 15,
      );
      const salonsTouches = new Set(identiques.map((e) => e.salonId));
      if (salonsTouches.size >= 3) {
        await mod.mettreEnQuarantaine(ctx, membre, 'Message identique diffusé dans plusieurs salons');
        await mod.sanctionner(ctx, membre, {
          minutes: 60,
          raison: 'Diffusion en masse',
          details: `Même message dans ${salonsTouches.size} salons.`,
        });
        ctx.log.alerte('Diffusion en masse',
          `${membre} a posté le même message dans ${salonsTouches.size} salons — comportement typique d'un compte piraté.`,
          [{ name: 'Message', value: `\`\`\`${couper(contenu.replace(/`/g, "'"), 900)}\`\`\`` }]);
      }
    },

    /** Anti-raid : trop d'arrivees d'un coup. */
    async [Events.GuildMemberAdd](ctx, membre) {
      if (membre.guild.id !== ctx.config.guildId) return;

      const maintenant = Date.now();
      arriveesRecentes.push(maintenant);
      const limite = maintenant - CFG.raidFenetreSecondes * 1000;
      while (arriveesRecentes.length && arriveesRecentes[0] < limite) arriveesRecentes.shift();

      if (modeRaid) {
        await module.exports.mettreEnQuarantaine(ctx, membre, 'Arrivée pendant un mode raid');
        return;
      }

      if (arriveesRecentes.length >= CFG.raidJoins) {
        await module.exports.activerModeRaid(
          ctx, membre.guild,
          `${arriveesRecentes.length} arrivées en ${CFG.raidFenetreSecondes} secondes.`,
        );
      }
    },
  },
};
