/* Catalogue de tests — module « testcase-exchange.js ».
   Fait partie de l'application principale (index.html). L'ordre de chargement
   des <script> compte : voir index.html. Ne pas ouvrir isolément. */
/* ===== Échange de cas de test en JSON =====
   Exporter 1 à n cas, ou un modèle à donner à une IA (« écris-moi les cas de test pour… »),
   puis réimporter le résultat par « Importer » dans Cas de tests. Le format utilise des noms
   lisibles (environnements, divisions, niveau) plutôt que les identifiants internes, pour
   passer d'un catalogue à l'autre et rester compréhensible par une personne ou une IA :
   {format, version, testCases: [{title, environments[], interface, types[], crud,
    estimatedMinutes, tickets[], divisions[], level, ready, automation, automationRef,
    steps: [{action, expected, screenshot} | {block, steps[]}]}]}
   À l'import, les champs absents prennent les valeurs par défaut choisies dans la fenêtre. */

const TC_EXCHANGE_FORMAT = 'qa-catalog-testcases';
const TC_EXCHANGE_VERSION = 1;

const tcxNorm = s => String(s == null ? '' : s).trim().toLowerCase();

/* Un cas du catalogue → objet d'échange (les blocs gardent leur nom et leurs étapes). */
function testCaseToExchange(c) {
  const envs = (c.environmentIds || []).map(id => (state.environments.find(e => e.id === id) || {}).title).filter(Boolean);
  const divs = (c.divisionIds || []).map(id => ((state.businessDivisions || []).find(d => d.id === id) || {}).name).filter(Boolean);
  const level = c.minLevelId ? ((state.testerLevels || []).find(l => l.id === c.minLevelId) || {}).name : '';
  const steps = (c.steps || []).map(s => {
    if (s && s.type === 'block' && s.blockId) {
      const block = (state.stepBlocks || []).find(b => b.id === s.blockId);
      return block
        ? { block: block.name, steps: (block.steps || []).filter(bs => bs.type !== 'block').map(bs => tcxStep(bs)) }
        : null;
    }
    return s ? tcxStep(s) : null;
  }).filter(s => s && (s.block || s.action || s.expected));
  const out = { title: c.title || '' };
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
function tcxStep(s) {
  const o = { action: s.action || '', expected: s.expected || '' };
  if (s.requiresScreenshot) o.screenshot = true;
  return o;
}
function testCasesExchangeJson(cases) {
  return JSON.stringify({
    format: TC_EXCHANGE_FORMAT, version: TC_EXCHANGE_VERSION, exportedAt: new Date().toISOString(),
    testCases: cases.map(testCaseToExchange),
  }, null, 2);
}

/* Valeurs permises, tirées du catalogue : elles vont dans le modèle pour l'IA. */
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
  'Pour environments, types, crud, automation, divisions et level, n’utilise que les valeurs permises ; laisse de côté un champ facultatif que tu ne connais pas.',
  'Réponds uniquement par le JSON, complet et valide, au format de l’exemple, sans texte avant ni après.',
];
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
/* Le modèle en JSON : instructions, valeurs permises et un exemple. Il se réimporte tel quel. */
function testCasesAiTemplate(subject, exampleCases) {
  return {
    format: TC_EXCHANGE_FORMAT, version: TC_EXCHANGE_VERSION,
    instructions: [`Écris les cas de test pour : ${subject || '[décris ici ce qu’il faut tester]'}.`, ...TC_AI_RULES],
    allowedValues: tcxAllowedValues(),
    testCases: exampleCases && exampleCases.length ? exampleCases.map(testCaseToExchange) : [tcxExampleCase()],
  };
}
/* La demande à copier dans une IA : le texte, puis le modèle JSON. */
function testCasesAiPrompt(subject, exampleCases) {
  const tpl = testCasesAiTemplate(subject, exampleCases);
  const allowed = tpl.allowedValues;
  return [
    `Tu es analyste de test. Écris les cas de test pour : ${subject || '[décris ici ce qu’il faut tester]'}.`,
    '',
    'Règles :',
    ...TC_AI_RULES.map(r => '- ' + r),
    '',
    'Valeurs permises :',
    ...Object.keys(allowed).map(k => `- ${k} : ${allowed[k].length ? allowed[k].join(', ') : '(aucune définie, laisse le champ de côté)'}`),
    '',
    'Champs : title (obligatoire), steps (obligatoire), environments, interface (true si le test porte sur un échange entre systèmes), types, crud, estimatedMinutes, tickets, divisions, level, ready, automation.',
    '',
    `Format de la réponse (remplace l’exemple par tes cas ; garde "format": "${TC_EXCHANGE_FORMAT}") :`,
    JSON.stringify({ format: TC_EXCHANGE_FORMAT, version: TC_EXCHANGE_VERSION, testCases: tpl.testCases }, null, 2),
  ].join('\n');
}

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

/* Construit le plan d'import : une entrée par cas, avec ses champs résolus dans `full`.
   Lève une erreur lisible si le texte n'est pas un JSON de cas de test. */
function testCasesImportPlan(text, defaults) {
  let data;
  try { data = JSON.parse(tcxStripFence(text)); }
  catch (e) { throw new Error('JSON invalide : ' + e.message); }
  const list = Array.isArray(data) ? data : (data && (data.testCases || data.cases || data.casDeTest));
  if (!Array.isArray(list)) throw new Error('Aucune liste « testCases » dans le JSON.');
  if (data && data.environments && data.testSuites) throw new Error('C’est une sauvegarde complète du catalogue : importez-la par « Importer » dans la barre latérale.');

  const existingKeys = new Set();
  state.testCases.forEach(c => (c.jiraTickets || []).forEach(t => { if (t.key) existingKeys.add(String(t.key).toUpperCase()); }));
  const existingTitles = new Set(state.testCases.map(c => tcxNorm(c.title)));
  const seenKeys = new Set();

  return list.map(raw => {
    const r = raw && typeof raw === 'object' ? raw : { title: String(raw || '') };
    const warnings = [];
    const title = String(r.title || r.titre || r.name || '').trim();

    const envNames = [].concat(r.environments || r.environment || []);
    const envIds = [];
    envNames.forEach(n => {
      const e = tcxFindByName(state.environments, n, 'title');
      if (e) { if (!envIds.includes(e.id)) envIds.push(e.id); } else warnings.push(`environnement inconnu : ${n}`);
    });
    const environmentIds = envIds.length ? envIds : [...defaults.environmentIds];

    const types = [];
    [].concat(r.types || r.type || []).forEach(t => {
      const tt = TEST_TYPES.find(x => tcxNorm(x.id) === tcxNorm(t) || tcxNorm(x.label) === tcxNorm(t));
      if (tt) { if (!types.includes(tt.id)) types.push(tt.id); } else warnings.push(`type inconnu : ${t}`);
    });

    let crud = defaults.crud;
    if (r.crud) {
      const op = CRUD_OPS.find(o => [o.id, o.short, o.label].some(v => tcxNorm(v) === tcxNorm(r.crud)));
      if (op) crud = op.id; else warnings.push(`crud inconnu : ${r.crud}`);
    }

    const divisionIds = [];
    [].concat(r.divisions || r.division || []).forEach(n => {
      const d = tcxFindByName(state.businessDivisions || [], n, 'name');
      if (d) { if (!divisionIds.includes(d.id)) divisionIds.push(d.id); } else warnings.push(`division inconnue : ${n}`);
    });

    let minLevelId = defaults.minLevelId;
    if (r.level) {
      const l = tcxFindByName(state.testerLevels || [], r.level, 'name');
      if (l) minLevelId = l.id; else warnings.push(`niveau inconnu : ${r.level}`);
    }

    let automationStatus = defaults.toAutomate ? 'candidate' : 'manual';
    if (r.automation) {
      const st = AUTOMATION_STATUSES.find(s => tcxNorm(s.id) === tcxNorm(r.automation) || tcxNorm(s.label) === tcxNorm(r.automation));
      if (st) automationStatus = st.id; else warnings.push(`automatisation inconnue : ${r.automation}`);
    }

    const tickets = [].concat(r.tickets || r.ticket || []).map(t => (typeof t === 'object' && t
      ? { key: String(t.key || '').trim().toUpperCase(), summary: String(t.summary || '') }
      : { key: String(t || '').trim().toUpperCase(), summary: '' })).filter(t => t.key);

    const steps = [];
    [].concat(r.steps || r.etapes || []).forEach(s => {
      if (s && typeof s === 'object' && (s.block || s.bloc)) {
        const name = s.block || s.bloc;
        const block = tcxFindByName(state.stepBlocks || [], name, 'name');
        if (block) steps.push({ type: 'block', blockId: block.id });
        else {
          // Bloc inconnu dans ce catalogue : ses étapes sont reprises telles quelles
          [].concat(s.steps || []).forEach(bs => steps.push(tcxReadStep(bs)));
          if (!(s.steps || []).length) warnings.push(`bloc inconnu : ${name}`);
        }
      } else steps.push(tcxReadStep(s));
    });
    const realSteps = steps.filter(s => s.type === 'block' || s.action || s.expected);

    const minutes = Number(r.estimatedMinutes != null ? r.estimatedMinutes : r.estimatedTime);
    const full = {
      title,
      environmentIds,
      isInterface: typeof r.interface === 'boolean' ? r.interface : defaults.isInterface,
      steps: realSteps.length ? realSteps : [{ type: 'step', action: '', expected: '', requiresScreenshot: false }],
      ready: typeof r.ready === 'boolean' ? r.ready : defaults.ready,
      automationStatus,
      automationRef: String(r.automationRef || ''),
      estimatedTime: isFinite(minutes) && minutes > 0 ? minutes : (defaults.estimatedTime || ''),
      types: types.length ? types : [...defaults.types],
      crud,
      minLevelId,
      divisionIds: divisionIds.length ? divisionIds : [...defaults.divisionIds],
      jiraTickets: tickets,
    };
    const item = { title, jiraKey: tickets.length ? tickets[0].key : '', steps: full.steps, skip: false, full };
    if (!title) { item.skip = true; item.blocking = true; item.reason = 'titre manquant'; return item; }
    if (state.environments.length && !environmentIds.length) {
      item.skip = true; item.blocking = true; item.reason = 'aucun environnement : cochez-en un par défaut'; return item;
    }
    const dupKey = tickets.find(t => existingKeys.has(t.key) || seenKeys.has(t.key));
    if (dupKey && defaults.dupMode === 'skip') {
      item.skip = true; item.reason = existingKeys.has(dupKey.key) ? 'référence déjà liée' : 'doublon dans le fichier'; return item;
    }
    tickets.forEach(t => seenKeys.add(t.key));
    if (existingTitles.has(tcxNorm(title))) warnings.unshift('un cas du même titre existe');
    if (!realSteps.length) warnings.push('sans étape');
    if (warnings.length) item.warning = warnings.join(' · ');
    return item;
  });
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

  openModal('Exporter des cas de test', `
    <div style="font-size:13px;font-weight:600;margin-bottom:6px;">1. Exporter des cas existants</div>
    <div style="font-size:12.5px;color:var(--text-soft);margin-bottom:8px;">Un fichier JSON lisible, qui se réimporte dans ce catalogue ou dans un autre (bouton « Importer »). Pour choisir des cas un par un, cochez-les dans la liste avant d’ouvrir cette fenêtre.</div>
    <div style="display:flex;flex-direction:column;gap:4px;margin-bottom:10px;font-size:13px;">
      ${scopes.map(([id, label, list]) => `<label style="display:flex;gap:8px;align-items:center;${list.length ? '' : 'opacity:.5;'}"><input type="radio" name="tcx-scope" value="${id}" ${id === firstScope ? 'checked' : ''} ${list.length ? '' : 'disabled'}> ${escapeHtml(label)}</label>`).join('')}
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      <button class="btn btn-primary" id="tcx-download">${ICON.download}<span>Télécharger (.json)</span></button>
      <button class="btn" id="tcx-copy">Copier le JSON</button>
    </div>

    <div style="height:1px;background:var(--border);margin:18px 0 14px;"></div>
    <div style="font-size:13px;font-weight:600;margin-bottom:6px;">2. Faire écrire des cas par une IA</div>
    <ol style="font-size:12.5px;color:var(--text-soft);margin:0 0 10px;padding-left:18px;line-height:1.5;list-style:decimal;">
      <li>Décrivez ce qu’il faut tester, puis cliquez « Copier la demande pour l’IA ».</li>
      <li>Collez la demande dans votre assistant IA, puis copiez sa réponse.</li>
      <li>Cas de tests › Importer : collez la réponse. Le catalogue reconnaît le JSON et affiche l’aperçu avant d’importer.</li>
    </ol>
    <div class="form-group">
      <label class="field-label">Ce qu’il faut tester</label>
      <textarea id="tcx-subject" rows="3" placeholder="Ex. la saisie d’une demande de congé : dates, solde, validation par le responsable, refus"></textarea>
    </div>
    <label style="display:flex;gap:8px;align-items:center;font-size:12.5px;margin-bottom:10px;${selected.length ? '' : 'opacity:.5;'}">
      <input type="checkbox" id="tcx-examples" ${selected.length ? '' : 'disabled'}> Donner les cas sélectionnés comme exemples de style (${selected.length})
    </label>
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      <button class="btn btn-primary" id="tcx-ai-copy">Copier la demande pour l’IA</button>
      <button class="btn" id="tcx-ai-template">Télécharger le modèle (.json)</button>
    </div>
    <div style="font-size:11.5px;color:var(--text-muted);margin-top:8px;">La demande liste les valeurs permises de ce catalogue (environnements, types, divisions…). Relisez toujours les cas écrits par une IA avant de les utiliser, et n’y collez pas d’information confidentielle si votre entreprise ne l’autorise pas.</div>
  `, `<button class="btn" data-close-modal>Fermer</button>`, (body) => {
    const scope = () => (body.querySelector('[name="tcx-scope"]:checked') || {}).value || 'all';
    const subject = () => body.querySelector('#tcx-subject').value.trim();
    const examples = () => (body.querySelector('#tcx-examples').checked ? selected : null);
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
      toast(await tcxCopy(testCasesAiPrompt(subject(), examples())) ? 'Demande copiée : collez-la dans votre IA' : 'Copie impossible');
    };
    body.querySelector('#tcx-ai-template').onclick = () => {
      tcxDownload('modele-cas-de-test-ia.json', JSON.stringify(testCasesAiTemplate(subject(), examples()), null, 2));
    };
  });
}
