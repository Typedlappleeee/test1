'use strict';

/**
 * Les niveaux, en saisons.
 *
 * Deux choix qui font toute la difference avec le systeme de niveaux par defaut
 * de n'importe quel bot public :
 *
 * 1. L'XP RECOMPENSE CE QUI EST UTILE, PAS CE QUI EST BRUYANT.
 *    Un « gm » ne rapporte rien : en dessous de 8 caracteres utiles, zero.
 *    Un message dans #entraide ou #vitrine rapporte trois fois plus qu'un
 *    message dans le general. #memes ne rapporte rien du tout, expres — c'est
 *    le salon ou on s'amuse, pas celui ou on farme. Il y a un plafond
 *    quotidien, donc rester scotche douze heures ne sert a rien.
 *    Resultat : le classement affiche les gens qui font vivre le serveur, pas
 *    ceux qui ont le plus de temps libre.
 *
 * 2. LE CLASSEMENT SE REMET A ZERO TOUTES LES SIX SEMAINES.
 *    Sans ca, les cinq premiers membres du serveur trustent le haut du tableau
 *    pour toujours et plus personne d'autre n'essaie. Avec des saisons, tout le
 *    monde qui arrive a une chance de finir premier, et les anciens gardent un
 *    role commemoratif permanent (« 🏅 Top 10 · Saison 3 ») que personne ne
 *    pourra plus jamais obtenir. C'est le meme ressort que les saisons de jeu :
 *    ca cree un evenement recurrent et une raison de revenir.
 */

const {
  SlashCommandBuilder, PermissionFlagsBits: P, MessageFlags, Events,
} = require('discord.js');

const plan = require('../plan');
const { embed, ok, erreur, barre, nombre, couper } = require('../core/theme');

const CFG = plan.REGLAGES.niveaux;

// ─────────────────────────────────────────────────────────────────────────────
//  La courbe de progression
// ─────────────────────────────────────────────────────────────────────────────

/** XP necessaire pour passer du niveau n au niveau n+1. */
const xpPourPasser = (n) => 5 * n * n + 50 * n + 100;

/** XP cumule necessaire pour atteindre le niveau n. */
function xpCumule(n) {
  let total = 0;
  for (let i = 0; i < n; i++) total += xpPourPasser(i);
  return total;
}

/** Depuis un total d'XP : { niveau, dansNiveau, requisNiveau }. */
function progression(total) {
  let niveau = 0;
  let restant = total;
  while (restant >= xpPourPasser(niveau)) {
    restant -= xpPourPasser(niveau);
    niveau++;
    if (niveau > 999) break; // garde-fou
  }
  return { niveau, dansNiveau: restant, requisNiveau: xpPourPasser(niveau) };
}

// ─────────────────────────────────────────────────────────────────────────────
//  Les donnees d'un membre
// ─────────────────────────────────────────────────────────────────────────────

const MEMBRE_VIDE = {
  xp: 0,             // XP de la saison en cours
  xpTotal: 0,        // XP cumule depuis toujours (jamais remis a zero)
  messages: 0,
  minutesVocal: 0,
  dernierGain: 0,    // horodatage du dernier gain (cooldown)
  jour: '',          // AAAA-MM-JJ du plafond quotidien
  xpJour: 0,
  reactionsJour: 0,
  dernierTexte: '',  // pour reperer le copier-coller en boucle
  niveauAnnonce: 0,
};

const aujourdhui = () => new Date().toISOString().slice(0, 10);

function donneesMembre(ctx, id) {
  const m = ctx.store.membres.entree(id, MEMBRE_VIDE);
  // Ajoute les champs qui n'existaient pas dans une version anterieure.
  for (const [cle, val] of Object.entries(MEMBRE_VIDE)) {
    if (m[cle] === undefined) m[cle] = val;
  }
  if (m.jour !== aujourdhui()) {
    m.jour = aujourdhui();
    m.xpJour = 0;
    m.reactionsJour = 0;
  }
  return m;
}

/** Ne garde que ce qui « compte » : sans les liens, mentions, emojis, espaces. */
function texteUtile(contenu) {
  return String(contenu || '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/<a?:\w+:\d+>/g, '')
    .replace(/<@[!&]?\d+>|<#\d+>/g, '')
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// ─────────────────────────────────────────────────────────────────────────────
//  Attribution d'XP
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Ajoute de l'XP a un membre et gere la montee de niveau.
 * Utilisable par les autres modules (les quetes s'en servent).
 * @returns {{niveau:number, monte:boolean}}
 */
async function ajouterXp(ctx, membre, montant, { salon = null, respecterPlafond = true } = {}) {
  if (!membre || membre.user?.bot || montant <= 0) return { niveau: 0, monte: false };

  const d = donneesMembre(ctx, membre.id);

  if (respecterPlafond) {
    const marge = CFG.plafondQuotidien - d.xpJour;
    if (marge <= 0) return { niveau: progression(d.xp).niveau, monte: false };
    montant = Math.min(montant, marge);
    d.xpJour += montant;
  }

  const avant = progression(d.xp).niveau;
  d.xp += montant;
  d.xpTotal += montant;
  const apres = progression(d.xp).niveau;
  ctx.store.membres.marquer();

  if (apres > avant) {
    await appliquerRolesDeNiveau(ctx, membre, apres);
    await annoncerNiveau(ctx, membre, apres, salon);
    return { niveau: apres, monte: true };
  }

  return { niveau: apres, monte: false };
}

/** Donne le role de palier correspondant, et retire les paliers inferieurs. */
async function appliquerRolesDeNiveau(ctx, membre, niveau) {
  const R = ctx.store.config.d.roles || {};
  const paliers = plan.rolesDeProgression(); // du plus haut au plus bas

  const merite = paliers.find((p) => niveau >= p.niveau);
  if (!merite || !R[merite.cle]) return;

  try {
    if (!membre.roles.cache.has(R[merite.cle])) {
      await membre.roles.add(R[merite.cle], `Niveau ${niveau}`);
    }
    // Un seul palier a la fois : on retire les precedents.
    const aRetirer = paliers
      .filter((p) => p.cle !== merite.cle && R[p.cle] && membre.roles.cache.has(R[p.cle]))
      .map((p) => R[p.cle]);
    if (aRetirer.length) await membre.roles.remove(aRetirer, 'Changement de palier');
  } catch (err) {
    ctx.log.warn(`Roles de niveau pour ${membre.user.tag} : ${err.message}`);
  }
}

async function annoncerNiveau(ctx, membre, niveau, salon) {
  const d = donneesMembre(ctx, membre.id);
  d.niveauAnnonce = niveau;
  ctx.store.membres.marquer();

  const palier = plan.rolesDeProgression().find((p) => p.niveau === niveau);
  const texte = palier
    ? `**${membre.displayName}** passe **niveau ${niveau}** et devient **${palier.nom}**.`
    : `**${membre.displayName}** passe **niveau ${niveau}**.`;

  const cible = salon?.isTextBased?.() ? salon : null;
  if (!cible) return;

  await cible.send({
    embeds: [embed({
      texte: `${palier ? '🎖️' : '📈'} ${texte}`,
      couleur: palier ? 'or' : 'succes',
    })],
  }).catch(() => {});
}

// ─────────────────────────────────────────────────────────────────────────────
//  La saison
// ─────────────────────────────────────────────────────────────────────────────

function saisonActuelle(ctx) {
  const c = ctx.store.config.d;
  if (!c.saison) {
    c.saison = { numero: 1, debut: new Date().toISOString() };
    ctx.store.config.marquer();
  }
  return c.saison;
}

function finDeSaison(ctx) {
  const s = saisonActuelle(ctx);
  return new Date(new Date(s.debut).getTime() + plan.REGLAGES.saison.dureeJours * 86400000);
}

/** Le classement de la saison, trie. */
function classement(ctx, limite = 10) {
  return Object.entries(ctx.store.membres.d)
    .map(([id, d]) => ({ id, xp: d.xp || 0, ...progression(d.xp || 0) }))
    .filter((e) => e.xp > 0)
    .sort((a, b) => b.xp - a.xp)
    .slice(0, limite);
}

function rang(ctx, id) {
  const tous = Object.entries(ctx.store.membres.d)
    .map(([uid, d]) => ({ id: uid, xp: d.xp || 0 }))
    .filter((e) => e.xp > 0)
    .sort((a, b) => b.xp - a.xp);
  const i = tous.findIndex((e) => e.id === id);
  return { rang: i === -1 ? null : i + 1, total: tous.length };
}

// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  id: 'niveaux',
  ajouterXp,
  progression,
  classement,

  commandes: [
    new SlashCommandBuilder()
      .setName('niveau')
      .setDescription('Ton niveau et ta progression dans la saison.')
      .setDMPermission(false)
      .addUserOption((o) => o.setName('membre').setDescription('Voir le niveau de quelqu\'un d\'autre.')),

    new SlashCommandBuilder()
      .setName('classement')
      .setDescription('Le classement de la saison en cours.')
      .setDMPermission(false)
      .addIntegerOption((o) => o.setName('page').setDescription('Page du classement.').setMinValue(1)),

    new SlashCommandBuilder()
      .setName('saison')
      .setDescription('La saison en cours, et comment elle se termine.')
      .setDMPermission(false)
      .addSubcommand((s) => s.setName('info').setDescription('Où en est la saison.'))
      .addSubcommand((s) => s
        .setName('cloturer')
        .setDescription('[Admin] Clôt la saison : récompense le top 10 et remet les compteurs à zéro.')
        .addBooleanOption((o) => o
          .setName('confirmer')
          .setDescription('Coche pour confirmer — cette action est irréversible.')
          .setRequired(true))),

    new SlashCommandBuilder()
      .setName('xp')
      .setDescription('[Admin] Ajuste l\'XP d\'un membre.')
      .setDefaultMemberPermissions(P.ManageGuild)
      .setDMPermission(false)
      .addUserOption((o) => o.setName('membre').setDescription('Qui.').setRequired(true))
      .addIntegerOption((o) => o.setName('montant').setDescription('Positif pour ajouter, négatif pour retirer.').setRequired(true)),
  ],

  async init(ctx) {
    saisonActuelle(ctx);

    // XP vocal : une passe par minute sur tous les salons vocaux.
    setInterval(() => this.tickVocal(ctx).catch((e) => ctx.log.error('Tick vocal', e)), 60_000).unref();

    // Verifie une fois par heure si la saison est arrivee a terme.
    setInterval(() => this.verifierFinDeSaison(ctx).catch(() => {}), 3600_000).unref();
  },

  // ── XP vocal ──────────────────────────────────────────────────────────────
  async tickVocal(ctx) {
    const guilde = ctx.client.guilds.cache.get(ctx.config.guildId);
    if (!guilde) return;

    for (const [, salon] of guilde.channels.cache.filter((c) => c.isVoiceBased())) {
      if (salon.id === guilde.afkChannelId) continue;

      const humains = salon.members.filter((m) => !m.user.bot);
      // Seul dans un vocal, ca ne rapporte rien : sinon on se connecte la nuit.
      if (humains.size < 2) continue;

      for (const [, membre] of humains) {
        const etat = membre.voice;
        if (etat.selfMute || etat.selfDeaf || etat.serverMute) continue;

        const d = donneesMembre(ctx, membre.id);
        d.minutesVocal += 1;
        await ajouterXp(ctx, membre, CFG.xpVocalParMinute, { salon: null });
      }
    }
  },

  // ── Fin de saison automatique ─────────────────────────────────────────────
  async verifierFinDeSaison(ctx) {
    if (Date.now() < finDeSaison(ctx).getTime()) return;

    const idSalon = ctx.store.config.d.salons?.classement;
    if (!idSalon) return;
    const salon = await ctx.client.channels.fetch(idSalon).catch(() => null);
    if (!salon?.isTextBased()) return;

    // On ne cloture pas tout seul : on previent, et un admin lance la commande.
    // Une remise a zero automatique pendant que personne ne regarde est le genre
    // de surprise qui fait partir des membres.
    const s = saisonActuelle(ctx);
    if (ctx.store.config.d.finAnnoncee === s.numero) return;
    ctx.store.config.d.finAnnoncee = s.numero;
    ctx.store.config.marquer();

    await salon.send({
      embeds: [embed({
        titre: `⏳ La saison ${s.numero} est terminée`,
        texte: 'Le classement ci-dessous est définitif. Un admin va le clôturer avec '
          + '`/saison cloturer` : le top 10 recevra un rôle permanent, et les compteurs '
          + 'repartiront de zéro pour la saison suivante.',
        couleur: 'attention',
      })],
    }).catch(() => {});
  },

  // ── Commandes ─────────────────────────────────────────────────────────────
  async commande(interaction, ctx) {
    switch (interaction.commandName) {
      case 'niveau': return this.cmdNiveau(interaction, ctx);
      case 'classement': return this.cmdClassement(interaction, ctx);
      case 'saison': return this.cmdSaison(interaction, ctx);
      case 'xp': return this.cmdXp(interaction, ctx);
    }
  },

  async cmdNiveau(interaction, ctx) {
    const cible = interaction.options.getUser('membre') || interaction.user;
    const membre = await interaction.guild.members.fetch(cible.id).catch(() => null);
    if (!membre) return interaction.reply({ flags: MessageFlags.Ephemeral, embeds: [erreur('Membre introuvable.')] });

    const d = donneesMembre(ctx, cible.id);
    const p = progression(d.xp);
    const r = rang(ctx, cible.id);
    const s = saisonActuelle(ctx);

    const palier = plan.rolesDeProgression().find((x) => p.niveau >= x.niveau);
    const suivant = plan.rolesDeProgression().reverse().find((x) => x.niveau > p.niveau);

    await interaction.reply({
      embeds: [embed({
        auteur: { name: membre.displayName, iconURL: cible.displayAvatarURL() },
        titre: `Niveau ${p.niveau}`,
        texte: `${barre(p.dansNiveau / p.requisNiveau, 16)}  **${nombre(p.dansNiveau)} / ${nombre(p.requisNiveau)}**`,
        champs: [
          { name: 'Rang (saison)', value: r.rang ? `**#${r.rang}** sur ${r.total}` : 'pas encore classé', inline: true },
          { name: 'XP de la saison', value: nombre(d.xp), inline: true },
          { name: 'XP total', value: nombre(d.xpTotal), inline: true },
          { name: 'Messages comptés', value: nombre(d.messages), inline: true },
          { name: 'Temps en vocal', value: `${nombre(Math.floor(d.minutesVocal / 60))} h ${d.minutesVocal % 60} min`, inline: true },
          { name: 'Palier', value: palier ? palier.nom : '—', inline: true },
          ...(suivant ? [{
            name: 'Prochain palier',
            value: `${suivant.nom} au **niveau ${suivant.niveau}** — encore ${nombre(Math.max(0, xpCumule(suivant.niveau) - d.xp))} XP`,
          }] : []),
        ],
        vignette: cible.displayAvatarURL({ size: 256 }),
        couleur: 'principale',
        pied: `Saison ${s.numero} · l'XP se gagne en participant, pas en spammant`,
      })],
    });
  },

  async cmdClassement(interaction, ctx) {
    const page = Math.max(1, interaction.options.getInteger('page') || 1);
    const parPage = 10;
    const tous = classement(ctx, 1000);
    const tranche = tous.slice((page - 1) * parPage, page * parPage);
    const s = saisonActuelle(ctx);

    if (!tranche.length) {
      return interaction.reply({
        embeds: [embed({ titre: 'Classement', texte: 'Personne n\'a encore d\'XP cette saison.', couleur: 'neutre' })],
      });
    }

    const medaille = (i) => ['🥇', '🥈', '🥉'][i] || `**${String(i + 1).padStart(2, ' ')}.**`;
    const lignes = tranche.map((e, i) => {
      const idx = (page - 1) * parPage + i;
      return `${medaille(idx)} <@${e.id}> — niveau **${e.niveau}** · ${nombre(e.xp)} XP`;
    });

    const moi = rang(ctx, interaction.user.id);

    await interaction.reply({
      embeds: [embed({
        titre: `📊 Classement — saison ${s.numero}`,
        texte: lignes.join('\n'),
        champs: moi.rang ? [{ name: 'Toi', value: `**#${moi.rang}** sur ${moi.total}` }] : [],
        couleur: 'principale',
        pied: `Page ${page} / ${Math.max(1, Math.ceil(tous.length / parPage))} · fin de saison le ${finDeSaison(ctx).toLocaleDateString('fr-FR')}`,
      })],
    });
  },

  async cmdSaison(interaction, ctx) {
    const sub = interaction.options.getSubcommand();
    const s = saisonActuelle(ctx);

    if (sub === 'info') {
      const fin = finDeSaison(ctx);
      const jours = Math.max(0, Math.ceil((fin - Date.now()) / 86400000));
      const archives = Object.keys(ctx.store.saisons.d).length;

      return interaction.reply({
        embeds: [embed({
          titre: `Saison ${s.numero}`,
          texte: jours > 0
            ? `Il reste **${jours} jour${jours > 1 ? 's' : ''}**.`
            : 'La saison est arrivée à terme — elle attend d\'être clôturée par un admin.',
          champs: [
            { name: 'Début', value: `<t:${Math.floor(new Date(s.debut).getTime() / 1000)}:D>`, inline: true },
            { name: 'Fin', value: `<t:${Math.floor(fin.getTime() / 1000)}:D>`, inline: true },
            { name: 'Saisons archivées', value: String(archives), inline: true },
            {
              name: 'Ce qui se passe à la fin',
              value: `Les **${plan.REGLAGES.saison.recompenseTop} premiers** reçoivent un rôle permanent `
                + `« 🏅 Top ${plan.REGLAGES.saison.recompenseTop} · Saison ${s.numero} », que plus personne ne pourra obtenir ensuite. `
                + 'L\'XP de tout le monde repart à zéro, les paliers sont réattribués depuis le début. '
                + 'L\'XP total, lui, n\'est jamais effacé.',
            },
          ],
          couleur: 'principale',
        })],
      });
    }

    // ── /saison cloturer ────────────────────────────────────────────────────
    if (!interaction.memberPermissions.has(P.ManageGuild)) {
      return interaction.reply({ flags: MessageFlags.Ephemeral, embeds: [erreur('Réservé aux administrateurs.')] });
    }
    if (!interaction.options.getBoolean('confirmer')) {
      return interaction.reply({ flags: MessageFlags.Ephemeral, embeds: [erreur('Coche `confirmer` pour clôturer la saison.')] });
    }

    await interaction.deferReply();

    const top = classement(ctx, plan.REGLAGES.saison.recompenseTop);
    if (!top.length) {
      return interaction.editReply({ embeds: [erreur('Personne n\'a d\'XP : il n\'y a rien à clôturer.')] });
    }

    // 1. Le role commemoratif
    let roleTop = null;
    try {
      roleTop = await interaction.guild.roles.create({
        name: `🏅 Top ${plan.REGLAGES.saison.recompenseTop} · Saison ${s.numero}`,
        color: '#facc15',
        hoist: false,
        mentionable: false,
        permissions: [],
        reason: `Clôture de la saison ${s.numero}`,
      });
    } catch (err) {
      ctx.log.warn(`Role de saison non cree : ${err.message}`);
    }

    // 2. Archive
    ctx.store.saisons.d[String(s.numero)] = {
      numero: s.numero,
      debut: s.debut,
      fin: new Date().toISOString(),
      classement: top.map((e, i) => ({ position: i + 1, id: e.id, xp: e.xp, niveau: e.niveau })),
    };
    ctx.store.saisons.marquer();

    // 3. Remise a zero + attribution du role
    for (const [i, e] of top.entries()) {
      const m = await interaction.guild.members.fetch(e.id).catch(() => null);
      if (m && roleTop) await m.roles.add(roleTop, `Top ${i + 1} de la saison ${s.numero}`).catch(() => {});
    }

    const R = ctx.store.config.d.roles || {};
    const rolesPaliers = plan.rolesDeProgression().map((p) => R[p.cle]).filter(Boolean);

    for (const [id, d] of Object.entries(ctx.store.membres.d)) {
      d.xp = 0;
      d.niveauAnnonce = 0;
      const m = await interaction.guild.members.fetch(id).catch(() => null);
      if (m) {
        const aRetirer = rolesPaliers.filter((rid) => m.roles.cache.has(rid));
        if (aRetirer.length) await m.roles.remove(aRetirer, 'Nouvelle saison').catch(() => {});
      }
    }
    ctx.store.membres.marquer();

    // 4. Nouvelle saison
    ctx.store.config.d.saison = { numero: s.numero + 1, debut: new Date().toISOString() };
    delete ctx.store.config.d.finAnnoncee;
    ctx.store.config.marquer();
    ctx.store.toutSauver();

    const podium = top.map((e, i) => `${['🥇', '🥈', '🥉'][i] || `**${i + 1}.**`} <@${e.id}> — ${nombre(e.xp)} XP`);

    await interaction.editReply({
      embeds: [embed({
        titre: `🏁 Saison ${s.numero} — c'est fini`,
        texte: `${podium.join('\n')}\n\n`
          + (roleTop ? `Ils gardent **${roleTop.name}** pour toujours.\n\n` : '\n')
          + `**La saison ${s.numero + 1} commence maintenant.** Tout le monde repart de zéro : `
          + 'si tu es arrivé la semaine dernière, tu as exactement les mêmes chances que les anciens.',
        couleur: 'or',
      })],
    });

    ctx.log.info(`Saison ${s.numero} cloturee, ${top.length} recompenses.`);
  },

  async cmdXp(interaction, ctx) {
    const cible = interaction.options.getUser('membre');
    const montant = interaction.options.getInteger('montant');
    const membre = await interaction.guild.members.fetch(cible.id).catch(() => null);
    if (!membre) return interaction.reply({ flags: MessageFlags.Ephemeral, embeds: [erreur('Membre introuvable.')] });

    const d = donneesMembre(ctx, cible.id);
    if (montant >= 0) {
      await ajouterXp(ctx, membre, montant, { respecterPlafond: false });
    } else {
      d.xp = Math.max(0, d.xp + montant);
      ctx.store.membres.marquer();
      await appliquerRolesDeNiveau(ctx, membre, progression(d.xp).niveau);
    }

    const p = progression(donneesMembre(ctx, cible.id).xp);
    await interaction.reply({
      flags: MessageFlags.Ephemeral,
      embeds: [ok(`${cible} : ${montant >= 0 ? '+' : ''}${nombre(montant)} XP → niveau **${p.niveau}** (${nombre(p.dansNiveau)}/${nombre(p.requisNiveau)}).`)],
    });

    ctx.log.discord('moderation', embed({
      titre: '📈 XP ajusté',
      texte: `${interaction.user} a donné **${montant > 0 ? '+' : ''}${montant} XP** à ${cible}.`,
      couleur: 'attention',
      horodatage: true,
    }));
  },

  // ── Les evenements qui rapportent de l'XP ─────────────────────────────────
  evenements: {
    async [Events.MessageCreate](ctx, message) {
      if (message.author.bot || !message.guild) return;
      if (message.guildId !== ctx.config.guildId) return;

      const salons = ctx.store.config.d.salons || {};
      const cle = Object.keys(salons).find((k) => salons[k] === message.channelId);
      const def = cle ? plan.salon(cle) : null;

      if (def?.sansXp) return; // #memes, #commandes-bot… : aucun XP, expres

      const utile = texteUtile(message.content);
      const d = donneesMembre(ctx, message.author.id);

      d.messages += 1;
      ctx.store.membres.marquer();

      // Trop court pour compter : « gm », « +1 », un emoji seul.
      if (utile.length < CFG.longueurMin && message.attachments.size === 0) return;

      // Le meme message deux fois de suite ne rapporte rien.
      const empreinte = utile.toLowerCase().slice(0, 64);
      if (empreinte && empreinte === d.dernierTexte) return;
      d.dernierTexte = empreinte;

      // Cooldown.
      if (Date.now() - d.dernierGain < CFG.delaiSecondes * 1000) return;
      d.dernierGain = Date.now();

      const base = CFG.xpMin + Math.floor(Math.random() * (CFG.xpMax - CFG.xpMin + 1));
      const gain = base * (def?.bonusXp || 1);

      await ajouterXp(ctx, message.member, gain, { salon: message.channel });
    },

    /** Recevoir une reaction rapporte un peu d'XP : ca recompense les bons messages. */
    async [Events.MessageReactionAdd](ctx, reaction, utilisateur) {
      try {
        if (utilisateur.bot) return;
        if (reaction.partial) await reaction.fetch();
        if (reaction.message.partial) await reaction.message.fetch();

        const auteur = reaction.message.member;
        if (!auteur || auteur.user.bot) return;
        if (auteur.id === utilisateur.id) return; // pas d'auto-reaction

        const d = donneesMembre(ctx, auteur.id);
        if (d.reactionsJour >= CFG.plafondReactionsJour) return;
        d.reactionsJour += 1;

        await ajouterXp(ctx, auteur, CFG.xpParReaction, { salon: null });
      } catch { /* message trop ancien ou supprime */ }
    },
  },
};
