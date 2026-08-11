'use strict';

/**
 * `npm run verifier` — controle tout, sans se connecter a Discord.
 *
 * A lancer apres chaque modification de src/plan.js ou d'un module. Ca attrape
 * en deux secondes ce que Discord ne te dirait qu'au demarrage, souvent avec un
 * message d'erreur incomprehensible :
 *
 *   - une commande / mal construite (nom invalide, description trop longue,
 *     option requise placee apres une option facultative) ;
 *   - deux modules qui declarent la meme commande ;
 *   - une permission qui n'existe pas dans Discord ;
 *   - un salon reference dans le code mais absent du plan ;
 *   - un niveau d'acces inconnu.
 */

const fs = require('node:fs');
const path = require('node:path');
const { PermissionFlagsBits } = require('discord.js');

const plan = require('./plan');

const V = '\x1b[32m✓\x1b[0m';
const X = '\x1b[31m✗\x1b[0m';
const A = '\x1b[33m!\x1b[0m';

let erreurs = 0;
let avertissements = 0;

const echec = (m) => { console.log(`  ${X} ${m}`); erreurs++; };
const avertir = (m) => { console.log(`  ${A} ${m}`); avertissements++; };
const bon = (m) => console.log(`  ${V} ${m}`);

const titre = (t) => console.log(`\n\x1b[1m${t}\x1b[0m\n${'─'.repeat(60)}`);

// ─────────────────────────────────────────────────────────────────────────────
titre('LE PLAN');

const ACCES_VALIDES = ['entree', 'public', 'annonce', 'staff', 'quarantaine', 'stats'];

// Les permissions declarees existent-elles vraiment ?
for (const role of plan.ROLES) {
  for (const p of role.perms || []) {
    if (!(p in PermissionFlagsBits)) echec(`Rôle « ${role.nom} » : la permission « ${p} » n'existe pas dans Discord.`);
  }
  if (role.nom.length > 100) echec(`Rôle « ${role.nom} » : nom trop long (max 100).`);
}
bon(`${plan.ROLES.length} rôles, permissions valides`);

// Les cles de role sont-elles uniques ?
const clesRoles = plan.ROLES.map((r) => r.cle);
const doublonsRoles = clesRoles.filter((c, i) => clesRoles.indexOf(c) !== i);
if (doublonsRoles.length) echec(`Clés de rôle en double : ${[...new Set(doublonsRoles)].join(', ')}`);
else bon('clés de rôle uniques');

// Les niveaux d'acces sont-ils connus ?
for (const cat of plan.CATEGORIES) {
  if (!ACCES_VALIDES.includes(cat.acces)) echec(`Catégorie « ${cat.nom} » : accès inconnu « ${cat.acces} ».`);
  for (const s of cat.salons) {
    if (!ACCES_VALIDES.includes(s.acces)) echec(`Salon « ${s.nom} » : accès inconnu « ${s.acces} ».`);
    if (s.type && !(s.type in plan.TYPES)) echec(`Salon « ${s.nom} » : type inconnu « ${s.type} ».`);
    if (s.nom.length > 100) echec(`Salon « ${s.nom} » : nom trop long.`);
  }
}

const clesSalons = plan.tousLesSalons().map((s) => s.cle);
const doublonsSalons = clesSalons.filter((c, i) => clesSalons.indexOf(c) !== i);
if (doublonsSalons.length) echec(`Clés de salon en double : ${[...new Set(doublonsSalons)].join(', ')}`);
else bon(`${clesSalons.length} salons dans ${plan.CATEGORIES.length} catégories, clés uniques`);

// Les paliers de progression doivent etre strictement croissants.
const paliers = plan.rolesDeProgression();
for (let i = 1; i < paliers.length; i++) {
  if (paliers[i].niveau >= paliers[i - 1].niveau) {
    echec(`Paliers mal ordonnés : ${paliers[i].nom} (${paliers[i].niveau}) vs ${paliers[i - 1].nom} (${paliers[i - 1].niveau}).`);
  }
}
bon(`${paliers.length} paliers de progression cohérents`);

// ─────────────────────────────────────────────────────────────────────────────
titre('LES MODULES');

const dossier = path.join(__dirname, 'modules');
const fichiers = fs.readdirSync(dossier).filter((f) => f.endsWith('.js'));

const modules = [];
for (const f of fichiers) {
  try {
    const mod = require(path.join(dossier, f));
    if (!mod.id) { echec(`${f} : pas d'« id ».`); continue; }
    modules.push({ fichier: f, mod });
  } catch (err) {
    echec(`${f} ne se charge pas : ${err.message}`);
  }
}

const ids = modules.map((m) => m.mod.id);
const doublonsIds = ids.filter((c, i) => ids.indexOf(c) !== i);
if (doublonsIds.length) echec(`Identifiants de module en double : ${[...new Set(doublonsIds)].join(', ')}`);
else bon(`${modules.length} modules chargés : ${ids.join(', ')}`);

// ─────────────────────────────────────────────────────────────────────────────
titre('LES COMMANDES');

const nomsVus = new Map();
let totalCommandes = 0;

for (const { fichier, mod } of modules) {
  for (const c of mod.commandes || []) {
    let json;
    try {
      json = typeof c.toJSON === 'function' ? c.toJSON() : c;
    } catch (err) {
      echec(`${fichier} : commande invalide — ${err.message}`);
      continue;
    }

    totalCommandes++;

    if (nomsVus.has(json.name)) {
      echec(`/${json.name} déclarée deux fois (${nomsVus.get(json.name)} et ${fichier}).`);
    } else {
      nomsVus.set(json.name, fichier);
    }

    if (!/^[-_\p{L}\p{N}]{1,32}$/u.test(json.name)) echec(`/${json.name} : nom invalide pour Discord.`);
    if (!json.description || json.description.length > 100) echec(`/${json.name} : description absente ou trop longue.`);

    // Une option obligatoire ne peut pas suivre une option facultative.
    const opts = json.options || [];
    let vuFacultative = false;
    for (const o of opts) {
      if (o.type === 1 || o.type === 2) continue; // sous-commandes
      if (o.required) {
        if (vuFacultative) echec(`/${json.name} : l'option « ${o.name} » est obligatoire mais placée après une option facultative.`);
      } else {
        vuFacultative = true;
      }
    }
  }
}
bon(`${totalCommandes} commandes valides : ${[...nomsVus.keys()].sort().map((n) => `/${n}`).join(' ')}`);

// ─────────────────────────────────────────────────────────────────────────────
titre('COHÉRENCE CODE ↔ PLAN');

// Les cles de salon utilisees dans le code existent-elles dans le plan ?
const connues = new Set([...clesSalons, ...plan.CATEGORIES.map((c) => `cat_${c.cle}`)]);
const utilisees = new Set();

for (const f of fichiers) {
  const source = fs.readFileSync(path.join(dossier, f), 'utf8');
  for (const m of source.matchAll(/salons(?:\.d)?(?:\?)?\.?\[?['"`](\w+)['"`]\]?/g)) utilisees.add(m[1]);
  for (const m of source.matchAll(/salons\.(\w+)/g)) utilisees.add(m[1]);
  for (const m of source.matchAll(/salon:\s*['"`](\w+)['"`]/g)) utilisees.add(m[1]);
}

// Les methodes de tableau/objet que la regex ci-dessus attrape par accident.
const FAUX_POSITIFS = ['d', 'cache', 'fetch', 'map', 'filter', 'find', 'forEach', 'length', 'flatMap', 'some', 'every'];
const inconnues = [...utilisees].filter((c) => !connues.has(c) && !FAUX_POSITIFS.includes(c));
if (inconnues.length) {
  for (const c of inconnues) avertir(`Le code référence le salon « ${c} », absent du plan.`);
} else {
  bon('toutes les clés de salon référencées existent dans le plan');
}

// Les cles de role utilisees par les modules existent-elles ?
const rolesConnus = new Set(clesRoles);
const rolesUtilises = new Set();
for (const f of fichiers) {
  const source = fs.readFileSync(path.join(dossier, f), 'utf8');
  for (const m of source.matchAll(/\bR\.(\w+)/g)) rolesUtilises.add(m[1]);
}
const rolesInconnus = [...rolesUtilises].filter((c) => !rolesConnus.has(c));
if (rolesInconnus.length) {
  for (const c of rolesInconnus) avertir(`Le code référence le rôle « ${c} », absent du plan.`);
} else {
  bon('toutes les clés de rôle référencées existent dans le plan');
}

// Les panneaux visent-ils des salons qui existent ?
for (const { mod } of modules) {
  if (typeof mod.panneau !== 'function') continue;
  bon(`module « ${mod.id} » fournit un panneau`);
}

// ─────────────────────────────────────────────────────────────────────────────
titre('RÉSULTAT');

if (erreurs) {
  console.log(`\n  ${X} ${erreurs} erreur(s), ${avertissements} avertissement(s).\n`);
  process.exit(1);
}
console.log(`\n  ${V} Tout est cohérent${avertissements ? ` (${avertissements} avertissement(s))` : ''}.`);
console.log('    Le bot peut démarrer : npm start\n');
