# Ludex

Ludex aide à comprendre les règles d'un jeu de société : pendant l'explication, il montre les
éléments du jeu et les endroits de la table dont la règle parle.

**[Essayer Ludex en ligne](https://restimel.github.io/ludex/)**, avec le jeu de démonstration
_Demo ex Machina_.

## Structure

- `packages/format` : le format Ludex (types, schéma, validateur), partagé.
- `packages/ui` : les variables CSS et les composants de base, partagés.
- `apps/reader` : le lecteur (Vue 3, TypeScript, Vite).

## Commandes

Node 24 ou plus.

```sh
npm install
npm run dev      # lecteur en mode développement
npm run build    # vérification des types, puis build du lecteur
npm run check    # Prettier, ESLint, Stylelint, types et tests
npm run ludex -- validate <dossier>   # vérifie un paquet Ludex
npm run ludex -- pack <dossier> [<fichier.ludex>]   # le paquet en un seul fichier
npm run ludex -- unpack <fichier.ludex> <dossier>   # et l'inverse, dans un dossier vide
```

## Tests

```sh
npm run test:run        # tests unitaires (Vitest), ceux de la logique
npm run test:coverage   # la même chose, avec la couverture (coverage/index.html)
npm run e2e             # tests de bout en bout (Playwright, Chromium)
npm run e2e:ui          # les mêmes, dans l'interface de Playwright
npm run check:all       # check, puis les tests de bout en bout
```

Les tests de bout en bout lancent eux-mêmes le lecteur et le lecteur construit (pour le mode hors
ligne), sur les ports 4317 et 4319. Ils n'utilisent que les paquets commités dans
`packages/format/fixtures`, jamais `games/`. Une page qui écrit une
erreur ou un avertissement dans la console fait échouer son test.

Le premier lancement demande le navigateur de Playwright : `npx playwright install chromium`.

La CI (`.github/workflows/ci.yml`) lance `npm run check`, le build et les tests de bout en bout.

## Paquets

Le lecteur lit la liste des sources dans `config.json` (`apps/reader/public/config.json`). Chaque
source publie un `index.json`, créé par `npm run ludex -- index <dossier>`.

En développement, `npm run dev` sert trois sources :

- `games/` : les paquets privés, ignorés par git ;
- `packages/format/fixtures/` : le petit paquet des tests (Verger) ;
- `examples/` : le paquet vitrine, _Demo ex Machina_, un jeu imaginaire qui utilise chaque
  possibilité du format.

Après avoir ajouté ou modifié un paquet, relancez `npm run ludex -- index <dossier>`.

### Envoyer un paquet sans le publier

Un fichier `.ludex` contient tout un paquet : `ludex.json` et les images qu'il déclare. Les autres
fichiers du dossier (PDF des règles, notes) n'y sont pas. On le crée avec
`npm run ludex -- pack <dossier>`.

- Lecteur : « Importer un paquet » sur le catalogue. Le paquet est validé, puis gardé dans le
  navigateur (IndexedDB) : il reste après un rechargement et marche hors ligne. Il n'est envoyé
  nulle part. Il remplace un paquet des sources qui a le même identifiant. « Retirer de ce
  navigateur », sur la page du jeu, le supprime.

Les images et les zones des scènes de _Demo ex Machina_ sont générées par
`node scripts/build-demo-ex-machina.ts`. Ce script réécrit `assets` et `scenes` dans `ludex.json` :
modifiez les zones dans le script, pas dans `ludex.json`. Il met aussi une espace insécable avant
« ? », « ! », « : » et « ; » dans les textes en français. Un test (`showcase.test.ts`) vérifie
qu'aucun lien du paquet n'est sans cible, pour chaque nombre de joueurs et chaque combinaison de
modules.

## Hors ligne

Le lecteur est une PWA. L'application est mise en cache à l'installation. Quand on ouvre un jeu,
tous ses fichiers sont enregistrés en arrière-plan, et la page du jeu indique « Disponible hors
ligne » une fois l'enregistrement terminé. Le service worker n'est actif qu'en build :
`npm run build`, puis `npx vite preview apps/reader`.

## Raccourcis du lecteur

- `←` / `→` : étape précédente ou suivante.
- `/` : rechercher dans la règle.
- `Échap` : effacer les zones épinglées et fermer la fiche.

## Mode développeur

`?dev=1` dans l'adresse du lecteur active le mode développeur, et `?dev=0` le désactive. Le choix
est gardé dans le navigateur. Un panneau liste les liens sans cible avec les réglages choisis
(zone absente de la scène affichée, section ou étape masquée) et les avertissements du
validateur. Dans le texte, ces liens sont soulignés en rouge, avec la raison au survol.

## Style

Pas de Tailwind. Toutes les couleurs et tailles sont des variables CSS définies dans
`packages/ui/src/styles/tokens.css`. Stylelint refuse les valeurs en dur ailleurs. Un même sens
correspond à un seul composant de base (`packages/ui/src/components/`).

## Site en ligne

Le site est publié par GitHub Pages sur <https://restimel.github.io/ludex/>, depuis la branche
`gh-pages`. Cette branche ne contient que le site construit : ne la modifiez pas à la main.

```sh
npm run build:pages         # construit le site et le commite dans la branche locale gh-pages
git push origin gh-pages    # le met en ligne
```

Le site ne propose que le paquet vitrine de `examples/`.

## Licence

[MIT](LICENSE).
