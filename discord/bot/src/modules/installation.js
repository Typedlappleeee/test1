'use strict';

/**
 * L'installation du serveur.
 *
 * /installer lit src/plan.js et construit tout : roles, categories, salons,
 * permissions. La commande est IDEMPOTENTE — relance-la autant que tu veux :
 *   - ce qui existe deja est reutilise (identifie par ID memorise, sinon par nom)
 *   - les permissions sont reappliquees a chaque passage
 *
 * C'est le principal interet : quand un modo a bidouille une permission trois
 * semaines plus tot et que plus personne ne sait laquelle, tu relances
 * /installer et le serveur revient exactement au plan.
 */

const {
  SlashCommandBuilder, PermissionFlagsBits: P, ChannelType, MessageFlags,
  ActionRowBuilder, ButtonBuilder, ButtonStyle,
} = require('discord.js');

const plan = require('../plan');
const { embed, ok, erreur, alerte, couper } = require('../core/theme');

// Les paquets de permissions, pour ne pas les reecrire dix fois.
const LECTURE = [P.ViewChannel, P.ReadMessageHistory];
const ECRITURE = [
  P.SendMessages, P.AddReactions, P.AttachFiles, P.EmbedLinks,
  P.UseExternalEmojis, P.UseApplicationCommands, P.SendMessagesInThreads,
];
const FILS = [P.CreatePublicThreads, P.CreatePrivateThreads];
const VOCAL = [P.Connect, P.Speak, P.Stream, P.UseVAD];

const STAFF = ['fondateur', 'admin', 'modo'];

/**
 * Traduit un niveau d'acces en liste d'overwrites Discord.
 * @param {string} acces  voir plan.js
 * @param {object} R      cle de role → identifiant
 * @param {string} everyone identifiant du role @everyone
 */
function permissionsPour(acces, R, everyone) {
  const ow = [];
  const ajouter = (cle, allow, deny) => {
    const id = typeof cle === 'string' && R[cle] ? R[cle] : cle;
    if (id) ow.push({ id, allow, deny });
  };

  switch (acces) {
    // Visible par tout le monde, y compris les comptes non verifies. Lecture seule.
    case 'entree':
      ajouter(everyone, LECTURE, [...ECRITURE, ...FILS]);
      ajouter('membre', LECTURE, [...ECRITURE, ...FILS]);
      for (const s of STAFF) ajouter(s, [...LECTURE, ...ECRITURE, P.ManageMessages], []);
      ajouter('quarantaine', [], [P.ViewChannel]);
      break;

    // Le coeur du serveur : reserve aux membres verifies.
    case 'public':
      ajouter(everyone, [], [P.ViewChannel]);
      ajouter('membre', [...LECTURE, ...ECRITURE, ...FILS, ...VOCAL], []);
      for (const s of STAFF) ajouter(s, [...LECTURE, ...ECRITURE, ...VOCAL, P.ManageMessages], []);
      ajouter('silence', [], [...ECRITURE, ...FILS, P.Speak]);
      ajouter('quarantaine', [], [P.ViewChannel]);
      break;

    // Les membres lisent et reagissent, seul le staff ecrit.
    case 'annonce':
      ajouter(everyone, [], [P.ViewChannel]);
      ajouter('membre', [...LECTURE, P.AddReactions], [P.SendMessages, ...FILS]);
      for (const s of STAFF) ajouter(s, [...LECTURE, ...ECRITURE, P.ManageMessages, P.MentionEveryone], []);
      ajouter('quarantaine', [], [P.ViewChannel]);
      break;

    case 'staff':
      ajouter(everyone, [], [P.ViewChannel]);
      ajouter('membre', [], [P.ViewChannel]);
      for (const s of STAFF) ajouter(s, [...LECTURE, ...ECRITURE, ...VOCAL, P.ManageMessages], []);
      break;

    // Un seul salon, visible uniquement par les comptes mis de cote.
    case 'quarantaine':
      ajouter(everyone, [], [P.ViewChannel]);
      ajouter('membre', [], [P.ViewChannel]);
      ajouter('quarantaine', [...LECTURE, P.SendMessages], [...FILS, P.AddReactions]);
      for (const s of STAFF) ajouter(s, [...LECTURE, ...ECRITURE, P.ManageMessages], []);
      break;

    // Compteurs : on les voit, on ne s'y connecte pas.
    case 'stats':
      ajouter(everyone, [P.ViewChannel], [P.Connect]);
      ajouter('membre', [P.ViewChannel], [P.Connect]);
      break;
  }

  return ow.filter((o) => o.id);
}

// ─────────────────────────────────────────────────────────────────────────────
//  Les roles
// ─────────────────────────────────────────────────────────────────────────────

async function installerRoles(guilde, ctx, rapport) {
  const memorises = ctx.store.config.d.roles || {};
  const R = {};

  for (const def of plan.ROLES) {
    let role = memorises[def.cle] ? guilde.roles.cache.get(memorises[def.cle]) : null;
    if (!role) role = guilde.roles.cache.find((r) => r.name === def.nom && !r.managed);

    const permissions = (def.perms || []).map((n) => P[n]).filter(Boolean);

    if (role) {
      // On ne touche pas aux permissions d'un role existant sans raison : si tu
      // as ajuste quelque chose a la main, ce serait vexant de l'ecraser.
      R[def.cle] = role.id;
      rapport.push(`↺ rôle **${def.nom}** réutilisé`);
    } else {
      try {
        role = await guilde.roles.create({
          name: def.nom,
          color: def.couleur || null,
          hoist: Boolean(def.hoist),
          mentionable: Boolean(def.mentionnable),
          permissions,
          reason: 'Installation du serveur',
        });
        R[def.cle] = role.id;
        rapport.push(`✅ rôle **${def.nom}** créé`);
      } catch (err) {
        rapport.push(`⛔ rôle **${def.nom}** : ${err.message}`);
        ctx.log.error(`Creation du role ${def.nom}`, err);
      }
    }
  }

  await ordonnerRoles(guilde, R, ctx, rapport);
  return R;
}

/**
 * Remet les roles dans l'ordre du plan.
 *
 * Discord cree tout nouveau role tout en bas ; sans ce passage, la hierarchie
 * ne veut rien dire et les couleurs s'appliquent au hasard. On place tout d'un
 * coup, juste sous le role du bot — un bot ne peut pas deplacer un role
 * au-dessus du sien.
 */
async function ordonnerRoles(guilde, R, ctx, rapport) {
  const moi = await guilde.members.fetchMe();
  const plafond = moi.roles.highest.position;

  const ordonnes = plan.ROLES.map((d) => R[d.cle]).filter(Boolean);
  if (ordonnes.length >= plafond) {
    rapport.push(`⚠️ Le rôle du bot est trop bas dans la hiérarchie pour ranger `
      + `${ordonnes.length} rôles. Monte **${moi.roles.highest.name}** tout en haut, puis relance.`);
    return;
  }

  const positions = ordonnes.map((id, i) => ({ role: id, position: plafond - 1 - i }));
  try {
    await guilde.roles.setPositions(positions);
    rapport.push('✅ hiérarchie des rôles rangée');
  } catch (err) {
    rapport.push(`⚠️ hiérarchie non rangée : ${err.message}`);
    ctx.log.warn(`Ordonnancement des roles : ${err.message}`);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  Les categories et les salons
// ─────────────────────────────────────────────────────────────────────────────

async function installerSalons(guilde, ctx, R, rapport) {
  const memorises = ctx.store.config.d.salons || {};
  const S = {};
  const everyone = guilde.roles.everyone.id;

  for (const cat of plan.CATEGORIES) {
    const permsCategorie = permissionsPour(cat.acces, R, everyone);

    // ── La categorie ────────────────────────────────────────────────────────
    let categorie = memorises[`cat_${cat.cle}`] ? guilde.channels.cache.get(memorises[`cat_${cat.cle}`]) : null;
    if (!categorie) {
      categorie = guilde.channels.cache.find(
        (c) => c.type === ChannelType.GuildCategory && c.name === cat.nom,
      );
    }

    if (categorie) {
      await categorie.permissionOverwrites.set(permsCategorie, 'Installation du serveur').catch(() => {});
    } else {
      try {
        categorie = await guilde.channels.create({
          name: cat.nom,
          type: ChannelType.GuildCategory,
          permissionOverwrites: permsCategorie,
          reason: 'Installation du serveur',
        });
        rapport.push(`✅ catégorie **${cat.nom}**`);
      } catch (err) {
        rapport.push(`⛔ catégorie **${cat.nom}** : ${err.message}`);
        continue;
      }
    }
    S[`cat_${cat.cle}`] = categorie.id;

    // ── Ses salons ──────────────────────────────────────────────────────────
    for (const def of cat.salons) {
      const type = plan.TYPES[def.type || 'texte'];

      let salon = memorises[def.cle] ? guilde.channels.cache.get(memorises[def.cle]) : null;
      if (!salon) {
        salon = guilde.channels.cache.find(
          (c) => c.name === def.nom && c.parentId === categorie.id,
        );
      }

      // Un salon n'a d'overwrites propres que si son acces differe de sa categorie.
      const perms = def.acces === cat.acces ? null : permissionsPour(def.acces, R, everyone);

      if (salon) {
        try {
          if (salon.parentId !== categorie.id) await salon.setParent(categorie.id, { lockPermissions: false });
          if (perms) await salon.permissionOverwrites.set(perms, 'Installation du serveur');
          else await salon.lockPermissions();
        } catch (err) {
          ctx.log.warn(`Salon ${def.nom} : ${err.message}`);
        }
        S[def.cle] = salon.id;
        continue;
      }

      try {
        salon = await guilde.channels.create({
          name: def.nom,
          type,
          parent: categorie.id,
          topic: def.sujet && type === ChannelType.GuildText ? couper(def.sujet, 1024) : undefined,
          permissionOverwrites: perms || permsCategorie,
          reason: 'Installation du serveur',
        });
        S[def.cle] = salon.id;
        rapport.push(`✅ salon **${def.nom}**`);
      } catch (err) {
        rapport.push(`⛔ salon **${def.nom}** : ${err.message}`);
        ctx.log.error(`Creation du salon ${def.nom}`, err);
      }
    }
  }

  return S;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Les panneaux (verification, roles, tickets)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Poste — ou remplace — un panneau dans un salon.
 * On memorise l'ID du message pour pouvoir le modifier au lieu d'en empiler dix.
 */
async function poserPanneau(ctx, cleSalon, clePanneau, contenu) {
  const idSalon = ctx.store.config.d.salons?.[cleSalon];
  if (!idSalon) return { ok: false, raison: `salon « ${cleSalon} » introuvable` };

  const salon = await ctx.client.channels.fetch(idSalon).catch(() => null);
  if (!salon?.isTextBased()) return { ok: false, raison: `salon « ${cleSalon} » illisible` };

  ctx.store.config.d.panneaux ||= {};
  const idExistant = ctx.store.config.d.panneaux[clePanneau];

  if (idExistant) {
    const ancien = await salon.messages.fetch(idExistant).catch(() => null);
    if (ancien?.editable) {
      await ancien.edit(contenu);
      return { ok: true, action: 'mis à jour' };
    }
  }

  const message = await salon.send(contenu);
  ctx.store.config.d.panneaux[clePanneau] = message.id;
  ctx.store.config.marquer();
  return { ok: true, action: 'posté' };
}

async function poserTousLesPanneaux(ctx, rapport) {
  const panneaux = [];

  for (const mod of ctx.modules.values()) {
    if (typeof mod.panneau === 'function') panneaux.push(mod);
  }

  for (const mod of panneaux) {
    try {
      const def = await mod.panneau(ctx);
      if (!def) continue;
      const res = await poserPanneau(ctx, def.salon, def.cle, def.contenu);
      rapport.push(res.ok ? `✅ panneau **${def.cle}** ${res.action}` : `⚠️ panneau **${def.cle}** : ${res.raison}`);
    } catch (err) {
      rapport.push(`⛔ panneau de ${mod.id} : ${err.message}`);
      ctx.log.error(`Panneau ${mod.id}`, err);
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  id: 'installation',

  commandes: [
    new SlashCommandBuilder()
      .setName('installer')
      .setDescription('Construit (ou répare) tout le serveur à partir du plan.')
      .setDefaultMemberPermissions(P.Administrator)
      .setDMPermission(false)
      .addBooleanOption((o) => o
        .setName('simulation')
        .setDescription('Affiche ce qui serait fait, sans rien créer.')),

    new SlashCommandBuilder()
      .setName('panneaux')
      .setDescription('Re-poste les panneaux (vérification, rôles, tickets).')
      .setDefaultMemberPermissions(P.Administrator)
      .setDMPermission(false),

    new SlashCommandBuilder()
      .setName('config')
      .setDescription('Affiche ce que le bot a mémorisé du serveur.')
      .setDefaultMemberPermissions(P.ManageGuild)
      .setDMPermission(false),
  ],

  async commande(interaction, ctx) {
    if (interaction.commandName === 'config') return this.montrerConfig(interaction, ctx);
    if (interaction.commandName === 'panneaux') {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const rapport = [];
      await poserTousLesPanneaux(ctx, rapport);
      return interaction.editReply({
        embeds: [embed({ titre: 'Panneaux', texte: rapport.join('\n') || 'Rien à poster.', couleur: 'info' })],
      });
    }

    // ── /installer ────────────────────────────────────────────────────────────
    if (interaction.options.getBoolean('simulation')) {
      const nbSalons = plan.tousLesSalons().length;
      return interaction.reply({
        flags: MessageFlags.Ephemeral,
        embeds: [embed({
          titre: 'Simulation — voici ce que /installer ferait',
          texte: `**${plan.ROLES.length} rôles**, **${plan.CATEGORIES.length} catégories**, `
               + `**${nbSalons} salons**, puis les panneaux.\n\n`
               + 'Rien de ce qui existe déjà ne sera supprimé ni écrasé : les rôles et '
               + 'salons portant le bon nom sont réutilisés, seules les permissions '
               + 'sont réappliquées.',
          champs: plan.CATEGORIES.map((c) => ({
            name: c.nom,
            value: c.salons.map((s) => `\`${s.nom}\``).join('  ') || '—',
          })),
          couleur: 'info',
        })],
      });
    }

    const moi = await interaction.guild.members.fetchMe();
    if (!moi.permissions.has(P.Administrator)) {
      return interaction.reply({
        flags: MessageFlags.Ephemeral,
        embeds: [erreur('Il me faut la permission **Administrateur** pour créer les rôles et '
          + 'les salons. Donne-la-moi, place mon rôle tout en haut de la liste, puis relance.')],
      });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const debut = Date.now();
    const rapport = [];

    try {
      const R = await installerRoles(interaction.guild, ctx, rapport);
      ctx.store.config.d.roles = R;
      ctx.store.config.marquer();

      const S = await installerSalons(interaction.guild, ctx, R, rapport);
      ctx.store.config.d.salons = S;
      ctx.store.config.d.installeLe ||= new Date().toISOString();
      ctx.store.config.marquer();
      ctx.store.config.sauver();

      await poserTousLesPanneaux(ctx, rapport);
      ctx.store.config.sauver();

      const echecs = rapport.filter((l) => l.startsWith('⛔')).length;
      const secondes = ((Date.now() - debut) / 1000).toFixed(1);

      await interaction.editReply({
        embeds: [embed({
          titre: echecs ? `Installation terminée avec ${echecs} erreur(s)` : 'Serveur installé',
          texte: couper(rapport.join('\n'), 4000),
          couleur: echecs ? 'attention' : 'succes',
          pied: `${secondes} s · relance /installer quand tu veux, rien ne sera dupliqué`,
        })],
      });

      ctx.log.info(`/installer termine en ${secondes}s (${echecs} erreurs)`);
    } catch (err) {
      ctx.log.error('Echec de /installer', err);
      await interaction.editReply({
        embeds: [erreur(`L'installation s'est arrêtée : ${err.message}\n\n`
          + couper(rapport.join('\n'), 3000))],
      });
    }
  },

  async montrerConfig(interaction, ctx) {
    const c = ctx.store.config.d;
    const nb = (o) => Object.keys(o || {}).length;
    const ligne = (cle, id) => (id ? `\`${cle}\` → <#${id}>` : `\`${cle}\` → *manquant*`);

    await interaction.reply({
      flags: MessageFlags.Ephemeral,
      embeds: [embed({
        titre: 'Ce que le bot a mémorisé',
        texte: c.installeLe
          ? `Installé le <t:${Math.floor(new Date(c.installeLe).getTime() / 1000)}:D>.`
          : '⚠️ Le serveur n\'a jamais été installé. Tape `/installer`.',
        champs: [
          { name: 'Rôles', value: `${nb(c.roles)} mémorisés`, inline: true },
          { name: 'Salons', value: `${nb(c.salons)} mémorisés`, inline: true },
          { name: 'Panneaux', value: `${nb(c.panneaux)} posés`, inline: true },
          {
            name: 'Salons clés',
            value: couper(['bienvenue', 'general', 'quetes', 'classement', 'alertes', 'logsModeration']
              .map((k) => ligne(k, c.salons?.[k])).join('\n')),
          },
        ],
        couleur: 'info',
      })],
    });
  },

  // Expose l'utilitaire aux autres modules.
  poserPanneau,
};
