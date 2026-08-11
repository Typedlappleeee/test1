# Le manuel du staff

Recruter une équipe, sanctionner sans casser, tenir une crise.

---

## Recruter des modérateurs

### Les trois règles

**1. Jamais quelqu'un qui demande à l'être.**

C'est contre-intuitif et c'est pourtant la règle la plus fiable du milieu.
Quelqu'un qui réclame le rôle veut souvent le pouvoir, le badge ou la couleur.
Quelqu'un qui modère déjà sans avoir le titre — qui répond aux nouveaux, calme
une dispute, signale un problème — veut que le serveur aille bien.

Ce sont ces derniers qu'il faut prendre, et il faut aller les chercher.

**2. Jamais quelqu'un que tu ne connais pas depuis au moins un mois.**

Un modo peut te vider le serveur. Un mois d'observation, c'est le minimum pour
voir comment quelqu'un réagit quand il est contredit — c'est la seule chose qui
compte vraiment dans ce rôle.

**3. Un seul au début, et tard.**

En dessous de 200 membres actifs, tu n'as pas besoin d'une équipe. Tu as besoin
d'**une** personne de confiance sur un autre fuseau horaire que le tien, pour
couvrir les heures où tu dors.

### Le chemin

```
Membre → 🤝 Ambassadeur → 🛡️ Modération → ⚖️ Administration
         (généreux)       (rare)          (2-3 personnes max, jamais plus)
```

`🤝 Ambassadeur` ne donne **aucune permission**. C'est une reconnaissance
publique pour ceux qui accueillent et calment le jeu. Distribue-le largement :
c'est gratuit, ça fait plaisir, et c'est ton vivier. **Ne recrute jamais un modo
ailleurs que dans ce groupe.**

### Pourquoi les modos n'ont pas le droit de bannir

Regarde le plan : `🛡️ Modération` n'a **ni `BanMembers` ni `ManageRoles`**.
C'est volontaire.

Un compte de modo qui se fait pirater — ça arrive, régulièrement, par un faux
lien Steam ou une fausse offre de sponsoring — ne doit pas pouvoir vider le
serveur. Les bans passent par `/bannir`, qui vérifie la hiérarchie et laisse une
trace nominative dans `📋 logs-modération`.

Un modo qui a besoin de bannir en urgence peut toujours `/muet` la personne pour
une semaine et appeler un admin. Ça n'a jamais coûté un serveur. L'inverse, si.

---

## L'échelle des sanctions

Applique-la, et documente chaque écart. Une équipe qui sanctionne au feeling
produit des accusations de favoritisme, et elles seront souvent fondées.

| Situation | Réaction | Commande |
| --- | --- | --- |
| Débordement mineur, premier | Un mot en public, calme | — |
| Ça continue | Avertissement | `/avertir` |
| 2e avertissement | Silence 1 h | `/muet duree:1h` |
| 3e avertissement | Silence 1 jour + un vrai message privé | `/muet duree:1j` |
| Ça ne s'arrête pas | Expulsion | `/expulser` |
| Retour et rechute | Bannissement | `/bannir` |
| Insultes graves, racisme, harcèlement | **Bannissement direct** | `/bannir supprimer:7` |
| Contenu sexuel impliquant des mineurs | **Ban + signalement à Discord** | voir plus bas |
| Publicité en messages privés aux membres | Bannissement direct | `/bannir` |
| Compte visiblement piraté (spam de liens) | Silence + ticket, **pas de ban** | `/muet duree:1j` |

### Les principes qui comptent plus que le tableau

**Le silence avant l'expulsion, l'expulsion avant le ban.** Chaque marche laisse
une porte de sortie. La plupart des gens se calment à la première.

**Jamais de sanction à chaud.** Si un modo est énervé, il passe la main. Une
sanction prise en colère est presque toujours trop lourde, et elle sera relue
par tout le monde.

**Jamais de débat public sur une sanction.** « Ouvre un ticket » et on ferme le
sujet dans le salon. Un modo qui se justifie devant vingt personnes a déjà perdu,
quel que soit le fond.

**Un compte piraté n'est pas un coupable.** Quelqu'un qui poste soudainement des
liens d'arnaque s'est fait voler son compte — il est victime. Silence, ticket,
et on l'aide à reprendre la main. Le bannir le punit d'avoir été volé.

---

## Le message privé qui accompagne la sanction

Le bot l'envoie automatiquement avec le motif. Ça n'a l'air de rien et ça change
énormément de choses : quelqu'un qui comprend pourquoi il est sanctionné
râle, puis revient corrigé. Quelqu'un sanctionné en silence revient en double
compte, ou va raconter ailleurs qu'il a été banni « sans raison » — et il le
croira sincèrement.

**Écris le motif comme s'il allait être lu à voix haute par la personne**, parce
que c'est exactement ce qui va se passer.

- ❌ « spam »
- ✅ « 8 messages identiques dans 3 salons en une minute »

---

## Quand ça part en vrille

### Un raid

Le bot le détecte tout seul (8 arrivées en 20 s → fermeture automatique). Si tu
le vois avant lui :

```
/protection verrouiller raison:raid en cours
```

Ce que ça fait : niveau de vérification Discord au maximum, les nouveaux
arrivants partent en quarantaine. Puis :

1. **Ne bannis pas en masse tout de suite.** Regarde `🚨 alertes` : si les
   comptes ont tous été créés le même jour, c'est un raid ; s'ils sont variés,
   c'est peut-être une vague de vrais gens (une vidéo qui marche, un partenariat)
   et tu t'apprêtes à bannir tes meilleurs nouveaux membres.
2. Bannis les comptes confirmés avec `/bannir supprimer:1`.
3. `/protection deverrouiller` quand c'est retombé.
4. Écris un message court dans `📢 annonces`. Un serveur qui explique ce qui
   s'est passé rassure ; un serveur qui fait comme si de rien n'était inquiète.

### Une arnaque qui circule

Le bot supprime et met en quarantaine automatiquement. Ton travail :

1. Vérifier dans `🚨 alertes` si d'autres membres ont cliqué.
2. Poster un message dans `📢 annonces` avec **la capture du message d'arnaque**
   — les gens reconnaissent une image, pas une description.
3. Rappeler la règle : **personne du staff n'écrit jamais en premier en privé.**

### Un membre du staff qui dérape

C'est le scénario le plus dur, et il arrive.

1. **Retire les permissions d'abord, discute ensuite.** Dans l'ordre inverse, tu
   discutes pendant qu'il supprime des salons.
2. Relis `📋 logs-modération` : tout y est, avec les noms.
3. Explique publiquement, brièvement, sans humilier. Le silence total nourrit
   les rumeurs et te fait perdre la confiance des autres.

### Quelqu'un qui parle de se faire du mal

Ça arrive dans toutes les communautés qui durent, et un modo de 17 ans ne devrait
jamais avoir à gérer ça seul.

1. **Ne supprime pas le message.** Ce n'est pas une infraction.
2. Réponds avec humanité, sans promettre ce que tu ne peux pas tenir.
3. Oriente vers de vrais professionnels. En France : **3114**, numéro national de
   prévention du suicide, gratuit, 24 h/24. Adapte selon le pays de la personne.
4. Préviens un admin adulte.
5. Vous n'êtes ni médecins ni thérapeutes, et ce n'est pas votre rôle de l'être.

Mets ces consignes dans `🧑‍✈️ staff` avant d'en avoir besoin.

### Signaler à Discord

Pour ce qui est illégal (contenu impliquant des mineurs, menaces crédibles,
doxxing) : **https://support.discord.com** → Trust & Safety. Garde les IDs de
message et les captures. Ban local **et** signalement — le ban ne protège que
ton serveur, le signalement protège les autres.

---

## L'hygiène du staff

**Activez tous la double authentification.** Tout de suite, tous, sans exception.
Tu peux même la rendre obligatoire côté serveur : `Paramètres → Sécurité →
Exiger la 2FA pour les actions de modération`. Fais-le.

**Personne du staff n'écrit jamais en premier en privé à un membre.** Écris-le
dans le règlement, répète-le. C'est la règle qui protège le mieux ta communauté
contre l'usurpation d'identité : n'importe qui peut copier un pseudo et un
avatar, mais si tout le monde sait que le staff ne DM jamais en premier, l'arnaque
ne prend pas.

**Le staff ne se plaint pas des membres devant les membres.** `🧑‍✈️ staff`
existe pour ça.

**Une décision prise à deux vaut mieux qu'une décision rapide.** Sauf raid en
cours, rien n'est jamais assez urgent pour sauter la discussion.

---

## Le rituel hebdomadaire

Quinze minutes, une fois par semaine, en vocal si possible :

- [ ] Relire `📋 logs-modération` — quelque chose a-t-il dérapé ?
- [ ] Les tickets ouverts depuis plus de 48 h → traiter ou fermer
- [ ] Les suggestions sans réponse → **répondre, même pour refuser**
- [ ] Un membre à promouvoir `🤝 Ambassadeur` ?
- [ ] Un salon mort à fermer ? (Statbot le dit)
- [ ] Quelqu'un dans l'équipe est-il en train de s'épuiser ?

Ce dernier point est celui qu'on oublie, et c'est celui qui fait perdre les
meilleurs modos. Un staff qui brûle part en silence, tous en même temps.
