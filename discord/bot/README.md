# Le bot

Installation, hébergement, dépannage.

---

## 1. Créer l'application Discord

1. Va sur **https://discord.com/developers/applications** → **New Application**.
2. Donne-lui le nom de ta communauté. Onglet **Bot** → une icône (elle sera
   visible partout, prends-la carrée et lisible en 32 px).
3. **Bot → Reset Token → Copy.** C'est ton `DISCORD_TOKEN`.

> ⚠️ **Ce token est un mot de passe.** Qui l'a peut faire tout ce que le bot
> peut faire, y compris vider ton serveur. Ne le colle jamais dans un salon,
> une capture, un pastebin ou un commit. S'il fuit : **Reset Token**
> immédiatement, l'ancien meurt à la seconde.

4. Toujours dans **Bot**, active les trois interrupteurs de
   **Privileged Gateway Intents** :

   | Intent | Obligatoire ? | Pourquoi |
   | --- | --- | --- |
   | **SERVER MEMBERS** | ✅ oui | accueil, rôles, parrainage, compteurs |
   | **MESSAGE CONTENT** | ✅ oui | XP, anti-spam, détection d'arnaques |
   | **PRESENCE** | ❌ non | seulement le compteur « En ligne » |

   Sans les deux premiers, **le bot refuse de démarrer** — Discord rejette la
   connexion entière. Le message d'erreur te le rappellera.

   Si tu actives PRESENCE, mets aussi `INTENT_PRESENCES=1` dans ton `.env`.
   Si tu ne l'actives pas, laisse la ligne absente : demander un intent qu'on
   n'a pas fait échouer la connexion.

5. **General Information → Application ID** : c'est ton `DISCORD_CLIENT_ID`.

---

## 2. Inviter le bot

Remplace `TON_CLIENT_ID` et ouvre le lien :

```
https://discord.com/api/oauth2/authorize?client_id=TON_CLIENT_ID&permissions=8&scope=bot%20applications.commands
```

`permissions=8` = **Administrateur**. C'est nécessaire pour que `/installer`
puisse créer des rôles et des salons. Si tu préfères te limiter, il faut au
minimum : gérer les rôles, gérer les salons, gérer le serveur (pour lire les
invitations), expulser, bannir, exclure temporairement, gérer les messages,
déplacer des membres, voir les logs d'audit.

**Puis, dans Paramètres du serveur → Rôles : remonte le rôle du bot tout en
haut.** C'est l'erreur numéro un. Un bot ne peut jamais toucher à un rôle placé
au-dessus du sien — s'il est trop bas, `/installer` créera les rôles mais ne
pourra les donner à personne.

---

## 3. Configurer

```bash
cp .env.example .env
$EDITOR .env
```

Pour trouver `DISCORD_GUILD_ID` : Discord → **Paramètres → Avancé → Mode
développeur**, puis clic droit sur ton serveur → **Copier l'identifiant**.

---

## 4. Lancer

```bash
npm install
npm run verifier    # vérifie plan + modules + commandes, sans se connecter
npm start
```

Puis sur Discord :

```
/installer simulation:true   # montre ce qui serait fait, sans rien toucher
/installer                   # construit tout
```

L'installation prend une trentaine de secondes. Elle affiche un rapport ligne
par ligne, en privé.

---

## Les commandes

### Pour tout le monde
`/aide` · `/niveau` · `/classement` · `/quetes` · `/saison info` ·
`/parrainage` · `/suggestion` · `/ticket fermer`

### Pour le staff
`/avertir` · `/historique` · `/muet` · `/demuet` · `/expulser` · `/bannir` ·
`/purger` · `/protection etat|verrouiller|deverrouiller`

### Pour les admins
`/installer` · `/panneaux` · `/config` · `/saison cloturer` · `/xp`

---

## Héberger le bot en continu

Sur ta machine, le bot s'arrête quand tu fermes le terminal. Pour qu'il tourne
en permanence, au choix :

**Un petit VPS (~4 €/mois — Hetzner, OVH, Scaleway).** La solution qui coûte le
moins cher à l'usage et qui ne te lâchera pas.

```bash
sudo npm install -g pm2
pm2 start src/index.js --name bot-communaute
pm2 save && pm2 startup      # redémarre tout seul au reboot
pm2 logs bot-communaute      # voir ce qui se passe
```

**Un Raspberry Pi.** Largement suffisant, et gratuit si tu en as déjà un.

**Un hébergeur type Railway, Fly.io, Render.** Plus simple à mettre en route,
mais attention : la plupart des offres gratuites **effacent le disque à chaque
redéploiement**. Tes niveaux, quêtes et parrainages sont dans `donnees/` —
il faut monter un volume persistant, sinon tu perds tout à la première mise à
jour. Vérifie ce point avant de choisir.

---

## Les données

Tout est dans `donnees/`, en JSON lisible :

| Fichier | Contenu |
| --- | --- |
| `config.json` | IDs des rôles/salons, panneaux, saison en cours |
| `membres.json` | XP, niveaux, quêtes, séries |
| `parrainage.json` | qui a invité qui |
| `sanctions.json` | avertissements et sanctions |
| `suggestions.json` | suggestions et votes |
| `saisons.json` | classements archivés |
| `tickets.json` | tickets ouverts |

**Sauvegarde ce dossier.** Une ligne de cron suffit :

```bash
0 4 * * * tar czf ~/sauvegardes/bot-$(date +\%F).tgz -C /chemin/vers/bot donnees
```

Les écritures sont atomiques (fichier temporaire puis renommage) : une coupure
de courant ne peut pas te laisser un JSON à moitié écrit.

---

## Quand ça ne marche pas

| Symptôme | Cause quasi certaine |
| --- | --- |
| `Used disallowed intents` | Les intents privilégiés ne sont pas cochés dans le portail. |
| `Missing Permissions` sur `/installer` | Le rôle du bot n'est pas assez haut. Remonte-le. |
| Les commandes `/` n'apparaissent pas | Mauvais `DISCORD_GUILD_ID`, ou le bot a été invité sans le scope `applications.commands` (réinvite-le avec le lien ci-dessus). |
| Le bot ne donne pas le rôle Membre | Son rôle est sous ✅ Membre dans la hiérarchie. |
| Le parrainage ne détecte rien | Il manque la permission « Gérer le serveur » (lecture des invitations). |
| Les compteurs sont figés | Normal : Discord n'autorise que 2 renommages / 10 min / salon. Ils se rattrapent. |
| `401 Unauthorized` | Token invalide ou régénéré. Recopie-le. |

Passe `NIVEAU_LOG=debug` dans le `.env` pour voir tout ce que le bot fait.

---

## Ajouter une fonctionnalité

Un fichier dans `src/modules/` suffit — il est chargé au démarrage :

```js
'use strict';
const { SlashCommandBuilder } = require('discord.js');

module.exports = {
  id: 'exemple',                     // préfixe des customId de tes boutons
  commandes: [
    new SlashCommandBuilder().setName('bonjour').setDescription('Dit bonjour.'),
  ],
  async init(ctx) {},                // au démarrage
  async commande(interaction, ctx) { // une de tes commandes est appelée
    await interaction.reply('Bonjour.');
  },
  async composant(interaction, ctx) {},   // tes boutons / menus / modals
  evenements: {                            // les événements Discord
    async messageCreate(ctx, message) {},
  },
};
```

`ctx` contient `{ client, store, log, config, theme, modules }`.

Après chaque modification : `npm run verifier`.
