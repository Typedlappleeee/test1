'use strict';

/**
 * Stockage JSON minimaliste.
 *
 * Pas de base de donnees a installer : chaque « collection » est un fichier
 * JSON dans le dossier de donnees. Les ecritures sont regroupees (debounce)
 * puis ecrites de facon atomique (fichier temporaire + rename), ce qui evite
 * de se retrouver avec un JSON tronque si le bot se coupe pendant la sauvegarde.
 *
 * Pour une communaute de quelques milliers de membres c'est largement suffisant.
 * Si tu depasses ca, remplace ce fichier par SQLite : le reste du bot ne parle
 * qu'aux methodes ci-dessous.
 */

const fs = require('node:fs');
const path = require('node:path');

const DELAI_SAUVEGARDE = 2000;

class Collection {
  constructor(dossier, nom, defaut = {}) {
    this.nom = nom;
    this.fichier = path.join(dossier, `${nom}.json`);
    this.defaut = defaut;
    this.d = this._charger();
    this._timer = null;
    this._sale = false;
  }

  _charger() {
    try {
      const brut = fs.readFileSync(this.fichier, 'utf8');
      const parse = JSON.parse(brut);
      return { ...structuredClone(this.defaut), ...parse };
    } catch (err) {
      if (err.code !== 'ENOENT') {
        // Fichier corrompu : on le met de cote plutot que de l'ecraser en silence.
        const secours = `${this.fichier}.corrompu-${Date.now()}`;
        try {
          fs.renameSync(this.fichier, secours);
          console.warn(`[store] ${this.nom}.json illisible, mis de cote dans ${secours}`);
        } catch { /* tant pis */ }
      }
      return structuredClone(this.defaut);
    }
  }

  /** Marque la collection comme modifiee ; la sauvegarde part au bout de 2 s. */
  marquer() {
    this._sale = true;
    if (this._timer) return;
    this._timer = setTimeout(() => {
      this._timer = null;
      this.sauver();
    }, DELAI_SAUVEGARDE);
    if (this._timer.unref) this._timer.unref();
  }

  /** Ecriture atomique immediate. */
  sauver() {
    if (!this._sale) return;
    fs.mkdirSync(path.dirname(this.fichier), { recursive: true });
    const tmp = `${this.fichier}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.d, null, 2));
    fs.renameSync(tmp, this.fichier);
    this._sale = false;
  }

  /** Renvoie l'entree `cle`, en la creant a partir de `defaut` si absente. */
  entree(cle, defaut = {}) {
    if (!this.d[cle]) {
      this.d[cle] = structuredClone(defaut);
      this.marquer();
    }
    return this.d[cle];
  }

  supprimer(cle) {
    if (cle in this.d) {
      delete this.d[cle];
      this.marquer();
    }
  }
}

class Store {
  constructor(dossier) {
    this.dossier = dossier;
    fs.mkdirSync(dossier, { recursive: true });
    this._collections = new Map();

    // Les collections du bot.
    this.config = this.collection('config');       // IDs des salons/roles, reglages
    this.membres = this.collection('membres');     // xp, niveau, quetes, stats
    this.parrainage = this.collection('parrainage'); // qui a invite qui
    this.tickets = this.collection('tickets');     // tickets ouverts
    this.suggestions = this.collection('suggestions');
    this.sanctions = this.collection('sanctions'); // avertissements
    this.saisons = this.collection('saisons');     // archives des classements
  }

  collection(nom, defaut = {}) {
    if (!this._collections.has(nom)) {
      this._collections.set(nom, new Collection(this.dossier, nom, defaut));
    }
    return this._collections.get(nom);
  }

  /** Sauve tout, tout de suite. Appele a l'arret du bot. */
  toutSauver() {
    for (const c of this._collections.values()) {
      try {
        c.sauver();
      } catch (err) {
        console.error(`[store] echec sauvegarde ${c.nom}:`, err.message);
      }
    }
  }
}

module.exports = { Store, Collection };
