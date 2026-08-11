'use strict';

/**
 * Le point d'entree du bot.
 *
 * Il ne contient aucune fonctionnalite : il branche les modules de src/modules/
 * et distribue les evenements. Pour ajouter une fonctionnalite, tu crees un
 * fichier dans src/modules/ — il sera charge automatiquement au demarrage.
 *
 * Un module exporte :
 *   {
 *     id: 'niveaux',                        // prefixe des customId de ses boutons
 *     commandes: [SlashCommandBuilder, ...] // ses commandes /
 *     async init(ctx) {}                    // appele une fois, au demarrage
 *     async commande(interaction, ctx) {}   // une commande / lui est adressee
 *     async composant(interaction, ctx) {}  // un bouton / menu / modal lui est adresse
 *     evenements: { messageCreate: async (ctx, message) => {} }
 *   }
 */

require('dotenv').config();

const fs = require('node:fs');
const path = require('node:path');
const { Client, GatewayIntentBits, Partials, Events, MessageFlags, REST, Routes } = require('discord.js');

const { Store } = require('./core/store');
const { Log } = require('./core/log');
const theme = require('./core/theme');

// ─────────────────────────────────────────────────────────────────────────────
//  Configuration et verifications de demarrage
// ─────────────────────────────────────────────────────────────────────────────

const config = {
  token: process.env.DISCORD_TOKEN,
  clientId: process.env.DISCORD_CLIENT_ID,
  guildId: process.env.DISCORD_GUILD_ID,
  nomCommunaute: process.env.NOM_COMMUNAUTE || 'la communauté',
  dossierDonnees: path.resolve(process.env.DOSSIER_DONNEES || path.join(__dirname, '..', 'donnees')),
  commandesGlobales: process.env.COMMANDES_GLOBALES === '1',
  intentPresences: process.env.INTENT_PRESENCES === '1',
};

theme.definirCouleurPrincipale(process.env.COULEUR_PRINCIPALE);

const log = new Log({ niveau: process.env.NIVEAU_LOG || 'info' });

function verifierConfig() {
  const manquants = [];
  if (!config.token) manquants.push('DISCORD_TOKEN');
  if (!config.clientId) manquants.push('DISCORD_CLIENT_ID');
  if (!config.guildId && !config.commandesGlobales) manquants.push('DISCORD_GUILD_ID');

  if (manquants.length) {
    console.error(`
⛔ Configuration incomplete.

Il manque : ${manquants.join(', ')}

  1. Copie le fichier .env.example en .env
  2. Remplis les valeurs (le README explique ou les trouver)
  3. Relance : npm start
`);
    process.exit(1);
  }

  if (!/^[\w-]{20,}\.[\w-]{5,}\.[\w-]{20,}$/.test(config.token)) {
    console.warn('⚠️  Le DISCORD_TOKEN n\'a pas la forme habituelle d\'un token. '
      + 'Si la connexion echoue, regenere-le dans le Developer Portal.');
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  Le client
// ─────────────────────────────────────────────────────────────────────────────

function creerClient() {
  const intents = [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,        // privilegie — a activer dans le portail
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,      // privilegie — a activer dans le portail
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildInvites,
    GatewayIntentBits.GuildModeration,
  ];
  // Presences est le 3e intent privilegie. Il ne sert qu'au compteur « En ligne ».
  // Laisse-le desactive si tu ne l'as pas coche dans le portail : demander un
  // intent non autorise fait echouer la connexion entiere.
  if (config.intentPresences) intents.push(GatewayIntentBits.GuildPresences);

  return new Client({
    intents,
    partials: [Partials.Message, Partials.Channel, Partials.Reaction, Partials.GuildMember, Partials.User],
    allowedMentions: { parse: ['users', 'roles'], repliedUser: false },
  });
}

// ─────────────────────────────────────────────────────────────────────────────
//  Chargement des modules
// ─────────────────────────────────────────────────────────────────────────────

function chargerModules() {
  const dossier = path.join(__dirname, 'modules');
  if (!fs.existsSync(dossier)) return [];

  const modules = [];
  for (const fichier of fs.readdirSync(dossier).filter((f) => f.endsWith('.js')).sort()) {
    try {
      const mod = require(path.join(dossier, fichier));
      if (!mod?.id) {
        log.warn(`Module ignore (pas d'« id ») : ${fichier}`);
        continue;
      }
      modules.push(mod);
      log.debug(`Module charge : ${mod.id}`);
    } catch (err) {
      log.error(`Impossible de charger le module ${fichier}`, err);
    }
  }
  return modules;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Enregistrement des commandes /
// ─────────────────────────────────────────────────────────────────────────────

async function enregistrerCommandes(modules) {
  const commandes = [];
  const vues = new Map();

  for (const mod of modules) {
    for (const c of mod.commandes || []) {
      const json = typeof c.toJSON === 'function' ? c.toJSON() : c;
      if (vues.has(json.name)) {
        log.warn(`Commande /${json.name} definie deux fois (${vues.get(json.name)} et ${mod.id}) — la seconde est ignoree.`);
        continue;
      }
      vues.set(json.name, mod.id);
      commandes.push(json);
    }
  }

  const rest = new REST({ version: '10' }).setToken(config.token);
  const route = config.commandesGlobales
    ? Routes.applicationCommands(config.clientId)
    : Routes.applicationGuildCommands(config.clientId, config.guildId);

  await rest.put(route, { body: commandes });
  log.info(`${commandes.length} commandes enregistrees (${config.commandesGlobales ? 'global' : 'serveur'}).`);
  return vues;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Demarrage
// ─────────────────────────────────────────────────────────────────────────────

async function demarrer() {
  verifierConfig();

  const store = new Store(config.dossierDonnees);
  const client = creerClient();
  const modules = chargerModules();

  if (!modules.length) {
    log.error('Aucun module chargé. Le bot n\'aurait rien a faire — arret.');
    process.exit(1);
  }

  const parId = new Map(modules.map((m) => [m.id, m]));
  const ctx = { client, store, log, config, theme, modules: parId };

  log.brancher(client, store);

  // ── Les commandes / ────────────────────────────────────────────────────────
  const proprietaire = await enregistrerCommandes(modules).catch((err) => {
    log.error('Echec de l\'enregistrement des commandes', err);
    if (err.status === 401) {
      console.error('\n⛔ Token refuse par Discord. Regenere-le dans le Developer Portal.\n');
      process.exit(1);
    }
    return new Map();
  });

  // ── Routage des interactions ───────────────────────────────────────────────
  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      if (interaction.isChatInputCommand()) {
        const mod = parId.get(proprietaire.get(interaction.commandName));
        if (!mod?.commande) return;
        await mod.commande(interaction, ctx);
        return;
      }

      if (interaction.isAutocomplete()) {
        const mod = parId.get(proprietaire.get(interaction.commandName));
        if (mod?.autocompletion) await mod.autocompletion(interaction, ctx);
        return;
      }

      // Boutons, menus, modals : le customId commence par l'id du module.
      if (interaction.isButton() || interaction.isAnySelectMenu() || interaction.isModalSubmit()) {
        const mod = parId.get(String(interaction.customId).split(':')[0]);
        if (mod?.composant) await mod.composant(interaction, ctx);
      }
    } catch (err) {
      log.error(`Erreur sur l'interaction ${interaction.commandName || interaction.customId}`, err);
      await repondreErreur(interaction);
    }
  });

  // ── Distribution des evenements Discord aux modules ────────────────────────
  const evenements = new Map();
  for (const mod of modules) {
    for (const [nom, gestionnaire] of Object.entries(mod.evenements || {})) {
      if (!evenements.has(nom)) evenements.set(nom, []);
      evenements.get(nom).push({ mod, gestionnaire });
    }
  }

  for (const [nom, gestionnaires] of evenements) {
    client.on(nom, async (...args) => {
      for (const { mod, gestionnaire } of gestionnaires) {
        try {
          await gestionnaire(ctx, ...args);
        } catch (err) {
          log.error(`Erreur dans ${mod.id}.${nom}`, err);
        }
      }
    });
  }

  // ── Une fois connecte ──────────────────────────────────────────────────────
  client.once(Events.ClientReady, async (c) => {
    log.info(`Connecte en tant que ${c.user.tag}`);

    const guilde = c.guilds.cache.get(config.guildId);
    if (!guilde) {
      log.warn(`Le bot n'est pas sur le serveur ${config.guildId}. Invite-le, puis relance.`);
    } else {
      log.info(`Serveur : ${guilde.name} — ${guilde.memberCount} membres`);
      const moi = await guilde.members.fetchMe();
      if (!moi.permissions.has('Administrator')) {
        log.warn('Le bot n\'a pas la permission Administrateur. /installer echouera. '
          + 'Verifie aussi que son role est bien AU-DESSUS des roles qu\'il doit donner.');
      }
    }

    for (const mod of modules) {
      try {
        await mod.init?.(ctx);
      } catch (err) {
        log.error(`Echec de l'initialisation du module ${mod.id}`, err);
      }
    }

    c.user.setPresence({
      activities: [{ name: `${config.nomCommunaute} · /aide`, type: 3 }],
      status: 'online',
    });

    log.info('Bot pret. Si c\'est ta premiere fois : tape /installer sur le serveur.');
  });

  // ── Arret propre : on n'abandonne aucune donnee ────────────────────────────
  let arretEnCours = false;
  const arreter = (signal) => {
    if (arretEnCours) return;
    arretEnCours = true;
    log.info(`${signal} recu — sauvegarde et arret.`);
    store.toutSauver();
    client.destroy();
    process.exit(0);
  };
  process.on('SIGINT', () => arreter('SIGINT'));
  process.on('SIGTERM', () => arreter('SIGTERM'));

  process.on('unhandledRejection', (err) => log.error('Promesse rejetee sans gestionnaire', err));
  process.on('uncaughtException', (err) => {
    log.error('Exception non rattrapee', err);
    store.toutSauver();
    process.exit(1);
  });

  // Filet de securite : sauvegarde complete toutes les 5 minutes.
  setInterval(() => store.toutSauver(), 5 * 60 * 1000).unref();

  await client.login(config.token).catch((err) => {
    if (String(err.message).includes('disallowed intents')) {
      console.error(`
⛔ Discord refuse les « intents privilegies ».

Va sur https://discord.com/developers/applications → ton application → Bot,
et active :
    ✅ SERVER MEMBERS INTENT
    ✅ MESSAGE CONTENT INTENT
${config.intentPresences ? '    ✅ PRESENCE INTENT\n' : ''}
Puis relance le bot.
`);
      process.exit(1);
    }
    throw err;
  });
}

/** Repond a une interaction qui a plante, sans jamais planter a son tour. */
async function repondreErreur(interaction) {
  const contenu = {
    embeds: [theme.erreur('Une erreur est survenue. Le staff a été prévenu dans les logs.')],
    flags: MessageFlags.Ephemeral,
  };
  try {
    if (interaction.deferred || interaction.replied) await interaction.followUp(contenu);
    else await interaction.reply(contenu);
  } catch { /* l'interaction a expire — rien a faire */ }
}

demarrer().catch((err) => {
  console.error('Echec du demarrage :', err);
  process.exit(1);
});
