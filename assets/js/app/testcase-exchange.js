/* Catalogue de tests — module « testcase-exchange.js ».
   Fait partie de l'application principale (index.html). L'ordre de chargement
   des <script> compte : voir index.html. Ne pas ouvrir isolément. */
/* ===== Échange de cas de test en JSON =====
   Exporter 1 à n cas, les faire écrire ou modifier par une IA, puis réimporter le résultat par
   « Importer » dans Cas de tests. Le format utilise des noms lisibles (environnements,
   divisions, niveau, blocs) plutôt que des identifiants internes, pour rester compréhensible
   par une personne ou une IA et passer d'un catalogue à l'autre :
   {format, version: 2,
    stepBlocks: [{id, name, usedBy, automation, automationRef, steps: [{action, expected, screenshot}]} | {id, delete: true}],
    testCases: [{id, title, environments[], interface, types[], crud, estimatedMinutes,
                 tickets[], divisions[], level, ready, automation, automationRef,
                 steps: [{action, expected, screenshot} | {block: "Nom du bloc"}]}]}
   À l'import :
   - un cas dont l'« id » existe dans le catalogue est remplacé (les champs absents gardent leur
     valeur) ; un cas sans « id » connu est créé (les champs absents prennent les valeurs par
     défaut de la fenêtre d'import) ; un cas absent du fichier n'est pas touché ;
   - un bloc est retrouvé par son « id », sinon par son nom : il est modifié, ou créé s'il est
     inconnu ; { id, delete: true } le supprime, et ses étapes sont alors recopiées dans les cas
     qui l'utilisent encore ; un bloc absent du fichier n'est pas touché. Modifier les blocs
     demande le droit sur les blocs (QA Manager). « automation » (manual, candidate, automated)
     n'est écrit que s'il n'est pas manual ; absent à l'import, le statut du bloc est gardé.
   La version 1 (sans id ni stepBlocks, blocs écrits {block, steps}) se lit toujours. */

const TC_EXCHANGE_FORMAT = 'qa-catalog-testcases';
const TC_EXCHANGE_VERSION = 2;

const tcxNorm = s => String(s == null ? '' : s).trim().toLowerCase();
const tcxClone = x => JSON.parse(JSON.stringify(x));

function tcxStep(s) {
  const o = { action: s.action || '', expected: s.expected || '' };
  if (s.requiresScreenshot) o.screenshot = true;
  return o;
}
function blockToExchange(b) {
  const out = { id: b.id, name: b.name || '', usedBy: casesUsingBlock(b.id).length };
  const auto = blockAutoMeta(b).id;
  if (auto !== 'manual') out.automation = auto;
  if (b.automationRef) out.automationRef = b.automationRef;
  out.steps = (b.steps || []).filter(s => s && s.type !== 'block').map(tcxStep);
  return out;
}
/* Un cas du catalogue → objet d'échange (un bloc est désigné par son nom). */
function testCaseToExchange(c) {
  const envs = (c.environmentIds || []).map(id => (state.environments.find(e => e.id === id) || {}).title).filter(Boolean);
  const divs = (c.divisionIds || []).map(id => ((state.businessDivisions || []).find(d => d.id === id) || {}).name).filter(Boolean);
  const level = c.minLevelId ? ((state.testerLevels || []).find(l => l.id === c.minLevelId) || {}).name : '';
  const steps = (c.steps || []).map(s => {
    if (s && s.type === 'block' && s.blockId) {
      const block = (state.stepBlocks || []).find(b => b.id === s.blockId);
      return block ? { block: block.name } : null;
    }
    return s ? tcxStep(s) : null;
  }).filter(s => s && (s.block || s.action || s.expected));
  const out = { id: c.id, title: c.title || '' };
  if (envs.length) out.environments = envs;
  if (c.isInterface) out.interface = true;
  if ((c.types || []).length) out.types = [...c.types];
  if (c.crud) out.crud = c.crud;
  if (c.estimatedTime) out.estimatedMinutes = Number(c.estimatedTime) || c.estimatedTime;
  if ((c.jiraTickets || []).length) out.tickets = c.jiraTickets.map(t => (t.summary ? { key: t.key, summary: t.summary } : t.key)).filter(Boolean);
  if (divs.length) out.divisions = divs;
  if (level) out.level = level;
  out.ready = !!c.ready;
  out.automation = c.automationStatus || 'manual';
  if (c.automationRef) out.automationRef = c.automationRef;
  out.steps = steps;
  return out;
}
function testCasesExchangeObject(cases) {
  return {
    format: TC_EXCHANGE_FORMAT, version: TC_EXCHANGE_VERSION, exportedAt: new Date().toISOString(),
    stepBlocks: (state.stepBlocks || []).map(blockToExchange),
    testCases: cases.map(testCaseToExchange),
  };
}
function testCasesExchangeJson(cases) {
  return JSON.stringify(testCasesExchangeObject(cases), null, 2);
}

/* ---------- Demandes pour une IA ---------- */

/* Valeurs permises, tirées du catalogue. */
function tcxAllowedValues() {
  const v = {
    environments: state.environments.map(e => e.title).filter(Boolean),
    types: TEST_TYPES.map(t => t.id),
    crud: CRUD_OPS.map(o => o.id),
    automation: AUTOMATION_STATUSES.map(s => s.id),
  };
  if ((state.businessDivisions || []).length) v.divisions = state.businessDivisions.map(d => d.name);
  if ((state.testerLevels || []).length) v.level = sortedLevels().map(l => l.name);
  return v;
}
const TC_AI_RULES = [
  'Un cas de test vérifie un seul objectif ; son titre court dit ce qui est vérifié.',
  'Chaque étape contient une action concrète (« action ») et le résultat attendu, observable (« expected »).',
  'Couvre le cas normal, les erreurs de saisie, les valeurs limites (juste au-dessous, sur, juste au-dessus d’un seuil) et les droits d’accès quand c’est pertinent.',
  'Utilise des données de test fictives, jamais de données personnelles réelles.',
  'Garde tels quels les textes entre {{ et }} : ce sont des variables du catalogue.',
  'Pour environments, types, crud, automation, divisions et level, n’utilise que les valeurs permises ; laisse de côté un champ facultatif que tu ne connais pas.',
];
const TC_AI_BLOCK_RULES = [
  'Un bloc d’étapes (« stepBlocks ») est une suite d’étapes réutilisée par plusieurs cas : connexion, ouverture d’un écran, préparation de données… Dans les étapes d’un cas, { "block": "Nom du bloc" } insère tout le bloc à cet endroit.',
  'Réutilise un bloc existant quand il convient, plutôt que de recopier ses étapes ; « usedBy » dit combien de cas l’utilisent déjà.',
  'Un bloc dont « automation » vaut « automated » est déjà automatisé : réutilise-le de préférence, et ne change ses étapes que si la demande l’exige, car son script devra suivre. Ne change pas « automation » ni « automationRef » d’un bloc.',
  'Quand plusieurs cas répètent les mêmes étapes, crée un bloc (sans « id », avec un nom clair) et utilise-le dans ces cas : ces étapes communes seront automatisées en premier.',
  'Pour modifier un bloc, garde son « id » et renvoie-le en entier ; pour le supprimer, renvoie { "id": "…", "delete": true }. Ne renvoie que les blocs créés, modifiés ou supprimés.',
  'Un bloc ne contient pas d’autre bloc.',
];
const TC_AI_EDIT_RULES = [
  'Garde l’« id » de chaque cas que tu modifies : le catalogue remplacera ce cas. Un cas sans « id » sera créé. Un cas que tu ne renvoies pas reste tel quel.',
  'Renvoie chaque cas modifié en entier, avec toutes ses étapes.',
];
const TC_AI_ANSWER_RULE = 'Réponds uniquement par le JSON, complet et valide, au format ci-dessous, sans texte avant ni après.';
const TC_AI_FIELDS = 'Champs d’un cas : id (seulement pour un cas existant), title (obligatoire), steps (obligatoire), environments, interface (true si le test porte sur un échange entre systèmes), types, crud, estimatedMinutes, tickets, divisions, level, ready, automation.';

function tcxExampleCase() {
  const env = state.environments[0];
  return {
    title: 'Exemple : connexion refusée avec un mot de passe erroné',
    environments: env ? [env.title] : [],
    types: ['fonctionnel', 'securite'],
    crud: 'read',
    estimatedMinutes: 5,
    tickets: ['ABC-123'],
    ready: false,
    automation: 'manual',
    steps: [
      { action: 'Ouvrir la page de connexion.', expected: 'Le formulaire de connexion s’affiche.' },
      { action: 'Saisir un identifiant existant et un mot de passe erroné, puis valider.', expected: 'Le message « Identifiant ou mot de passe incorrect » s’affiche ; l’utilisateur reste sur la page de connexion.', screenshot: true },
    ],
  };
}
/* Une demande : mode « new » (écrire des cas sur un sujet) ou « edit » (modifier les cas donnés).
   Rend l'introduction, les règles et le JSON à compléter. */
function testCasesAiRequest(mode, text, cases) {
  const blocks = (state.stepBlocks || []).map(blockToExchange);
  if (mode === 'edit') {
    return {
      intro: `Tu es analyste de test. Voici ${cases.length} cas de test et les blocs d’étapes réutilisables d’un catalogue. Modifie-les selon cette demande : ${text || '[décris ici ce qu’il faut changer]'}.`,
      rules: [...TC_AI_EDIT_RULES, ...TC_AI_BLOCK_RULES, ...TC_AI_RULES, TC_AI_ANSWER_RULE],
      payload: { format: TC_EXCHANGE_FORMAT, version: TC_EXCHANGE_VERSION, stepBlocks: blocks, testCases: cases.map(testCaseToExchange) },
    };
  }
  // Nouveaux cas : les exemples n'ont pas d'id, sinon l'import remplacerait les cas d'exemple
  const examples = cases && cases.length ? cases.map(c => { const x = testCaseToExchange(c); delete x.id; return x; }) : [tcxExampleCase()];
  return {
    intro: `Tu es analyste de test. Écris les cas de test pour : ${text || '[décris ici ce qu’il faut tester]'}.`,
    rules: [...TC_AI_RULES, 'Les nouveaux cas n’ont pas d’« id ».', ...TC_AI_BLOCK_RULES, TC_AI_ANSWER_RULE],
    payload: { format: TC_EXCHANGE_FORMAT, version: TC_EXCHANGE_VERSION, stepBlocks: blocks, testCases: examples },
  };
}
/* La demande à copier dans une IA : le texte, puis le JSON. */
function testCasesAiRequestText(mode, text, cases) {
  const r = testCasesAiRequest(mode, text, cases);
  const allowed = tcxAllowedValues();
  return [
    r.intro, '',
    'Règles :', ...r.rules.map(x => '- ' + x), '',
    'Valeurs permises :',
    ...Object.keys(allowed).map(k => `- ${k} : ${allowed[k].length ? allowed[k].join(', ') : '(aucune définie, laisse le champ de côté)'}`), '',
    TC_AI_FIELDS, '',
    mode === 'edit'
      ? `Les cas et les blocs actuels (garde "format": "${TC_EXCHANGE_FORMAT}" dans ta réponse) :`
      : `Format de la réponse (remplace l’exemple par tes cas ; garde "format": "${TC_EXCHANGE_FORMAT}") :`,
    JSON.stringify(r.payload, null, 2),
  ].join('\n');
}
/* Le même contenu en un fichier JSON, à joindre à l'IA. Il se réimporte tel quel. */
function testCasesAiRequestFile(mode, text, cases) {
  const r = testCasesAiRequest(mode, text, cases);
  return Object.assign({ instructions: [r.intro, ...r.rules, TC_AI_FIELDS], allowedValues: tcxAllowedValues() }, r.payload);
}
// Raccourcis du mode « nouveaux cas »
const testCasesAiPrompt = (subject, examples) => testCasesAiRequestText('new', subject, examples);
const testCasesAiTemplate = (subject, examples) => testCasesAiRequestFile('new', subject, examples);

/* ---------- Lecture du JSON à l'import ---------- */

/* Le texte collé est-il du JSON ? (une réponse d'IA peut l'entourer de ```json … ```) */
function tcxLooksLikeJson(text) {
  const t = tcxStripFence(text);
  return t.startsWith('{') || t.startsWith('[');
}
function tcxStripFence(text) {
  let t = String(text || '').replace(/^﻿/, '').trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) t = fence[1].trim();
  return t;
}
function tcxFindByName(list, name, key) {
  const n = tcxNorm(name);
  return n ? list.find(x => tcxNorm(x[key]) === n) : null;
}
function tcxReadStep(s) {
  if (typeof s === 'string') return { type: 'step', action: s.trim(), expected: '', requiresScreenshot: false };
  const o = s || {};
  return {
    type: 'step',
    action: String(o.action || o.step || o.etape || o.description || '').trim(),
    expected: String(o.expected || o.expectedResult || o.resultatAttendu || o.result || '').trim(),
    requiresScreenshot: !!(o.screenshot || o.requiresScreenshot),
  };
}
const tcxIsBlockRef = s => !!(s && typeof s === 'object' && (s.block || s.bloc || s.blockId));
const tcxStepsKey = steps => JSON.stringify((steps || []).filter(s => s && s.type !== 'block').map(s => [s.action || '', s.expected || '', !!s.requiresScreenshot]));

/* Plan d'import : {cases, blocks}. Lève une erreur lisible si le texte n'est pas un JSON de cas. */
function exchangeImportPlan(text, defaults) {
  let data;
  try { data = JSON.parse(tcxStripFence(text)); }
  catch (e) { throw new Error('JSON invalide : ' + e.message); }
  if (data && !Array.isArray(data) && data.environments && data.testSuites) throw new Error('C’est une sauvegarde complète du catalogue : importez-la par « Importer » dans la barre latérale.');
  const list = Array.isArray(data) ? data : (data && (data.testCases || data.cases || data.casDeTest));
  const rawBlocks = data && !Array.isArray(data) ? (data.stepBlocks || data.blocks || []) : [];
  if (!Array.isArray(list) && !rawBlocks.length) throw new Error('Aucune liste « testCases » ni « stepBlocks » dans le JSON.');
  const canBlocks = !window.QAPerm || QAPerm.can('update', 'stepblocks');
  const catalogBlocks = state.stepBlocks || [];

  // ---- 1. Blocs : retrouvés par id, puis par nom ; créés, modifiés ou supprimés ----
  const blocks = [];
  const fileNames = new Map(); // nom normalisé → id, pour les références des cas
  (Array.isArray(rawBlocks) ? rawBlocks : []).forEach(rb => {
    if (!rb || typeof rb !== 'object') return;
    const name = String(rb.name || rb.nom || '').trim();
    const existing = (rb.id && catalogBlocks.find(b => b.id === rb.id)) || (name ? tcxFindByName(catalogBlocks, name, 'name') : null);
    const given = Array.isArray(rb.steps);
    const steps = given ? rb.steps.filter(s => !tcxIsBlockRef(s)).map(tcxReadStep).filter(s => s.action || s.expected) : [];
    const item = { id: existing ? existing.id : uid(), name: name || (existing ? existing.name : ''), steps, skip: false, warnings: [] };
    if (existing) item.before = { name: existing.name, stepCount: (existing.steps || []).filter(s => s.type !== 'block').length };
    if (given && rb.steps.some(tcxIsBlockRef)) item.warnings.push('un bloc ne contient pas d’autre bloc : référence ignorée');
    // Statut d'automatisation : absent, celui du bloc est gardé (« manual » pour un nouveau bloc)
    if (rb.automation) {
      const st = BLOCK_AUTOMATION_STATUSES.find(s => tcxNorm(s.id) === tcxNorm(rb.automation) || tcxNorm(s.label) === tcxNorm(rb.automation));
      if (st) item.automation = st.id; else item.warnings.push(`automatisation inconnue : ${rb.automation}`);
    }
    if (Object.prototype.hasOwnProperty.call(rb, 'automationRef')) item.automationRef = String(rb.automationRef || '').trim();
    if (rb.delete) {
      item.action = 'delete';
      if (!existing) { item.skip = true; item.blocking = true; item.reason = 'bloc à supprimer introuvable'; }
    } else if (!existing) {
      item.action = 'create';
      if (!item.name) { item.skip = true; item.blocking = true; item.reason = 'nom manquant'; }
      else if (!steps.length) { item.skip = true; item.blocking = true; item.reason = 'bloc sans étape'; }
    } else {
      if (!given) item.steps = tcxClone((existing.steps || []).filter(s => s.type !== 'block'));
      const autoBefore = blockAutoMeta(existing).id;
      const stepsChanged = tcxStepsKey(item.steps) !== tcxStepsKey(existing.steps);
      const autoChanged = item.automation !== undefined && item.automation !== autoBefore;
      const same = item.name === existing.name && !stepsChanged && !autoChanged
        && (item.automationRef === undefined || item.automationRef === (existing.automationRef || ''));
      item.action = same ? 'same' : 'update';
      if (same) { item.skip = true; item.reason = 'inchangé'; }
      else if (!item.steps.length) { item.skip = true; item.blocking = true; item.reason = 'bloc sans étape : pour le supprimer, « delete »: true'; }
      else {
        if (stepsChanged && autoBefore === 'automated') item.warnings.push('bloc automatisé : son script devra suivre ces étapes');
        if (autoChanged) item.warnings.push(`automatisation : ${blockAutoMeta(existing).label} → ${blockAutoMeta({ automationStatus: item.automation }).label}`);
      }
    }
    if (!canBlocks && !item.skip) { item.skip = true; item.blocking = true; item.reason = 'modifier les blocs demande le rôle QA Manager'; }
    if (item.action !== 'delete' && !item.blocking && item.name) {
      if (fileNames.has(tcxNorm(item.name)) && fileNames.get(tcxNorm(item.name)) !== item.id) item.warnings.push('nom en double dans le fichier');
      else fileNames.set(tcxNorm(item.name), item.id);
    }
    blocks.push(item);
  });
  const resolveBlock = ref => {
    const r = String(ref || '');
    if (fileNames.has(tcxNorm(r))) return fileNames.get(tcxNorm(r));
    const byId = catalogBlocks.find(b => b.id === r) || blocks.find(b => b.id === r && !b.blocking && b.action !== 'delete');
    if (byId) return byId.id;
    const byName = tcxFindByName(catalogBlocks, r, 'name');
    return byName ? byName.id : null;
  };

  // ---- 2. Cas : remplacés si leur id existe, sinon créés ----
  const rawCases = Array.isArray(list) ? list : [];
  const replaceIds = new Set(rawCases.map(r => r && r.id).filter(id => id && state.testCases.some(c => c.id === id)));
  const existingKeys = new Set();
  state.testCases.filter(c => !replaceIds.has(c.id)).forEach(c => (c.jiraTickets || []).forEach(t => { if (t.key) existingKeys.add(String(t.key).toUpperCase()); }));
  const existingTitles = new Set(state.testCases.filter(c => !replaceIds.has(c.id)).map(c => tcxNorm(c.title)));
  const seenKeys = new Set(), seenIds = new Set();

  const cases = rawCases.map(raw => {
    const r = raw && typeof raw === 'object' ? raw : { title: String(raw || '') };
    const has = k => Object.prototype.hasOwnProperty.call(r, k);
    const base = r.id ? state.testCases.find(c => c.id === r.id) : null;
    // Liste résolue si elle est donnée et non vide ; sinon la valeur du cas remplacé, ou le défaut
    const listOr = (resolved, keep, dflt) => (resolved.length ? resolved : (base ? [...(keep || [])] : [...dflt]));
    const warnings = [];

    const title = has('title') || has('titre') || has('name') ? String(r.title || r.titre || r.name || '').trim() : (base ? base.title : '');

    const envIds = [];
    [].concat(r.environments || r.environment || []).forEach(n => {
      const e = tcxFindByName(state.environments, n, 'title');
      if (e) { if (!envIds.includes(e.id)) envIds.push(e.id); } else warnings.push(`environnement inconnu : ${n}`);
    });
    const environmentIds = listOr(envIds, base && base.environmentIds, defaults.environmentIds);

    const types = [];
    [].concat(r.types || r.type || []).forEach(t => {
      const tt = TEST_TYPES.find(x => tcxNorm(x.id) === tcxNorm(t) || tcxNorm(x.label) === tcxNorm(t));
      if (tt) { if (!types.includes(tt.id)) types.push(tt.id); } else warnings.push(`type inconnu : ${t}`);
    });

    let crud = base ? base.crud : defaults.crud;
    if (r.crud) {
      const op = CRUD_OPS.find(o => [o.id, o.short, o.label].some(v => tcxNorm(v) === tcxNorm(r.crud)));
      if (op) crud = op.id; else warnings.push(`crud inconnu : ${r.crud}`);
    } else if (has('crud') && base) crud = null;

    const divisionIds = [];
    [].concat(r.divisions || r.division || []).forEach(n => {
      const d = tcxFindByName(state.businessDivisions || [], n, 'name');
      if (d) { if (!divisionIds.includes(d.id)) divisionIds.push(d.id); } else warnings.push(`division inconnue : ${n}`);
    });

    let minLevelId = base ? base.minLevelId : defaults.minLevelId;
    if (r.level) {
      const l = tcxFindByName(state.testerLevels || [], r.level, 'name');
      if (l) minLevelId = l.id; else warnings.push(`niveau inconnu : ${r.level}`);
    }

    let automationStatus = base ? (base.automationStatus || 'manual') : (defaults.toAutomate ? 'candidate' : 'manual');
    if (r.automation) {
      const st = AUTOMATION_STATUSES.find(s => tcxNorm(s.id) === tcxNorm(r.automation) || tcxNorm(s.label) === tcxNorm(r.automation));
      if (st) automationStatus = st.id; else warnings.push(`automatisation inconnue : ${r.automation}`);
    }

    const tickets = [].concat(r.tickets || r.ticket || []).map(t => (typeof t === 'object' && t
      ? { key: String(t.key || '').trim().toUpperCase(), summary: String(t.summary || '') }
      : { key: String(t || '').trim().toUpperCase(), summary: '' })).filter(t => t.key);

    const stepsGiven = has('steps') || has('etapes');
    const steps = [];
    [].concat(r.steps || r.etapes || []).forEach(s => {
      if (tcxIsBlockRef(s)) {
        const ref = s.blockId || s.block || s.bloc;
        const id = resolveBlock(ref);
        if (id) steps.push({ type: 'block', blockId: id });
        else if ((s.steps || []).length) [].concat(s.steps).forEach(bs => steps.push(tcxReadStep(bs))); // bloc inconnu : étapes reprises
        else warnings.push(`bloc inconnu : ${ref}`);
      } else steps.push(tcxReadStep(s));
    });
    const realSteps = steps.filter(s => s.type === 'block' || s.action || s.expected);

    const minutes = Number(r.estimatedMinutes != null ? r.estimatedMinutes : r.estimatedTime);
    const full = {
      title,
      environmentIds,
      isInterface: typeof r.interface === 'boolean' ? r.interface : (base ? !!base.isInterface : defaults.isInterface),
      steps: stepsGiven ? (realSteps.length ? realSteps : [{ type: 'step', action: '', expected: '', requiresScreenshot: false }])
        : (base ? tcxClone(base.steps || []) : [{ type: 'step', action: '', expected: '', requiresScreenshot: false }]),
      ready: typeof r.ready === 'boolean' ? r.ready : (base ? !!base.ready : defaults.ready),
      automationStatus,
      automationRef: has('automationRef') ? String(r.automationRef || '') : (base ? base.automationRef || '' : ''),
      estimatedTime: isFinite(minutes) && minutes > 0 ? minutes : (base ? base.estimatedTime : (defaults.estimatedTime || '')),
      types: listOr(types, base && base.types, defaults.types),
      crud,
      minLevelId,
      divisionIds: listOr(divisionIds, base && base.divisionIds, defaults.divisionIds),
      jiraTickets: has('tickets') || has('ticket') ? tickets : (base ? tcxClone(base.jiraTickets || []) : []),
    };
    const item = { title, jiraKey: full.jiraTickets.length ? full.jiraTickets[0].key : '', steps: full.steps, skip: false, full, action: base ? 'replace' : 'create' };
    if (base) { item.replaceId = base.id; item.before = { title: base.title }; }
    else if (r.id) warnings.push('identifiant inconnu dans ce catalogue : cas créé');

    if (r.delete) { item.skip = true; item.blocking = true; item.reason = 'supprimer un cas se fait dans la liste'; return item; }
    if (base && seenIds.has(base.id)) { item.skip = true; item.blocking = true; item.reason = 'id en double dans le fichier'; return item; }
    if (base) seenIds.add(base.id);
    if (!title) { item.skip = true; item.blocking = true; item.reason = 'titre manquant'; return item; }
    if (state.environments.length && !environmentIds.length) {
      item.skip = true; item.blocking = true; item.reason = 'aucun environnement : cochez-en un par défaut'; return item;
    }
    if (!base) {
      const dupKey = full.jiraTickets.find(t => existingKeys.has(t.key) || seenKeys.has(t.key));
      if (dupKey && defaults.dupMode === 'skip') {
        item.skip = true; item.reason = existingKeys.has(dupKey.key) ? 'référence déjà liée' : 'doublon dans le fichier'; return item;
      }
      if (existingTitles.has(tcxNorm(title))) warnings.unshift('un cas du même titre existe');
    }
    full.jiraTickets.forEach(t => seenKeys.add(t.key));
    if (stepsGiven && !realSteps.length) warnings.push('sans étape');
    if (warnings.length) item.warning = warnings.join(' · ');
    return item;
  });

  // ---- 3. Suppressions : un bloc encore utilisé est recopié dans les cas qui l'utilisent ----
  blocks.filter(b => b.action === 'delete' && !b.skip).forEach(b => {
    const users = state.testCases.filter(c => !replaceIds.has(c.id) && (c.steps || []).some(s => s.type === 'block' && s.blockId === b.id)).length
      + cases.filter(c => !c.skip && c.full.steps.some(s => s.type === 'block' && s.blockId === b.id)).length;
    if (users) b.warnings.push(`utilisé par ${users} cas : ses étapes y seront recopiées`);
  });
  blocks.forEach(b => { if (b.warnings.length) b.warning = b.warnings.join(' · '); });
  if (!cases.length && !blocks.some(b => !b.skip)) throw new Error(blocks.length ? 'Les blocs du fichier sont identiques à ceux du catalogue : rien à importer.' : 'Aucun cas dans le JSON.');
  return { cases, blocks };
}
/* Les cas seuls (compatibilité). */
function testCasesImportPlan(text, defaults) { return exchangeImportPlan(text, defaults).cases; }

/* Applique le plan (cases et blocs non ignorés). Rend les compteurs. */
function applyExchangePlan(cases, blocks) {
  const res = { created: 0, replaced: 0, blocksCreated: 0, blocksUpdated: 0, blocksDeleted: 0, inlined: 0 };
  if (!Array.isArray(state.stepBlocks)) state.stepBlocks = [];
  const toSteps = steps => steps.map(s => ({ type: 'step', action: s.action || '', expected: s.expected || '', requiresScreenshot: !!s.requiresScreenshot }));
  // Blocs créés et modifiés d'abord : les cas peuvent les utiliser
  (blocks || []).filter(b => !b.skip).forEach(b => {
    if (b.action === 'create') {
      state.stepBlocks.push({ id: b.id, name: b.name, steps: toSteps(b.steps), automationStatus: b.automation || 'manual', automationRef: b.automationRef || '' });
      res.blocksCreated++;
    }
    if (b.action === 'update') {
      const x = state.stepBlocks.find(y => y.id === b.id);
      if (x) {
        x.name = b.name;
        x.steps = toSteps(b.steps);
        if (b.automation) x.automationStatus = b.automation;
        if (b.automationRef !== undefined) x.automationRef = b.automationRef;
        res.blocksUpdated++;
      }
    }
  });
  // Un bloc prévu mais décoché dans l'aperçu : ses étapes sont recopiées dans le cas
  const planned = new Map((blocks || []).map(b => [b.id, b]));
  const fixSteps = steps => steps.flatMap(s => {
    if (s.type !== 'block' || state.stepBlocks.some(b => b.id === s.blockId)) return [s];
    const pb = planned.get(s.blockId);
    return pb ? toSteps(pb.steps) : [s];
  });
  let order = state.testCases.reduce((m, c) => Math.max(m, c.sortOrder || 0), 0);
  (cases || []).filter(p => !p.skip).forEach(p => {
    const fields = tcxClone(p.full);
    fields.steps = fixSteps(fields.steps);
    if (p.action === 'replace') {
      const tc = state.testCases.find(c => c.id === p.replaceId);
      if (!tc) return;
      Object.assign(tc, fields);
      setAutomationStatus(tc, fields.automationStatus);
      res.replaced++;
    } else {
      const tc = Object.assign({ id: uid(), screenshots: [], maintenanceLog: [], linkedCaseIds: [], sortOrder: ++order }, fields);
      setAutomationStatus(tc, fields.automationStatus);
      state.testCases.push(tc);
      res.created++;
    }
  });
  // Suppressions en dernier, après les remplacements
  (blocks || []).filter(b => !b.skip && b.action === 'delete').forEach(b => {
    const blk = state.stepBlocks.find(x => x.id === b.id);
    if (!blk) return;
    state.testCases.forEach(c => {
      if (!(c.steps || []).some(s => s.type === 'block' && s.blockId === b.id)) return;
      c.steps = c.steps.flatMap(s => (s.type === 'block' && s.blockId === b.id ? toSteps(blk.steps || []) : [s]));
      res.inlined++;
    });
    state.stepBlocks = state.stepBlocks.filter(x => x.id !== b.id);
    res.blocksDeleted++;
  });
  return res;
}
function tcxResultText(res) {
  const parts = [];
  if (res.created) parts.push(`${res.created} cas créé${res.created > 1 ? 's' : ''}`);
  if (res.replaced) parts.push(`${res.replaced} cas remplacé${res.replaced > 1 ? 's' : ''}`);
  const nb = res.blocksCreated + res.blocksUpdated + res.blocksDeleted;
  if (nb) parts.push(`blocs : ${[res.blocksCreated && res.blocksCreated + ' créé' + (res.blocksCreated > 1 ? 's' : ''), res.blocksUpdated && res.blocksUpdated + ' modifié' + (res.blocksUpdated > 1 ? 's' : ''), res.blocksDeleted && res.blocksDeleted + ' supprimé' + (res.blocksDeleted > 1 ? 's' : '')].filter(Boolean).join(', ')}`);
  if (res.inlined) parts.push(`${res.inlined} cas ont reçu les étapes d’un bloc supprimé`);
  return parts.join(' · ') || 'Rien à importer';
}

/* ---------- Aperçu de l'import (fenêtre Importer, mode JSON) ---------- */

function tcxCaseStatusHtml(p) {
  if (p.skip) return `<span style="color:#8a4a1f;">${escapeHtml(p.reason || 'ignoré')}</span>`;
  const what = p.action === 'replace'
    ? `<span style="color:var(--primary);">↻ remplace${p.before && p.before.title !== p.title ? ' « ' + escapeHtml(p.before.title) + ' »' : ' le cas'}</span>`
    : '<span style="color:var(--success);">＋ nouveau cas</span>';
  return what + (p.warning ? `<div style="color:#8a4a1f;">⚠ ${escapeHtml(p.warning)}</div>` : '');
}
const TCX_BLOCK_ACTIONS = { create: '＋ nouveau bloc', update: '↻ modifié', delete: '✕ supprimé', same: '= inchangé' };
function tcxBlockStatusHtml(b) {
  if (b.skip) return `<span style="color:#8a4a1f;">${escapeHtml(b.reason || 'ignoré')}</span>`;
  const color = b.action === 'delete' ? '#8a3a2c' : (b.action === 'create' ? 'var(--success)' : 'var(--primary)');
  return `<span style="color:${color};">${TCX_BLOCK_ACTIONS[b.action]}</span>` + (b.warning ? `<div style="color:#8a4a1f;">⚠ ${escapeHtml(b.warning)}</div>` : '');
}
function tcxBlocksPreviewHtml(blocks) {
  const shown = blocks.map((b, i) => ({ b, i })).filter(x => x.b.action !== 'same');
  const same = blocks.length - shown.length;
  if (!shown.length) return same ? `<div style="font-size:12px;color:var(--text-muted);margin:0 0 10px;">Blocs d’étapes : ${same} inchangé${same > 1 ? 's' : ''}.</div>` : '';
  const td = 'padding:6px 10px;border-bottom:1px solid var(--border);';
  return `
    <div style="font-size:13px;font-weight:600;margin:0 0 6px;">Blocs d’étapes${same ? ` <span style="font-weight:400;color:var(--text-muted);font-size:12px;">· ${same} inchangé${same > 1 ? 's' : ''}</span>` : ''}</div>
    <div style="max-height:200px;overflow-y:auto;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface);margin-bottom:14px;">
      <table style="width:100%;border-collapse:collapse;font-size:12.5px;">
        <thead style="position:sticky;top:0;background:var(--surface-soft);"><tr>
          <th style="${td}width:30px;"></th><th style="${td}text-align:left;">Bloc</th><th style="${td}text-align:left;width:110px;">Étapes</th><th style="${td}text-align:left;width:260px;">Action</th>
        </tr></thead>
        <tbody>${shown.map(({ b, i }) => `<tr style="${b.skip ? 'opacity:0.55;' : ''}">
          <td style="${td}"><input type="checkbox" data-blk-include="${i}" ${b.skip ? (b.blocking ? 'disabled' : '') : 'checked'}></td>
          <td style="${td}">${escapeHtml(b.name || '(sans nom)')}${b.before && b.before.name !== b.name && b.action !== 'delete' ? `<div style="color:var(--text-muted);font-size:11.5px;">avant : ${escapeHtml(b.before.name)}</div>` : ''}</td>
          <td style="${td}color:var(--text-muted);">${b.action === 'delete' ? (b.before ? b.before.stepCount : '–') : (b.before && b.action === 'update' ? `${b.before.stepCount} → ${b.steps.length}` : b.steps.length)}</td>
          <td style="${td}font-size:11.5px;" data-blk-status="${i}">${tcxBlockStatusHtml(b)}</td>
        </tr>`).join('')}</tbody>
      </table>
    </div>`;
}
/* Étapes d'un cas dans l'aperçu : celles des blocs comptent (bloc prévu par le fichier, sinon du catalogue). */
function tcxPreviewSteps(steps, blocks) {
  let count = 0, nBlocks = 0;
  (steps || []).forEach(s => {
    if (s.type === 'block') {
      nBlocks++;
      const pb = (blocks || []).find(b => b.id === s.blockId && b.action !== 'delete' && !b.blocking);
      const cb = (state.stepBlocks || []).find(b => b.id === s.blockId);
      count += pb ? pb.steps.length : (cb ? (cb.steps || []).length : 0);
    } else if ((s.action || '').trim() || (s.expected || '').trim()) count++;
  });
  return count ? `${count}${nBlocks ? ` <span style="color:var(--text-muted);">(${nBlocks} bloc${nBlocks > 1 ? 's' : ''})</span>` : ''}` : '—';
}
function tcxPlanSummary(cases, blocks) {
  const c = cases.filter(p => !p.skip), b = (blocks || []).filter(x => !x.skip);
  const created = c.filter(p => p.action !== 'replace').length, replaced = c.length - created;
  const parts = [];
  if (created) parts.push(`${created} nouveau${created > 1 ? 'x' : ''}`);
  if (replaced) parts.push(`${replaced} remplacé${replaced > 1 ? 's' : ''}`);
  if (b.length) parts.push(`${b.length} bloc${b.length > 1 ? 's' : ''}`);
  return { count: c.length + b.length, text: parts.join(', ') };
}

/* ---------- Fenêtre « Exporter » de l'onglet Cas de tests ---------- */

function tcxDownload(name, text) {
  const blob = new Blob([text], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
async function tcxCopy(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; }
  } catch (e) { /* repli ci-dessous */ }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove();
  return ok;
}

const TCX_EDIT_MAX = 50; // au-delà, la réponse d'une IA risque d'être coupée

function openTestCaseExportModal(filteredIds) {
  const all = [...state.testCases].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  const selected = all.filter(c => tcSelection.has(c.id));
  const filtered = all.filter(c => (filteredIds || []).includes(c.id));
  const scopes = [
    ['selection', `Les cas sélectionnés (${selected.length})`, selected],
    ['filtered', `Les cas affichés avec les filtres (${filtered.length})`, filtered],
    ['all', `Tous les cas (${all.length})`, all],
  ];
  const firstScope = selected.length ? 'selection' : (filtered.length < all.length ? 'filtered' : 'all');
  const casesOf = id => (scopes.find(s => s[0] === id) || scopes[2])[2];
  const nBlocks = (state.stepBlocks || []).length;

  openModal('Exporter des cas de test', `
    <div style="font-size:13px;font-weight:600;margin-bottom:6px;">1. Choisir les cas</div>
    <div style="font-size:12.5px;color:var(--text-soft);margin-bottom:8px;">Pour choisir des cas un par un, cochez-les dans la liste (ou la case d’un dossier, d’une famille) avant d’ouvrir cette fenêtre.</div>
    <div style="display:flex;flex-direction:column;gap:4px;margin-bottom:10px;font-size:13px;">
      ${scopes.map(([id, label, list]) => `<label style="display:flex;gap:8px;align-items:center;${list.length ? '' : 'opacity:.5;'}"><input type="radio" name="tcx-scope" value="${id}" ${id === firstScope ? 'checked' : ''} ${list.length ? '' : 'disabled'}> ${escapeHtml(label)}</label>`).join('')}
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      <button class="btn" id="tcx-download">${ICON.download}<span>Télécharger (.json)</span></button>
      <button class="btn" id="tcx-copy">Copier le JSON</button>
    </div>
    <div style="font-size:11.5px;color:var(--text-muted);margin-top:6px;">Le fichier contient l’identifiant de chaque cas et les ${nBlocks} bloc${nBlocks > 1 ? 's' : ''} d’étapes : réimporté par « Importer », il remplace les cas modifiés au lieu de les dupliquer.</div>

    <div style="height:1px;background:var(--border);margin:18px 0 14px;"></div>
    <div style="font-size:13px;font-weight:600;margin-bottom:6px;">2. Passer par une IA</div>
    <div style="display:flex;gap:18px;flex-wrap:wrap;font-size:13px;margin-bottom:8px;">
      <label style="display:flex;gap:6px;align-items:center;"><input type="radio" name="tcx-mode" value="edit" checked> Modifier les cas choisis ci-dessus</label>
      <label style="display:flex;gap:6px;align-items:center;"><input type="radio" name="tcx-mode" value="new"> Écrire de nouveaux cas</label>
    </div>
    <ol style="font-size:12.5px;color:var(--text-soft);margin:0 0 10px;padding-left:18px;line-height:1.5;list-style:decimal;">
      <li id="tcx-step1"></li>
      <li>Collez la demande dans votre assistant IA, puis copiez sa réponse.</li>
      <li>Cas de tests › Importer : collez la réponse. L’aperçu montre les cas remplacés, les nouveaux cas et les blocs créés, modifiés ou supprimés ; vous décochez ce que vous ne voulez pas.</li>
    </ol>
    <div class="form-group">
      <label class="field-label" id="tcx-subject-label"></label>
      <textarea id="tcx-subject" rows="3"></textarea>
    </div>
    <label id="tcx-examples-row" style="display:flex;gap:8px;align-items:center;font-size:12.5px;margin-bottom:10px;${selected.length ? '' : 'opacity:.5;'}">
      <input type="checkbox" id="tcx-examples" ${selected.length ? '' : 'disabled'}> Donner les cas sélectionnés comme exemples de style (${selected.length})
    </label>
    <div id="tcx-size-warn" style="font-size:12px;color:#8a4a1f;margin-bottom:8px;"></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      <button class="btn btn-primary" id="tcx-ai-copy">Copier la demande pour l’IA</button>
      <button class="btn" id="tcx-ai-template">Télécharger la demande (.json)</button>
    </div>
    <div style="font-size:11.5px;color:var(--text-muted);margin-top:8px;">La demande donne à l’IA les blocs d’étapes existants : elle peut les réutiliser, en créer pour les étapes répétées (à automatiser en premier), les modifier ou les supprimer. Relisez toujours le résultat dans l’aperçu, et ne collez pas d’information confidentielle dans une IA que votre entreprise n’autorise pas.</div>
  `, `<button class="btn" data-close-modal>Fermer</button>`, (body) => {
    const scope = () => (body.querySelector('[name="tcx-scope"]:checked') || {}).value || 'all';
    const mode = () => (body.querySelector('[name="tcx-mode"]:checked') || {}).value || 'edit';
    const text = () => body.querySelector('#tcx-subject').value.trim();
    const aiCases = () => (mode() === 'edit' ? casesOf(scope()) : (body.querySelector('#tcx-examples').checked ? selected : null));
    const refresh = () => {
      const edit = mode() === 'edit';
      const n = casesOf(scope()).length;
      body.querySelector('#tcx-step1').textContent = edit
        ? `Dites ce qu’il faut changer dans les ${n} cas choisis, puis cliquez « Copier la demande pour l’IA ».`
        : 'Décrivez ce qu’il faut tester, puis cliquez « Copier la demande pour l’IA ».';
      body.querySelector('#tcx-subject-label').textContent = edit ? 'Ce qu’il faut changer' : 'Ce qu’il faut tester';
      body.querySelector('#tcx-subject').placeholder = edit
        ? 'Ex. compléter les étapes manquantes ; regrouper dans des blocs les étapes répétées d’un cas à l’autre'
        : 'Ex. la saisie d’une demande de congé : dates, solde, validation par le responsable, refus';
      body.querySelector('#tcx-examples-row').style.display = edit ? 'none' : 'flex';
      body.querySelector('#tcx-size-warn').textContent = edit && n > TCX_EDIT_MAX
        ? `${n} cas : au-delà de ${TCX_EDIT_MAX}, la réponse d’une IA risque d’être coupée. Choisissez un dossier, une famille ou une sélection plus petite.` : '';
    };
    body.querySelectorAll('[name="tcx-scope"], [name="tcx-mode"]').forEach(r => r.onchange = refresh);
    refresh();
    body.querySelector('#tcx-download').onclick = () => {
      const list = casesOf(scope());
      if (!list.length) { toast('Aucun cas à exporter'); return; }
      tcxDownload(`cas-de-test-${today()}.json`, testCasesExchangeJson(list));
      toast(`${list.length} cas exporté${list.length > 1 ? 's' : ''}`);
    };
    body.querySelector('#tcx-copy').onclick = async () => {
      const list = casesOf(scope());
      if (!list.length) { toast('Aucun cas à exporter'); return; }
      toast(await tcxCopy(testCasesExchangeJson(list)) ? `JSON de ${list.length} cas copié` : 'Copie impossible');
    };
    body.querySelector('#tcx-ai-copy').onclick = async () => {
      if (mode() === 'edit' && !aiCases().length) { toast('Aucun cas à modifier'); return; }
      toast(await tcxCopy(testCasesAiRequestText(mode(), text(), aiCases())) ? 'Demande copiée : collez-la dans votre IA' : 'Copie impossible');
    };
    body.querySelector('#tcx-ai-template').onclick = () => {
      if (mode() === 'edit' && !aiCases().length) { toast('Aucun cas à modifier'); return; }
      tcxDownload(mode() === 'edit' ? `demande-ia-modifier-${today()}.json` : 'demande-ia-nouveaux-cas.json', JSON.stringify(testCasesAiRequestFile(mode(), text(), aiCases()), null, 2));
    };
  });
}
