'use strict';

/**
 * Les logs.
 *
 * Deux destinations : la console (pour toi, quand tu debugues) et des salons
 * Discord (pour ton staff). Les envois Discord sont mis en file et vides par
 * paquets, pour ne jamais se faire rate-limit meme pendant un raid — c'est
 * exactement le moment ou tu as le plus besoin des logs.
 */

const { embed } = require('./theme');

const NIVEAUX = { debug: 10, info: 20, warn: 30, error: 40 };
const COULEUR_CONSOLE = { debug: '\x1b[90m', info: '\x1b[36m', warn: '\x1b[33m', error: '\x1b[31m' };
const RESET = '\x1b[0m';

class Log {
  constructor({ niveau = 'info' } = {}) {
    this.seuil = NIVEAUX[niveau] ?? NIVEAUX.info;
    this.client = null;
    this.store = null;
    this._file = [];
    this._vidageProgramme = false;
  }

  /** Branche le logger sur Discord une fois le client pret. */
  brancher(client, store) {
    this.client = client;
    this.store = store;
  }

  _console(niveau, message, extra) {
    if (NIVEAUX[niveau] < this.seuil) return;
    const heure = new Date().toISOString().slice(11, 19);
    const couleur = COULEUR_CONSOLE[niveau] || '';
    console.log(`${couleur}[${heure}] ${niveau.toUpperCase().padEnd(5)}${RESET} ${message}`);
    if (extra) console.log(extra);
  }

  debug(m, e) { this._console('debug', m, e); }
  info(m, e) { this._console('info', m, e); }
  warn(m, e) { this._console('warn', m, e); }
  error(m, e) { this._console('error', m, e?.stack || e); }

  /**
   * Envoie un embed dans un salon de logs.
   * @param {'moderation'|'serveur'|'alertes'} type quel salon
   */
  discord(type, contenu) {
    if (!this.client) return;
    this._file.push({ type, contenu });
    if (this._vidageProgramme) return;
    this._vidageProgramme = true;
    setTimeout(() => this._vider(), 1200).unref?.();
  }

  async _vider() {
    this._vidageProgramme = false;
    const lot = this._file.splice(0, this._file.length);
    if (!lot.length) return;

    // Regroupe par salon : jusqu'a 10 embeds par message Discord.
    const parType = new Map();
    for (const { type, contenu } of lot) {
      if (!parType.has(type)) parType.set(type, []);
      parType.get(type).push(contenu);
    }

    for (const [type, contenus] of parType) {
      const salon = await this._salon(type);
      if (!salon) continue;
      for (let i = 0; i < contenus.length; i += 10) {
        try {
          await salon.send({ embeds: contenus.slice(i, i + 10) });
        } catch (err) {
          this.error(`Impossible d'ecrire dans les logs ${type}`, err);
          break; // salon supprime ou permissions retirees : inutile d'insister
        }
      }
    }
  }

  async _salon(type) {
    const cle = { moderation: 'logsModeration', serveur: 'logsServeur', alertes: 'alertes' }[type];
    const id = this.store?.config.d.salons?.[cle];
    if (!id) return null;
    try {
      const salon = await this.client.channels.fetch(id);
      return salon?.isTextBased?.() ? salon : null;
    } catch {
      return null;
    }
  }

  /** Raccourci : une alerte de securite, visible et horodatee. */
  alerte(titre, texte, champs) {
    this.warn(`[alerte] ${titre} — ${texte.replace(/\n/g, ' ')}`);
    this.discord('alertes', embed({
      titre: `🚨 ${titre}`, texte, champs, couleur: 'danger', horodatage: true,
    }));
  }
}

module.exports = { Log };
