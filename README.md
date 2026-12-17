# Catalogue de tests

Outil web de la QA pour préparer et organiser les tests : test cases, test suites, test plans, projets (campagnes), anomalies, test environments, test data, testeurs et rapports.

Ce document permet à une autre personne de reprendre l'outil et sert de base à sa validation par l'informatique (hébergement, accès, données).

- Application : https://abvtcce.github.io/Qa-Catalog/
- Code (public) : https://github.com/AbvtCCE/Qa-Catalog
- Données (privé) : https://github.com/AbvtCCE/Qa-Catalog-Data

## Architecture

L'application est un site statique : HTML, CSS et JavaScript, sans framework, sans dépendance externe, sans étape de build et sans serveur applicatif.

| Élément | Où | Rôle |
|---|---|---|
| Code | dépôt public `Qa-Catalog`, publié par GitHub Pages depuis `main` | Pages `login.html`, `index.html` (application), `admin.html` (utilisateurs) |
| Données | dépôt privé `Qa-Catalog-Data`, fichier `data.json` | Comptes et contenu du catalogue |
| Copie locale | navigateur de chaque utilisateur (IndexedDB et localStorage) | Travail hors ligne, modifications en attente, jeton GitHub, session |

Le navigateur lit et écrit `data.json` directement par l'API GitHub, avec le jeton personnel de l'utilisateur. Chaque enregistrement crée un commit dans le dépôt des données.

### Fichiers

| Fichier | Contenu |
|---|---|
| `assets/js/config.js` | Dépôt des données (owner, repo, branch, chemin), clés de stockage local |
| `assets/js/github-api.js` | Lecture et écriture de `data.json` par l'API GitHub, cache hors ligne |
| `assets/js/session.js` | Session, garde d'accès des pages (session + jeton requis) |
| `assets/js/permissions.js` | Rôles et droits (affichage) |
| `assets/js/crypto-utils.js` | Empreinte des mots de passe |
| `assets/js/app/data-model.js` | Listes de référence (types, sévérités, états) et état de l'application |
| `assets/js/app/helpers.js` | Fonctions utilitaires |
| `assets/js/app/persistence.js` | Chargement, sauvegarde locale, synchronisation et fusion avec GitHub, migrations de données |
| `assets/js/app/renderers.js` | Tous les écrans |
| `assets/js/app/reports-export.js` | Exports, checklist testeur, spec imprimable |
| `assets/js/app/testcase-exchange.js` | Échange de cas de test en JSON : export de 1 à n cas avec les blocs d’étapes, demandes pour une IA (modifier des cas ou en écrire), import qui crée ou remplace les cas et crée, modifie ou supprime les blocs |
| `assets/js/app/ai-exchange.js` | Assistance IA des onglets Suites, Plans et Risques : demande avec tous les cas de test du catalogue, import de la réponse qui crée ou remplace les éléments, avec aperçu |
| `assets/js/app/people.js` | Onglet Testeurs : sous-onglets, type de testeur, compétences ISTQB en radar, compétences attendues par projet, acteurs (influence, intérêt, attitude, échanges), liens entre personnes et carte des liens |
| `assets/js/app/free-report.js` | Générateur de rapports |
| `assets/js/app/maturity-data.js` | Les 112 points de la check-list QA d’après l’ISTQB (généré à partir de la page de la check-list, ne pas modifier à la main) |
| `assets/js/app/maturity.js` | Onglet Maturité : profil (criticité, taille), questionnaire, scores, niveau indicatif d’après TMMi, plan d’amélioration par étapes, réévaluations |
| `assets/js/app/guide.js` | Aide pour débutants des onglets Mesurer et Maturité : mode guidé, guides pas à pas, aide de chaque champ et indicateur, les 112 points en clair avec une question pour vérifier, aide au choix du profil, lexique |
| `assets/js/app/measure.js` | Onglet Mesurer : méthode (D4), calculateur des économies et des coûts évités, cumul mensuel, avant et après des 9 indicateurs, rapport mensuel pour la direction ; résumé sur le tableau de bord |
| `assets/js/app/automation.js` | Onglet Automatisation : objectifs, répartition, inventaire (exécutions, durée à la main, maintenance, signal d’alarme, décision), candidats et grille, règles de maintenance ; contexte pour démarrer et brief à copier |
| `assets/js/app/test-env-data.js` | Journal d’indisponibilité des test environments, fiche copiable, circuit des test data requests, catalogue des test data sets |
| `assets/js/app/risks.js` | Onglet Risques : product risk analysis (likelihood × impact), priorité des test cases dérivée du risque, sélection des regression tests par le risque |
| `assets/js/app/weekly-report.js` | Weekly test progress report d'un projet (calcul, aperçu, copie pour Confluence, .md) |
| `assets/js/app/completion-report.js` | Dans chaque test plan : référence du changement, livraisons et entry criteria, exit criteria (et leurs adaptations), test completion report figé pour le CAB |
| `assets/js/app/ui-nav.js`, `main.js` | Navigation, fenêtres, démarrage |

L'ordre des `<script>` dans `index.html` compte : les fichiers partagent des variables globales.

## Accès et sécurité

La vraie protection des données est le **dépôt privé** : sans jeton GitHub ayant accès à `Qa-Catalog-Data`, aucune donnée n'est lisible.

Pour donner accès à quelqu'un :

1. L'inviter sur `Qa-Catalog-Data` : Settings > Collaborators. Sur un dépôt de compte personnel, un collaborateur a toujours le droit d'écriture.
2. La personne crée un jeton *fine-grained* : Repository access > Only select repositories > `Qa-Catalog-Data`, permission *Contents : Read and write*. Un jeton *classic* avec le scope `repo` fonctionne aussi.
3. Créer son compte dans l'application : Administration > Créer un utilisateur, avec un rôle.
4. À la première connexion, elle saisit identifiant, mot de passe et jeton. Le jeton reste enregistré dans son navigateur.

Retirer l'accès : retirer la personne des collaborateurs du dépôt privé (le jeton devient inutile), puis supprimer son compte dans l'Administration.

Limites, à connaître :

- Les **rôles** (QA Manager, Fonctionnel, Testeur) ne font que masquer des boutons dans le navigateur. Toute personne qui a un jeton en écriture peut techniquement modifier n'importe quelle donnée.
- Les **mots de passe** de l'application identifient l'utilisateur ; ils ne protègent pas les données. Leur empreinte (SHA-256 avec un sel fixe) est stockée dans `data.json`.
- Le jeton est stocké en clair dans le localStorage du navigateur. Sur un poste partagé, l'effacer : Administration > Effacer (QA Manager), ou effacer les données du site dans le navigateur.

## Adapter à son entreprise

L'outil n'impose aucun outil tiers. Dans l'onglet Environnements, la carte « Outils reliés » configure, pour chaque usage, le nom de l'outil et un modèle de lien où `{ref}` est remplacé par la référence :

| Usage | Exemples |
|---|---|
| Exigences et tickets (liés aux test cases) | Jira, Azure DevOps, Redmine, GitLab |
| Changements (CAB), liés aux test plans et aux defects | ServiceNow, Jira Service Management, GLPI, iTop |
| Defects, si ceux qui corrigent travaillent dans un autre outil | Jira, Azure DevOps, Mantis |
| Automatisation des tests | Tosca, Playwright, Cypress, Robot Framework |

Sans configuration, les références restent du texte et les libellés sont neutres (« Tickets », « Référence du changement »).

Les onglets Mesurer et Maturité doivent rester utilisables par quelqu’un sans expérience de l’informatique, du test ou de la gestion de projet. Le « Mode guidé » (coché par défaut, mémorisé dans chaque navigateur) affiche un guide pas à pas, l’explication de chaque champ et de chaque indicateur (ce que c’est, où trouver le chiffre, un exemple), et chaque point de la check-list en clair avec une question à poser pour le vérifier. Décoché, ces aides restent accessibles sur demande. Les textes sont dans `guide.js` : ils ne citent aucun outil précis ; un nouveau point de la check-list doit y recevoir son explication.

## Parcourir un gros catalogue

Au-delà de 60 cas, les dossiers de Cas de tests s’ouvrent repliés, avec leur nombre de cas, de cas prêts et de cas sans étape. Dans un dossier, les cas dont le titre a le même préfixe avant « _ » (au moins 3, par exemple les variantes d’un call flow) forment une famille repliable ; les lignes n’affichent plus que la fin du titre. Les divisions et types communs à tout un dossier ou une famille sont affichés une fois dans son en-tête, pas sur chaque ligne. Une case dans l’en-tête sélectionne tout le groupe. Pendant une recherche ou un filtre, tout se déplie sur les résultats. L’affichage compact (par défaut) et les dossiers ouverts sont retenus par chaque navigateur (localStorage `qa-tc-view`).

## Blocs d’étapes

Un bloc d’étapes est une suite d’étapes réutilisée par plusieurs cas (connexion, ouverture d’un écran…). Il s’automatise une fois, en fonction réutilisable par tous les cas qui l’insèrent.

- **Statut d’automatisation** du bloc : Non automatisé (par défaut), Candidat (à automatiser) ou Automatisé, avec la référence de la fonction ou du module dans l’outil d’automatisation (en lien si l’outil a un modèle de lien, dans Environnements › Outils reliés). Il se règle dans la fenêtre du bloc et s’affiche sur sa carte, dans le choix d’un bloc, dans l’éditeur et dans la vue en lecture d’un cas.
- **Utilisé par** : sur la carte, « Utilisé par N cas » déplie la liste des cas qui insèrent le bloc, avec leur dossier et leur statut d’automatisation. Un clic ouvre le cas en lecture ; Précédent et Suivant parcourent les cas du même bloc. La fenêtre du bloc rappelle cette liste, car modifier les étapes du bloc les modifie dans chacun de ces cas.

## Échanger des cas de test (JSON, IA)

Dans Cas de tests, « Exporter » produit un JSON lisible des cas sélectionnés (une case de dossier ou de famille sélectionne tout le groupe), affichés ou de tous les cas. Les environnements, divisions, niveaux et blocs y sont désignés par leur nom ; chaque cas garde son identifiant, et le fichier contient tous les blocs d’étapes (identifiant, nom, étapes, nombre de cas qui les utilisent, statut d’automatisation s’il n’est pas « Non automatisé », référence).

La même fenêtre prépare une demande pour une IA, en deux modes : « Modifier les cas choisis » (la demande contient ces cas avec leur identifiant) ou « Écrire de nouveaux cas » (sur un sujet, avec un exemple ou les cas sélectionnés comme modèles, sans identifiant). Dans les deux cas, l’IA voit les blocs existants et peut les réutiliser, en créer pour les étapes répétées (à automatiser en premier), les modifier ou les supprimer. On colle la réponse dans « Importer » : le catalogue reconnaît le JSON, même entouré de ```json, et affiche un aperçu des blocs et des cas, où l’on décoche ce que l’on ne veut pas.

Règles d’import :

- un cas dont l’`id` existe est **remplacé** sur place : même identifiant, même place, captures et historique gardés ; un champ absent garde sa valeur ;
- un cas sans `id` connu est créé ; un champ absent prend la valeur par défaut choisie dans la fenêtre d’import ; un cas absent du fichier n’est pas touché ; supprimer un cas se fait dans la liste, pas par import ;
- un bloc est retrouvé par son `id`, sinon par son nom : modifié, ou créé s’il est inconnu ; `{ "id": …, "delete": true }` le supprime, et ses étapes sont recopiées dans les cas qui l’utilisent encore ; un nouveau bloc décoché dans l’aperçu est recopié dans les cas qui l’utilisaient ; créer, modifier ou supprimer un bloc demande le rôle QA Manager ;
- le statut d’automatisation d’un bloc (`automation` : manual, candidate, automated) et sa référence (`automationRef`) sont gardés s’ils sont absents du fichier ; l’aperçu signale un bloc automatisé dont les étapes changent (son script devra suivre) ; la demande pour l’IA lui dit de réutiliser de préférence un bloc automatisé et de ne changer ses étapes que si la demande l’exige ;
- le format version 1 (sans identifiants ni blocs séparés) se lit toujours.

Format (version 2) : `{format: "qa-catalog-testcases", version: 2, stepBlocks: [{id, name, usedBy, automation, automationRef, steps} | {id, delete: true}], testCases: [{id, title, environments, interface, types, crud, estimatedMinutes, tickets, divisions, level, ready, automation, automationRef, steps: [{action, expected, screenshot} | {block: "Nom du bloc"}]}]}`.

## Assistance IA pour les suites, les plans et les risques

Les onglets Suites de tests, Plans de tests et Risques ont un bouton « Assistance IA ». La demande donne à l’IA tous les cas de test du catalogue en lecture (id, titre, dossier, environnements, types, divisions, priorité dérivée des risques, nombre d’étapes, ou les étapes si on coche l’option), les éléments existants avec leur id pour les modifier, ou une liste vide pour en créer, les valeurs permises et les règles du domaine (profondeur de test selon le risque, natures de plan, échelle likelihood × impact). Sa réponse se colle dans la même fenêtre : un aperçu montre ce qui sera créé ou remplacé, on décoche ce que l’on ne veut pas, puis on applique.

Format : `{format: "qa-catalog-ai", version: 1, kind, testSuites | testPlans | productRisks, catalogTestCases, catalogTestSuites}`. Un élément dont l’id existe est remplacé sur place (un champ absent garde sa valeur ; les livraisons, critères, rapports et lignes de données d’un plan restent) ; sans id connu, il est créé (un risque reçoit le code suivant) ; un élément absent du fichier n’est pas touché ; la suppression se fait dans l’onglet. Les cas sont désignés par leur id, ou par leur titre exact s’il est unique. Les droits de chaque rôle s’appliquent.

Dans Cas de tests, un clic sur une ligne ouvre le cas en lecture (étapes avec leurs blocs, risques, suites, plans, captures), avec Précédent et Suivant dans l’ordre de la liste ; « Modifier » ouvre le formulaire.

## Testeurs, compétences et acteurs

L’onglet Testeurs a cinq sous-onglets : Testeurs, Acteurs et liens, Compétences par projet, Divisions métier, Niveaux (le dernier choisi est retenu par le navigateur, clé `qa-testers-tab`).

- **Type de testeur** : interne, interne métier (utilisateur clé), externe (consultant, régie), fournisseur ; avec sa fonction et, pour un externe, sa société. Un clic sur une carte ouvre la fiche du testeur.
- **Compétences ISTQB** (testeurs internes) : huit axes notés de 0 (aucune) à 4 (référent), en radar : fondamentaux (CTFL ch. 1), cycle de vie (ch. 2), revues (ch. 3), conception (ch. 4, CTAL-TA), gestion (ch. 5, CTAL-TM), automatisation (ch. 6, CT-TAE), métier et communication (CTFL 1.5). La fiche montre les forces (3 ou plus) et les points à développer (1 ou moins). C’est le tableau des compétences du point AU-06 de la check-list.
- **Compétences par projet** : le niveau attendu d’un testeur sur chaque axe, avec la raison, et l’équipe du projet ; le radar compare l’attendu au meilleur niveau de l’équipe ou à un testeur, et le tableau des écarts dit ce qu’il reste à couvrir.
- **Acteurs** (point AU-04) : les personnes qui comptent pour la qualité sans tester (sponsor, chef de projet, métier, fournisseur…), avec leur influence et leur intérêt (grille et conduite à tenir : associer de près, satisfaire, informer, surveiller), leur attitude, ce qu’elles attendent, la prochaine action et le journal des échanges. « À relancer » liste les actions dépassées et les acteurs sans échange depuis 30 jours (influents) ou 60 jours.
- **Liens** entre personnes, testeurs ou acteurs (est responsable de, travaille avec, accompagne, est suppléant de, teste pour, influence, relation difficile), lus dans les deux sens et montrés sur une carte.

Données : `testers[].kind, role, company, skills{axe: 0-4}, skillsAssessedAt` ; `projects[].expectedSkills, skillNotes, testerIds` ; `actors[]` ; `relations[{id, from, to, kind, note}]` où `from` et `to` valent `t:<id testeur>` ou `a:<id acteur>`. Supprimer une personne retire ses liens et sa place dans les équipes.

## Automatisation : contexte pour démarrer

Dans l’inventaire et les candidats, chaque test case affiche sous son titre son dossier, son nombre d’étapes, ses blocs, ses divisions et le nombre de points à compléter. Le titre et « Ouvrir » ouvrent une fenêtre à deux onglets :

- **Contexte pour démarrer** (lecture) : dossier ; environnements avec leur adresse ; divisions, type, opération et niveau requis ; durée à la main ; risques ; tickets ; suites et plans qui le jouent ; cas liés. Viennent ensuite le parcours complet, où chaque bloc indique s’il est déjà automatisé (« à réutiliser tel quel », avec sa référence) ou s’il sert aussi à d’autres cas (« à coder une fois, en fonction réutilisable »), les test data (tables et colonnes utilisées, lignes complètes), les anomalies connues (ouvertes d’abord, avec le contournement), les cinq dernières exécutions avec leurs remarques, et les captures.
- **Suivi de l’automatisation** : statut, référence du script, grille, décision, temps de maintenance, comme avant.

« À compléter avant de commencer » liste ce qui empêche d’écrire le script :
- une étape sans résultat attendu ;
- un environnement sans adresse (onglet Environnements) ;
- un bloc supprimé ;
- un bloc automatisé sans référence de fonction (onglet Blocs d’étapes) ;
- une variable sans table ou sans ligne complète ;
- un cas automatisé sans référence de script.

« Copier le brief » copie tout cela en texte et en HTML, pour un ticket, un développeur ou une IA. Les variables y sont écrites `{{Table.Colonne}}`. La page copiée de l’onglet a une colonne Dossier.

## Synchronisation

- **Lecture** : au chargement, la version GitHub fait foi, sauf s'il reste des modifications locales non envoyées ; celles-ci priment toujours.
- **Écriture** : chaque modification est enregistrée localement, puis envoyée à GitHub après 1,5 s.
- **Écritures concurrentes** : si quelqu'un d'autre a écrit depuis la dernière synchronisation, l'application fusionne au lieu d'écraser. La fusion compare la dernière version commune, la version locale et la version GitHub, entité par entité (test case, anomalie, plan…) :
  - modifiée d'un seul côté : ce côté gagne, suppression comprise ;
  - modifiée des deux côtés : la version locale gagne, et un message signale le conflit ;
  - modifiée d'un côté et supprimée de l'autre : la modification gagne.
- **Hors ligne** : l'application repart de la copie locale ; les modifications partent à la reconnexion.

## Modèle de données

`data.json` contient :

```
{
  schemaVersion, updatedAt, updatedBy,
  users: [ { username, role, passwordHash, createdAt, mustChangePassword } ],
  state: { … }
}
```

| Collection de `state` | Champs principaux |
|---|---|
| `testCases` | id, title, steps[{type, action, expected, requiresScreenshot, blockId}], environmentIds, divisionIds, types, crud, minLevelId, estimatedTime, ready, automationStatus (manual, candidate, automated, flaky, retired ; automated et toAutomate en sont dérivés), automationRef, automationGrid, automationDecision, automationReviewedAt, automationExecsPerMonth, manualReason, maintenanceLog[{id, date, minutes, note, by}], isInterface, jiraTickets[{key, summary}], linkedCaseIds, screenshots, sortOrder |
| `testSuites` | id, title, testCaseIds, divisionIds |
| `testPlans` | id, title, items[{type: suite ou case, id}], testCaseIds, divisionIds, changeNumber (ServiceNow), riskLevel (low, medium, high), kind (change, smoke, targeted, full), deliveries[{id, version, receivedAt, checks{6 entry criteria}, decision (accepted, accepted_with_reserve, refused), lostDays, note}], exitAdaptations{criterion : {text, reason}}, completionReports[{id, reportDate, deliveryId, regressionRunId, priorityConfirmed, manualStatus, untestedReason, decisions{anomalyId : texte}, risks, recommendation, recommendationText, uatName, uatDate, evidenceLinks, frozenAt, frozenBy, snapshot{html, markdown, changeNumber, riskLevel, recommendation, criteria}}] |
| `projects` | id, name, startDate, endDate, planIds, weeklyNotes{lundi AAAA-MM-JJ : {status, reason, blockers, lostDays, risks, next}} |
| `anomalies` | defect management (modèle du plan, S4) : id, title, state (new, triaged, in_fix, ready_for_retest, reopened, deferred, closed, rejected ; transitions dans `ANOMALY_TRANSITIONS`), severity (Blocker, Major, Minor, Cosmetic), priority (p1 à p4, fixée au triage), type, assignee, detectedAt ; defect report : environmentId, testedVersion, changeRef, externalRef, stepsToReproduce, expectedResult, testOracle, actualResult, evidence, testDataUsed ; fixVersion, deferredBy, deferredUntil, deferredReason, rejectReason, reopenReason, rootCause, rootCauseNote, confirmationTested, targetedRegressionDone ; history[{at, by, from, to, reason}], fixedAt, resolvedAt, legacyClosure, foundIn (test ou production, pour le DDP) ; testCaseIds, workaround, solution, peopleInvolved, jiraTickets, screenshots, description, createdAt |
| `environments` | id, title, address ; fiche : role, owner, systems, interfaces, lastRefresh, refreshFrequency, prodGaps, usageRules ; outages[{id, date, hours, cause, blockedTests, lostDays}] |
| `testDataRequests` | id, number (TDR-001…), status (requested, in_progress, delivered, refused), projectId, planId, forWhat, environmentId, objects, neededBy, usageDuration, consumed, confidentialityOk, requester, provider, requestedAt, deliveredAt, note |
| `testDataSets` | id, process, objects, howToGet, provider, leadTime |
| `dataTables` | id, name, columns[{id, name}], rows ; utilisées dans les steps par `{{table.colonne}}` |
| `stepBlocks` | id, name, steps (blocs de steps réutilisables), automationStatus (manual, candidate, automated ; absent = manual), automationRef |
| `testers`, `testerLevels` | testeurs (name, levelId, divisionIds, notes) et niveaux (name, order, divisionId) |
| `businessDivisions` | id, name, parentId (un niveau de sous-division) |
| `testRuns` | exécutions importées des checklists : id (= sessionId de la checklist), sourceType (plan ou suite), sourceId, projectId, tester, assignedDate, exportedAt, importedAt, importedBy, results[{caseId, outcome (passed, failed, blocked, not_run), blockedReason, remarks, stepRemarks, stepsDone, stepsTotal, startedAt, finishedAt, durationMin, durationEdited}] |
| `productRisks` | id, code (R-01…), divisionId, domain, title (ce qui pourrait mal tourner), likelihood (1 à 3), impact (1 à 3), testCaseIds, technique, notes ; risk level = likelihood × impact : élevé 6 ou 9 (P1), moyen 3 ou 4 (P2), faible 1 ou 2 (P3) |
| `maturity` | profile{criticality (safety, business, standard, low), size (solo, small, multi, large), company, standard}, assessments[{id, date, label, answers{pointId : {v : yes, partial, no ou na ; note}}, createdAt, by}], currentId |
| `measure` | method{rate, currency, referenceFrom, referenceTo, validatedBy, validatedAt, qaPeople}, baseline{K1..K9 : {a, b} ou {v}}, months[{month, calc{taux, duree, nbreg, maint, analyse, execs, anom, cout}, kpi{K1..K9}, report{brief, risks, next, tmmi}, savedAt, savedBy}] |
| `settings` | automation{goal, scope, staysManual, toolsEnvs, stakeholders, rules} ; testData{usualDelayDays, sendTo} ; riskAnalysis{participants, date, review} ; tools{requirements, changes, defects, automation : {name, urlTemplate avec {ref}}} ; jiraBaseUrl (ancien réglage, repris dans tools.requirements) |

Les listes de référence (types de test, types, sévérités et états d'anomalie, CRUD) sont dans `data-model.js`. Les migrations de données sont dans `load()` de `persistence.js` ; elles sont idempotentes.

## Déployer une modification du code

1. Modifier le code et pousser sur `main` de `Qa-Catalog`. GitHub Pages publie en quelques minutes.
2. Changer le numéro de version `?v=AAAA.MM.JJ.N` dans `index.html`, `login.html` et `admin.html`, ainsi que l'indicateur affiché en bas à gauche de `index.html`. Sans ce changement, les navigateurs peuvent garder les anciens fichiers en cache.

GitHub Pages garde `index.html` 10 minutes en cache : juste après un déploiement, un navigateur peut charger l’ancienne page avec des scripts déjà neufs. L’application compare alors sa version à celle publiée (au démarrage, au retour sur l’onglet et après une erreur) et affiche un bandeau « nouvelle version » avec un bouton Recharger. Une erreur de script affiche aussi un message au lieu d’échouer en silence.

Ne jamais remettre `data.json` dans le dépôt public : il est dans le `.gitignore`.

## Sauvegarde et restauration

- Chaque enregistrement est un commit du dépôt privé : l'historique de `Qa-Catalog-Data` est la sauvegarde.
- Restaurer une version : dans `Qa-Catalog-Data`, ouvrir l'historique de `data.json`, récupérer la version voulue et la recommiter. Les utilisateurs la reçoivent au prochain chargement (bouton « Recharger »).
- L'application propose aussi un export et un import JSON complets (onglet Export / Import).

## Limites connues

- Les captures d'écran sont stockées dans `data.json` (en base64) : le fichier grossit vite. La lecture fonctionne au-delà de 1 Mo, mais il faudra sortir les captures du fichier.
- Les résultats de la checklist testeur reviennent dans le catalogue par un fichier : le testeur clique « Exporter les résultats (.json) », la QA l'importe (onglet Export / Import). Les captures n'y sont pas : elles restent dans le rapport PDF de la checklist.
- Pas de tests automatisés de l'outil lui-même.
