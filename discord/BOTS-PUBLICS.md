# Les bots publics

Ton bot maison couvre déjà les niveaux, les quêtes, les tickets, les vocaux
temporaires, les suggestions, le parrainage, la modération et l'anti-spam.

**La bonne question n'est donc pas « quels bots ajouter » mais « qu'est-ce qui
manque encore ».** La réponse est courte : quatre choses, dont une gratuite et
intégrée à Discord.

> **Règle générale : moins de bots vaut mieux.** Chaque bot en plus ajoute une
> commande `/` qui entre en collision avec les tiennes, un préfixe que personne
> ne retient, un message d'erreur dans une autre langue, et une entreprise de
> plus qui peut fermer, passer payant ou se faire pirater. Le serveur qui a
> quinze bots n'est pas mieux équipé : il est cassé de quinze façons.

---

## 1. L'AutoMod natif de Discord — **à faire en premier**

**Gratuit, intégré, et personne ne l'active.** C'est le meilleur rapport
effort/résultat du document.

`Paramètres du serveur → AutoMod`

| Règle | Réglage conseillé |
| --- | --- |
| **Insultes et grossièretés** | activer, avec la liste par défaut + tes propres mots |
| **Contenu sexuel / provocations** | activer |
| **Spam** | activer (détection de spam générique) |
| **Mentions de masse** | limite à **6** — cohérent avec ton bot |
| **Liens dangereux** | activer |

**Pourquoi ça compte plus que n'importe quel bot :** l'AutoMod de Discord agit
**avant** que le message existe. Il le bloque à l'écriture. Un bot, lui, ne peut
que supprimer après coup — le message a été vu, notifié, et il reste dans les
captures d'écran. Pour du contenu grave, la différence est réelle.

Configure les alertes vers ton salon `🚨 alertes`.

---

## 2. L'Onboarding natif — **à faire en deuxième**

`Paramètres du serveur → Intégration` (nécessite le mode Communauté)

Discord peut afficher un questionnaire à l'arrivée : « qu'est-ce qui
t'intéresse ? » → et attribuer des rôles selon les réponses, **avant même que la
personne voie le serveur**.

Utilise-le pour les rôles d'intérêt (`🎮 Gaming`, `🎨 Création`, `💻 Tech`,
`☕ Chill`). Ça double avec ton salon `🎭 choisis-tes-rôles`, et c'est très bien :
l'un attrape les gens à l'arrivée, l'autre reste disponible pour changer d'avis.

Active aussi le **Guide du serveur** (`Server Guide`) : il met en avant tes 3-4
salons importants pour les nouveaux. Deux minutes de configuration.

---

## 3. Wick — l'anti-nuke

**https://wickbot.com** · le seul bot dont l'ajout se justifie vraiment.

**Ce qu'il fait que ton bot ne fait pas :** protéger contre un **admin
malveillant ou piraté**. Si un compte avec les permissions supprime 20 salons en
30 secondes, ton bot ne réagira pas — il n'est pas fait pour ça. Wick détecte le
rythme anormal, retire les permissions au coupable en pleine action, et peut
restaurer.

C'est le scénario qui tue les serveurs pour de bon, et il arrive presque
toujours par un compte de confiance dont le mot de passe a fuité.

**Configuration minimale :**
- Anti-nuke : **activé**, seuils bas (3 suppressions de salon / minute)
- Anti-raid : **désactivé** — ton bot le fait déjà, deux systèmes qui
  sanctionnent en parallèle produisent des doubles punitions incompréhensibles
- Anti-spam : **désactivé** — même raison
- Auto-mod : **désactivé** — l'AutoMod natif est meilleur

Autrement dit : **installe Wick uniquement pour l'anti-nuke, et éteins tout le
reste.** C'est la configuration que la plupart des gens ratent.

*Alternative :* **Dyno** ou **Beemo** (anti-raid) font une partie du travail.
Wick reste le plus complet sur ce point précis.

---

## 4. Disboard — l'annuaire

**https://disboard.org** · `/bump` toutes les 2 heures.

Remonte ton serveur dans un annuaire public. Gratuit, deux minutes à installer.
Le trafic est modeste et de qualité moyenne (des gens qui parcourent des
annuaires), mais il est réel et il ne coûte rien.

Mets un rappel : le bump ne se fait pas tout seul.

---

## 5. Statbot — les statistiques

**https://statbot.net** · gratuit pour l'essentiel.

Ton bot te donne l'XP et le parrainage. Statbot te donne ce qui manque et qui
compte plus : **combien de membres sont réellement actifs par semaine**,
lesquels décrochent, quels salons servent vraiment, à quelle heure ton serveur
est vivant.

C'est ce qui te dit quel salon supprimer et quand programmer tes events. Sans
ça, tu décides au feeling.

---

## Optionnel, selon ce que tu fais

| Bot | Pour quoi | À savoir |
| --- | --- | --- |
| **Sesh** | Événements avec inscriptions et rappels | Si tu organises souvent. Sinon, les Événements natifs de Discord suffisent. |
| **Welcomer / ProBot** | Images d'accueil personnalisées | Purement cosmétique. Joli, mais ça ne retient personne. |
| **Craig** | Enregistrement des vocaux | Utile pour podcasts/débriefs. **Préviens toujours** les participants. |
| **Jockie Music** | Musique en vocal | ⚠️ Les bots musicaux se font régulièrement fermer par les ayants droit — Groovy et Rythm ont disparu du jour au lendemain. Ne construis rien d'important dessus. |

---

## Ce que tu ne dois **pas** installer

Ces bots feraient doublon avec le tien. Deux systèmes de niveaux, ce sont deux
classements contradictoires et des membres qui ne savent plus lequel compte.

| ❌ | Fait déjà par |
| --- | --- |
| **MEE6**, **Arcane**, **Amari** (niveaux) | ton module `niveaux` — et le tien récompense l'utile, pas le volume |
| **Ticket Tool**, **Tickets** | ton module `tickets`, avec archivage |
| **Carl-bot** (rôles par réaction) | ton module `roles`, en menus déroulants |
| **Dyno / Carl-bot** (automod, modération) | ton module `protection` + l'AutoMod natif |
| **InviteTracker** | ton module `parrainage`, avec un filtre anti-triche |
| **Bots de vocaux temporaires** | ton module `vocaux` |

**Cas particulier — MEE6.** Beaucoup de serveurs l'installent par réflexe. Son
système de niveaux récompense le nombre de messages, ce qui produit
mécaniquement du « gm », du « +1 » et des conversations vides : les membres
optimisent ce que tu mesures. C'est précisément ce que ton module `niveaux`
évite. En installer un second annulerait le travail.

---

## Récapitulatif

```
À faire, dans l'ordre :

  1. AutoMod natif        gratuit, 10 min, le plus rentable
  2. Onboarding natif     gratuit, 10 min, attrape les gens à l'arrivée
  3. Wick                 anti-nuke UNIQUEMENT, le reste éteint
  4. Disboard             /bump toutes les 2 h
  5. Statbot              pour savoir ce qui se passe vraiment

  Total : 3 bots externes. C'est le bon nombre.
```
