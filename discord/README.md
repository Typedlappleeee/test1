# Le pack serveur Discord

Tout ce qu'il faut pour monter une communauté Discord propre : la structure du
serveur, un bot maison qui la construit tout seul, et la méthode pour la faire
grandir.

---

## Ce qu'il y a dedans

| | |
| --- | --- |
| **[`bot/`](bot)** | Le bot maison. 13 modules, 20 commandes. C'est lui qui construit le serveur. |
| **[`bot/src/plan.js`](bot/src/plan.js) 📌** | **Le plan du serveur** : rôles, salons, permissions, réglages. La source de tout. |
| **[CROISSANCE.md](CROISSANCE.md)** | Comment on fait vraiment venir des gens — et surtout comment on les garde. |
| **[MODERATION.md](MODERATION.md)** | Le manuel du staff : recruter, sanctionner, gérer une crise. |
| **[BOTS-PUBLICS.md](BOTS-PUBLICS.md)** | Les 4 bots publics qui valent le coup en plus du tien. Et ceux à éviter. |
| **[textes/reglement.md](textes/reglement.md)** | Le règlement, prêt à copier-coller. |
| **[textes/messages.md](textes/messages.md)** | Les messages types : accueil, annonces, sanctions, partenariats. |

---

## Démarrage en 15 minutes

```bash
cd discord/bot
npm install
cp .env.example .env      # puis remplis DISCORD_TOKEN, CLIENT_ID, GUILD_ID
npm run verifier          # contrôle que tout est cohérent, sans se connecter
npm start
```

Puis, sur ton serveur Discord :

```
/installer                # construit tout : 21 rôles, 10 catégories, 38 salons
```

Le détail de chaque étape — créer l'application, récupérer le token, activer les
intents, inviter le bot — est dans **[bot/README.md](bot/README.md)**.

---

## À quoi ressemble le serveur

```
🚪 ENTRÉE               👋 bienvenue · 📜 règlement · 📢 annonces
                        🎭 choisis-tes-rôles · 🆕 nouveautés

💬 LA PLACE             💬 général · 🎲 hors-sujet · 😂 memes
                        📸 vos-photos · 🎵 musique · 🤖 commandes-bot

🚀 LA COMMUNAUTÉ        🙋 présentations · 🏆 vitrine · 🆘 entraide
   ← la partie qui      🎯 quêtes-du-jour · 📊 classement · 🤝 parrainage
     fait la différence

🎙️ VOCAL                ➕ Créer un salon · 🔊 Général · ☕ Chill
                        📚 Focus · 🎤 Scène

🎉 ÉVÉNEMENTS           📅 événements · ✅ inscriptions · 🥇 résultats

🛠️ LE SERVEUR           💡 suggestions · 🐞 bugs · 🎫 support

🔒 STAFF                staff · logs-modération · logs-serveur
                        🚨 alertes · 🗃️ archives-tickets

📊 STATISTIQUES         👥 Membres · 🟢 En ligne · 💎 Boosts
```

**38 salons, et c'est déjà beaucoup.** Si tu démarres à zéro, supprime
`📸 vos-photos`, `🎵 musique` et `🎲 hors-sujet` : tu les rouvriras quand le
général débordera. Dix salons vides font plus de mal qu'un seul salon animé.

---

## Ce que le bot fait, et pourquoi

### Ce qui le distingue vraiment

**🎯 Les quêtes du jour.** Trois objectifs tirés au sort par membre, remis à
zéro chaque nuit, avec une série qui monte. C'est la seule fonctionnalité du
pack qui répond à la vraie question — *pourquoi quelqu'un reviendrait demain ?*

**📊 Les saisons de six semaines.** Le classement se remet à zéro et le top 10
garde un rôle permanent que personne ne pourra plus jamais obtenir. Sans ça, les
cinq premiers membres trustent le tableau pour toujours et plus personne
n'essaie.

**📈 Un XP qui récompense l'utile.** « gm » ne rapporte rien (moins de 8
caractères). Répondre dans `#entraide` rapporte trois fois plus que parler dans
le général. `#memes` ne rapporte rien du tout, exprès. Plafond quotidien. Le
classement affiche donc les gens qui font vivre le serveur, pas ceux qui ont le
plus de temps libre.

**🤝 Un parrainage qui ne ment pas.** Le bot déduit qui a invité qui. Une
invitation ne compte que si le compte a plus de 7 jours **et** que la personne
reste plus de 24 h. C'est la seule métrique de croissance honnête que tu auras.

### Le reste

| Module | Ce qu'il fait |
| --- | --- |
| `installation` | `/installer` construit et **répare** tout le serveur. Idempotent. |
| `verification` | Bouton + question anti-bot. Les comptes récents partent en quarantaine, pas à la poubelle. |
| `roles` | Menus déroulants de rôles. Aucune permission accordée — jamais. |
| `niveaux` | XP, paliers, saisons, classement. |
| `quetes` | Les trois objectifs quotidiens et la série. |
| `parrainage` | Détection de l'invitation utilisée, classement des recruteurs. |
| `vocaux` | Vocaux temporaires à la demande, avec panneau de contrôle. |
| `tickets` | Salons privés avec le staff + transcription archivée. |
| `suggestions` | Votes en direct, et une réponse du staff **obligatoire et publique**. |
| `protection` | Anti-spam, anti-raid, anti-scam, anti-ping de masse. |
| `moderation` | Avertissements, silence, expulsion, ban, purge — tout est logué. |
| `stats` | Les compteurs, mis à jour proprement sans se faire rate-limit. |
| `aide` | `/aide` — le mode d'emploi, dont « comment on gagne de l'XP ici ». |

### La règle qui compte

**Le bot ne bannit jamais tout seul.** Il supprime, met en silence, met de côté,
et alerte. Un faux positif coûte alors dix minutes de gêne, pas un membre perdu
pour toujours. Quelqu'un banni à tort par un robot ne revient pas, ne réclame
pas, et raconte à ses amis que ton serveur est mal géré.

---

## Modifier le serveur

Tout est dans **[`bot/src/plan.js`](bot/src/plan.js)**. Renommer un salon, en
ajouter un, changer une couleur, ajuster l'XP :

```bash
$EDITOR bot/src/plan.js
npm run verifier     # vérifie que ça tient debout
npm start
```

```
/installer           # applique les changements — rien n'est dupliqué
```

`/installer` réapplique aussi toutes les permissions. Le jour où un modo a
bidouillé un truc trois semaines plus tôt et que personne ne sait quoi, c'est ta
touche « annuler ».
