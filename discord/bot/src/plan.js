'use strict';

/**
 * LE PLAN DU SERVEUR.
 *
 * Ce fichier est la source unique de verite : la commande /installer lit ces
 * donnees et construit roles, categories, salons et permissions a l'identique.
 * Tu veux renommer un salon, en ajouter un, changer une couleur de role ? Tu
 * modifies ici, tu relances /installer, et le serveur se met a jour — la
 * commande est idempotente, elle ne recree pas ce qui existe deja.
 *
 * Trois principes derriere cette structure, et ils comptent plus que les noms :
 *
 *  1. PEU DE SALONS. Un serveur de 200 membres avec 40 salons est un serveur
 *     mort : la conversation se dilue et chaque salon a l'air vide. On commence
 *     serre, on ouvre quand un sujet deborde vraiment. C'est pour ca qu'il n'y a
 *     pas de #cuisine ni de #animaux ici : tu les ajouteras quand quelqu'un les
 *     reclamera, pas avant.
 *
 *  2. UN CHEMIN, PAS UN ANNUAIRE. Un nouveau arrive, lit, se verifie, se
 *     presente, choisit ses roles, parle. Chaque etape mene a la suivante.
 *
 *  3. LA COMMUNAUTE EST UN ENDROIT, PAS UN CHAT. La categorie « LA COMMUNAUTE »
 *     (vitrine, entraide, quetes, classement) est ce qui te distingue d'un
 *     serveur de discussion generique. C'est la que les gens ont une raison de
 *     revenir demain.
 */

const { ChannelType } = require('discord.js');

// ─────────────────────────────────────────────────────────────────────────────
//  LES ROLES — du plus haut au plus bas dans la hierarchie.
//
//  `cle`    identifiant interne, utilise par le code. Ne le change pas.
//  `nom`    ce que voient les membres. Change-le comme tu veux.
//  `perms`  permissions accordees au niveau du serveur.
//  `hoist`  true = le role est affiche separement dans la liste des membres.
// ─────────────────────────────────────────────────────────────────────────────

const ROLES = [
  // ── Le staff ──────────────────────────────────────────────────────────────
  {
    cle: 'fondateur', nom: '👑 Fondateur', couleur: '#facc15', hoist: true,
    perms: ['Administrator'],
    note: 'Toi. Un seul humain devrait avoir ce role.',
  },
  {
    cle: 'admin', nom: '⚖️ Administration', couleur: '#ef4444', hoist: true,
    perms: [
      'ManageGuild', 'ManageChannels', 'ManageRoles', 'ManageMessages',
      'ManageNicknames', 'KickMembers', 'BanMembers', 'ModerateMembers',
      'ViewAuditLog', 'MentionEveryone', 'ManageEvents', 'ManageThreads',
    ],
    note: 'Deux ou trois personnes maximum, et seulement des gens que tu connais.',
  },
  {
    cle: 'modo', nom: '🛡️ Modération', couleur: '#3b82f6', hoist: true,
    perms: [
      'KickMembers', 'ModerateMembers', 'ManageMessages', 'ManageNicknames',
      'ManageThreads', 'MoveMembers', 'MuteMembers', 'DeafenMembers', 'ViewAuditLog',
    ],
    note: 'Volontairement sans BanMembers ni ManageRoles : un compte de modo qui '
        + 'se fait pirater ne doit pas pouvoir vider le serveur. Les bans passent '
        + 'par /bannir, qui verifie le role et laisse une trace dans les logs.',
  },

  // ── Les roles de reconnaissance (attribues a la main) ──────────────────────
  {
    cle: 'createur', nom: '🎬 Créateur', couleur: '#ec4899', hoist: true, perms: [],
    note: 'Streamers, monteurs, artistes — les gens qui produisent quelque chose.',
  },
  {
    cle: 'ambassadeur', nom: '🤝 Ambassadeur', couleur: '#14b8a6', hoist: true, perms: [],
    note: 'Les membres qui accueillent, repondent, calment le jeu. Ton vivier de '
        + 'futurs modos : ne recrute jamais un modo ailleurs qu\'ici.',
  },

  // ── La progression (attribuee automatiquement par les niveaux) ─────────────
  { cle: 'legende', nom: '🏛️ Légende', couleur: '#a78bfa', hoist: true, perms: [], niveau: 50 },
  { cle: 'pilier', nom: '🔥 Pilier', couleur: '#f97316', hoist: true, perms: [], niveau: 30 },
  { cle: 'regulier', nom: '⭐ Régulier', couleur: '#22d3ee', hoist: true, perms: [], niveau: 15 },
  { cle: 'habitue', nom: '🌱 Habitué', couleur: '#22c55e', hoist: true, perms: [], niveau: 5 },

  // ── Les roles speciaux ────────────────────────────────────────────────────
  {
    cle: 'recruteur', nom: '🚀 Recruteur', couleur: '#eab308', hoist: false, perms: [],
    note: 'Attribue automatiquement a 5 invitations valides.',
  },
  { cle: 'booster', nom: '💎 Booster', couleur: '#f472b6', hoist: false, perms: [] },

  // ── Le role de base ───────────────────────────────────────────────────────
  {
    cle: 'membre', nom: '✅ Membre', couleur: null, hoist: false,
    perms: ['ViewChannel', 'SendMessages', 'ReadMessageHistory', 'Connect', 'Speak'],
    note: 'Donne apres verification. C\'est LUI qui ouvre le serveur, pas @everyone — '
        + 'un raid de comptes non verifies ne voit donc rien a spammer.',
  },

  // ── Les roles de notification (auto-attribuables, mentionnables) ───────────
  { cle: 'notifAnnonces', nom: '📢 Annonces', couleur: '#94a3b8', mentionnable: true, perms: [], menu: 'notifications', description: 'Les annonces importantes du serveur.' },
  { cle: 'notifEvents', nom: '🎉 Events', couleur: '#94a3b8', mentionnable: true, perms: [], menu: 'notifications', description: 'Soirées, tournois, sessions vocales.' },
  { cle: 'notifDrops', nom: '🎁 Drops', couleur: '#94a3b8', mentionnable: true, perms: [], menu: 'notifications', description: 'Concours, giveaways, bons plans.' },

  // ── Les roles d'interets (auto-attribuables, cosmetiques) ─────────────────
  { cle: 'intGaming', nom: '🎮 Gaming', couleur: '#8b5cf6', perms: [], menu: 'interets', description: 'Pour être ping sur les sessions de jeu.' },
  { cle: 'intCrea', nom: '🎨 Création', couleur: '#8b5cf6', perms: [], menu: 'interets', description: 'Dessin, montage, musique, écriture.' },
  { cle: 'intTech', nom: '💻 Tech', couleur: '#8b5cf6', perms: [], menu: 'interets', description: 'Dev, hardware, IA, bidouille.' },
  { cle: 'intChill', nom: '☕ Chill', couleur: '#8b5cf6', perms: [], menu: 'interets', description: 'Discussions calmes, vocal détente.' },

  // ── Les sanctions (tout en bas, sans aucune permission) ───────────────────
  {
    cle: 'silence', nom: '🔇 Silence', couleur: '#6b7280', perms: [],
    note: 'Role de secours. Le vrai mute passe par le timeout natif de Discord, '
        + 'qui survit a une deconnexion et que le membre ne peut pas contourner.',
  },
  {
    cle: 'quarantaine', nom: '🔎 Quarantaine', couleur: '#4b5563', perms: [],
    note: 'Comptes suspects : ils ne voient qu\'un seul salon, le temps qu\'un '
        + 'modo tranche. Beaucoup plus utile qu\'un ban immediat sur un faux positif.',
  },
];

// ─────────────────────────────────────────────────────────────────────────────
//  LES SALONS
//
//  `acces` decide des permissions, et c'est le reglage le plus important :
//    'entree'      @everyone voit (meme non verifie). Lecture seule.
//    'public'      seuls les ✅ Membre voient et ecrivent.
//    'annonce'     les Membre lisent, seul le staff ecrit.
//    'staff'       staff uniquement.
//    'quarantaine' role Quarantaine uniquement.
//    'stats'       visible par tous, personne ne peut se connecter (compteurs).
// ─────────────────────────────────────────────────────────────────────────────

const CATEGORIES = [
  {
    cle: 'entree', nom: '🚪 ENTRÉE', acces: 'entree',
    salons: [
      {
        cle: 'bienvenue', nom: '👋・bienvenue', acces: 'entree',
        sujet: 'Lis, clique sur le bouton, et le serveur s\'ouvre.',
        note: 'Le panneau de verification est poste ici par /panneaux.',
      },
      {
        cle: 'reglement', nom: '📜・règlement', acces: 'entree',
        sujet: 'Les règles. Courtes exprès, pour qu\'elles soient lues.',
      },
      {
        cle: 'annonces', nom: '📢・annonces', acces: 'annonce', annonce: true,
        sujet: 'Les annonces officielles. Rare, donc lu.',
      },
      {
        cle: 'roles', nom: '🎭・choisis-tes-rôles', acces: 'annonce', sansXp: true,
        sujet: 'Tes notifications et tes centres d\'intérêt. Tu peux changer quand tu veux.',
        note: 'Dans l\'ENTREE pour que le parcours reste groupe, mais en acces '
            + '« annonce » : un compte non verifie ne le voit pas.',
      },
      {
        cle: 'majServeur', nom: '🆕・nouveautés', acces: 'annonce',
        sujet: 'Ce qui change sur le serveur : salons, règles, events.',
        note: 'Sous-estime : montrer que le serveur bouge retient enormement.',
      },
    ],
  },

  {
    cle: 'place', nom: '💬 LA PLACE', acces: 'public',
    salons: [
      { cle: 'general', nom: '💬・général', acces: 'public', sujet: 'Le salon principal. Tout le reste est une exception.' },
      { cle: 'horsSujet', nom: '🎲・hors-sujet', acces: 'public', sujet: 'Le débordement du général.' },
      { cle: 'memes', nom: '😂・memes', acces: 'public', sujet: 'Memes. Aucun XP ici, exprès.', sansXp: true },
      { cle: 'photos', nom: '📸・vos-photos', acces: 'public', sujet: 'Votre setup, votre chat, votre assiette.' },
      { cle: 'musique', nom: '🎵・musique', acces: 'public', sujet: 'Ce que vous écoutez.' },
      {
        cle: 'commandes', nom: '🤖・commandes-bot', acces: 'public', sansXp: true,
        sujet: 'Les commandes des bots, pour ne pas polluer le général.',
      },
    ],
  },

  {
    cle: 'communaute', nom: '🚀 LA COMMUNAUTÉ', acces: 'public',
    note: 'La categorie qui fait la difference. Ne la supprime pas.',
    salons: [
      {
        cle: 'presentations', nom: '🙋・présentations', acces: 'public', bonusXp: 2,
        sujet: 'Qui tu es, en trois lignes. Souhaite la bienvenue aux autres.',
        note: 'XP double : se presenter et accueillir sont les deux gestes qui '
            + 'transforment un visiteur en membre.',
      },
      {
        cle: 'vitrine', nom: '🏆・vitrine', acces: 'public', bonusXp: 3,
        sujet: 'Ce que vous faites : projets, dessins, clips, scores, réussites.',
        note: 'Le salon le plus important du serveur. Un serveur ou les gens '
            + 'montrent ce qu\'ils font est un serveur dont on parle a l\'exterieur.',
      },
      {
        cle: 'entraide', nom: '🆘・entraide', acces: 'public', bonusXp: 3,
        sujet: 'Pose ta question. Quelqu\'un saura.',
        note: 'XP triple : repondre a quelqu\'un vaut plus que dire « gm ».',
      },
      {
        cle: 'quetes', nom: '🎯・quêtes-du-jour', acces: 'annonce', sansXp: true,
        sujet: 'Tes 3 quêtes du jour. /quetes pour voir les tiennes.',
      },
      {
        cle: 'classement', nom: '📊・classement', acces: 'annonce', sansXp: true,
        sujet: 'Le classement de la saison. Il se remet à zéro — tout le monde a sa chance.',
      },
      {
        cle: 'parrainage', nom: '🤝・parrainage', acces: 'annonce', sansXp: true,
        sujet: 'Qui fait grandir le serveur. /parrainage pour ton lien et ton score.',
      },
    ],
  },

  {
    cle: 'vocal', nom: '🎙️ VOCAL', acces: 'public',
    salons: [
      {
        cle: 'hubVocal', nom: '➕・Créer un salon', type: 'vocal', acces: 'public',
        note: 'Le hub. On s\'y connecte, le bot cree un vocal perso et t\'y deplace.',
      },
      { cle: 'vocalGeneral', nom: '🔊 Général', type: 'vocal', acces: 'public' },
      { cle: 'vocalChill', nom: '☕ Chill', type: 'vocal', acces: 'public' },
      { cle: 'vocalFocus', nom: '📚 Focus', type: 'vocal', acces: 'public', note: 'Travail silencieux, camera libre.' },
      { cle: 'scene', nom: '🎤 Scène', type: 'scene', acces: 'public', note: 'Pour les events : seuls les orateurs parlent.' },
    ],
  },

  {
    cle: 'events', nom: '🎉 ÉVÉNEMENTS', acces: 'public',
    salons: [
      { cle: 'evenements', nom: '📅・événements', acces: 'annonce', sujet: 'Ce qui arrive. Prends le rôle 🎉 Events pour être prévenu.' },
      { cle: 'inscriptions', nom: '✅・inscriptions', acces: 'public', sujet: 'Inscris-toi aux events ici.' },
      { cle: 'resultats', nom: '🥇・résultats', acces: 'annonce', sujet: 'Les gagnants, les scores, les rediffs.' },
    ],
  },

  {
    cle: 'meta', nom: '🛠️ LE SERVEUR', acces: 'public',
    salons: [
      { cle: 'suggestions', nom: '💡・suggestions', acces: 'public', sansXp: true, sujet: 'Une idée pour le serveur ? /suggestion' },
      { cle: 'signalements', nom: '🐞・bugs-et-signalements', acces: 'public', sansXp: true, sujet: 'Un bug, un souci, un comportement à signaler.' },
      { cle: 'support', nom: '🎫・support', acces: 'public', sansXp: true, sujet: 'Besoin de parler au staff en privé ? Ouvre un ticket.' },
    ],
  },

  {
    cle: 'staff', nom: '🔒 STAFF', acces: 'staff',
    salons: [
      { cle: 'staffGeneral', nom: '🧑‍✈️・staff', acces: 'staff', sujet: 'Le salon du staff.' },
      { cle: 'logsModeration', nom: '📋・logs-modération', acces: 'staff', sujet: 'Sanctions, avertissements, suppressions.' },
      { cle: 'logsServeur', nom: '📡・logs-serveur', acces: 'staff', sujet: 'Arrivées, départs, changements de rôles et de salons.' },
      { cle: 'alertes', nom: '🚨・alertes', acces: 'staff', sujet: 'Anti-raid, scams, comptes suspects. À surveiller.' },
      { cle: 'archivesTickets', nom: '🗃️・archives-tickets', acces: 'staff', sujet: 'Les transcriptions des tickets fermés.' },
      { cle: 'vocalStaff', nom: '🔒 Vocal staff', type: 'vocal', acces: 'staff' },
    ],
  },

  {
    cle: 'tickets', nom: '🎫 TICKETS', acces: 'staff',
    note: 'Vide au depart : chaque ticket ouvert cree un salon ici, visible du '
        + 'demandeur et du staff uniquement.',
    salons: [],
  },

  {
    cle: 'quarantaine', nom: '🔎 QUARANTAINE', acces: 'quarantaine',
    note: 'Ou atterrissent les comptes suspects. Invisible pour tout le monde.',
    salons: [
      {
        cle: 'salonQuarantaine', nom: '🔎・quarantaine', acces: 'quarantaine',
        sujet: 'Ton compte a été mis de côté le temps d\'une vérification. Un modo arrive.',
      },
    ],
  },

  {
    cle: 'stats', nom: '📊 STATISTIQUES', acces: 'stats',
    note: 'Compteurs mis a jour toutes les 10 min (limite de Discord sur le renommage).',
    salons: [
      { cle: 'statMembres', nom: '👥 Membres : —', type: 'vocal', acces: 'stats' },
      { cle: 'statEnLigne', nom: '🟢 En ligne : —', type: 'vocal', acces: 'stats' },
      { cle: 'statBoosts', nom: '💎 Boosts : —', type: 'vocal', acces: 'stats' },
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
//  REGLAGES DU GAMEPLAY
// ─────────────────────────────────────────────────────────────────────────────

const REGLAGES = {
  niveaux: {
    xpMin: 15,
    xpMax: 25,
    delaiSecondes: 60,      // un seul gain d'XP par minute
    longueurMin: 8,         // en dessous, le message ne rapporte rien
    plafondQuotidien: 900,  // ~40 messages utiles par jour, apres c'est du farm
    xpParReaction: 3,       // XP recu quand ON reagit a TON message
    plafondReactionsJour: 30,
    xpVocalParMinute: 4,    // seulement si vous etes >= 2, non mute
  },
  saison: {
    dureeJours: 42,         // six semaines
    recompenseTop: 10,      // les 10 premiers gagnent un role commemoratif
  },
  parrainage: {
    ageCompteMinJours: 7,   // un compte plus jeune ne compte pas comme invitation valide
    seuilRecruteur: 5,
    delaiDepartHeures: 24,  // parti en moins de 24 h = invitation retiree
  },
  protection: {
    raidJoins: 8,           // 8 arrivees...
    raidFenetreSecondes: 20, // ...en 20 s declenche le mode raid
    spamMessages: 6,        // 6 messages...
    spamFenetreSecondes: 7,  // ...en 7 s = timeout
    mentionsMax: 6,         // au-dela = suppression + timeout
    ageCompteSuspectJours: 3,
    timeoutSpamMinutes: 10,
  },
  vocauxTemporaires: {
    modele: '🔊 Salon de {pseudo}',
    limiteParDefaut: 0,     // 0 = illimite
  },
};

/** Les types de salons Discord, traduits. */
const TYPES = {
  texte: ChannelType.GuildText,
  annonce: ChannelType.GuildAnnouncement,
  vocal: ChannelType.GuildVoice,
  scene: ChannelType.GuildStageVoice,
  forum: ChannelType.GuildForum,
};

/**
 * Tous les salons a plat, avec leur categorie.
 * Memoise : cette fonction est appelee a chaque message pour savoir si le salon
 * rapporte de l'XP, et le plan ne change pas en cours d'execution.
 */
let _salonsAPlat = null;
function tousLesSalons() {
  _salonsAPlat ||= CATEGORIES.flatMap((cat) => cat.salons.map((s) => ({ ...s, categorie: cat.cle })));
  return _salonsAPlat;
}

/** Index cle → salon, pour les recherches dans le chemin critique. */
let _indexSalons = null;
function salon(cle) {
  _indexSalons ||= new Map(tousLesSalons().map((s) => [s.cle, s]));
  return _indexSalons.get(cle);
}

/** Les roles de progression, du plus haut niveau au plus bas. */
function rolesDeProgression() {
  return ROLES.filter((r) => typeof r.niveau === 'number').sort((a, b) => b.niveau - a.niveau);
}

/** Les roles auto-attribuables d'un menu donne. */
function rolesDeMenu(menu) {
  return ROLES.filter((r) => r.menu === menu);
}

const role = (cle) => ROLES.find((r) => r.cle === cle);

module.exports = {
  ROLES, CATEGORIES, REGLAGES, TYPES,
  tousLesSalons, rolesDeProgression, rolesDeMenu, role, salon,
};
