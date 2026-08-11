# Messages types

À adapter, pas à copier tel quel. Le ton qui marche est le tien — un serveur
qui parle comme un service client ne retient personne.

---

## Annoncer l'ouverture

> **On ouvre.**
>
> Ça fait un moment que j'avais envie d'un endroit pour [le sujet], sans les
> 400 salons et les 12 bots qui pinguent dans le vide.
>
> C'est petit, c'est neuf, et c'est exactement pour ça que c'est le bon moment
> d'arriver : ceux qui sont là maintenant façonnent ce que ça va devenir.
>
> 👉 Passe par <#présentations>, dis bonjour, on te répond.

*Court, honnête sur la taille. Prétendre être gros quand on a 12 membres ne
trompe personne et grille ta crédibilité pour la suite.*

---

## Le message d'accueil (posté par le bot, à personnaliser)

Le bot poste automatiquement dans le général. Pour changer le texte :
`bot/src/modules/verification.js`, fonction `accueillir`.

> **{pseudo} vient d'arriver.**
> Vous êtes **{n}**.
>
> Passe par <#présentations> quand tu veux — personne ne mord, et ça rapporte
> de l'XP double.

---

## Relancer un général qui dort

Ne demande jamais « ça va ? ». Pose une question à laquelle on répond en une
ligne, sans réfléchir :

> Question du jour : le truc le plus inutile que vous ayez acheté cette année ?

> Vous êtes plutôt « je finis à 100 % » ou « je lâche à la moitié » ?

> Un avis impopulaire sur [le sujet du serveur]. Je commence : [ton avis].

> Il est 23 h, vous faites quoi ?

*Le meilleur relanceur, c'est une question où **tu réponds en premier**. Un
salon où le fondateur pose des questions sans jamais répondre a l'air d'un
sondage, pas d'une conversation.*

---

## Annoncer un événement

> 🎉 **[Nom], jeudi 21 h**
>
> [Une phrase sur ce que c'est.]
>
> **Ce qu'il faut :** [rien / le jeu / un micro]
> **Où :** <#salon>
> **Combien de temps :** ~1 h 30
>
> Prends le rôle 🎉 Events dans <#choisis-tes-rôles> pour être prévenu la
> prochaine fois.
>
> ||@Events||

*Toujours la durée. C'est ce qui fait basculer les hésitants : « 1 h 30 » se
décide, « on verra bien » se remet à plus tard.*

---

## Annoncer la fin d'une saison

> 🏁 **La saison {n} se termine dimanche.**
>
> Il reste 5 jours pour bouger au classement. Les **10 premiers** gardent un
> rôle permanent que plus personne ne pourra obtenir après — les Top 10 de la
> saison 1 sont encore reconnaissables aujourd'hui.
>
> `/classement` pour voir où tu en es.
> `/quetes` si tu veux rattraper vite.
>
> Et dimanche, **tout le monde repart à zéro.**

---

## Refuser une suggestion sans vexer

Le bot force un motif écrit, et c'est volontaire. Le refus lui-même n'est jamais
le problème — l'absence d'explication, si.

> ❌ **Refusée**
>
> L'idée est bonne, mais ça ferait un 39e salon et on est déjà trop nombreux.
> Ce que je te propose : lance le sujet dans <#général>, et si ça revient
> souvent, on rouvre la question dans un mois.
>
> Merci d'avoir proposé — continue.

*Trois ingrédients : ce qui coince, une alternative concrète, une invitation à
recommencer.*

---

## Après un raid ou une vague d'arnaques

> 🛡️ **Ce qui s'est passé cette nuit**
>
> Une vague de comptes automatisés a essayé de spammer le serveur vers 3 h. Le
> système a fermé l'accès automatiquement, les comptes sont bannis, rien n'a été
> perdu.
>
> **Si tu as cliqué sur un lien** de ce message : change ton mot de passe
> Discord maintenant, et active la double authentification.
>
> Rappel : **personne du staff ne t'écrira jamais en premier en privé**, et il
> n'existe pas de Nitro gratuit.

*Expliquer rassure. Faire comme si de rien n'était inquiète davantage que
l'incident lui-même.*

---

## Proposer un partenariat

À envoyer au staff d'un autre serveur — **jamais aux membres en privé**, c'est
interdit par Discord et c'est le meilleur moyen de perdre ton compte.

> Salut,
>
> Je gère [nom], un serveur de [thème] avec ~[n] membres actifs. Je suis tombé
> sur le vôtre via [où], et nos deux communautés se recoupent pas mal sur
> [point commun précis].
>
> Est-ce que ça vous intéresserait qu'on s'annonce mutuellement ? Je pensais à
> une vraie recommandation écrite dans nos salons d'annonces respectifs, pas à
> un lien dans un mur de partenariats — ça ne marche pas et ça pollue.
>
> Si oui je vous écris le texte de mon côté et vous validez avant publication.
>
> Bonne journée,
> [toi]

*Précis, symétrique, et tu proposes de faire le travail. Le taux de réponse est
sans commune mesure avec un « salut partenariat ? ».*

---

## Recruter un modérateur

En message privé, à quelqu'un que tu as observé au moins un mois.

> Salut {pseudo},
>
> Je te vois souvent répondre aux nouveaux et calmer le jeu quand ça chauffe,
> sans que personne te l'ait demandé. C'est exactement ce que je cherche.
>
> Ça t'intéresserait de rejoindre l'équipe de modération ? Concrètement c'est :
> un œil sur le serveur quand tu y es de toute façon, l'accès au salon staff, et
> le droit de couper court quand ça dérape. Aucune obligation d'horaires — si tu
> es moins dispo un mois, c'est normal et ça ne pose aucun problème.
>
> Si c'est non, ça ne change rien entre nous et je ne le représenterai pas.
> Réfléchis tranquillement.

*Le « si c'est non ça ne change rien » compte : sans lui, beaucoup acceptent par
peur de décevoir, puis s'épuisent et partent complètement.*
