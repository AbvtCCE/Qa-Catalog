/* Catalogue de tests — module « ai-exchange.js ».
   Fait partie de l'application principale (index.html). L'ordre de chargement
   des <script> compte : voir index.html. Ne pas ouvrir isolément. */
/* ===== Assistance IA : suites, plans et risques =====
   Comme pour les cas de test (testcase-exchange.js) : une demande à copier dans une IA, puis
   l'import de sa réponse, avec un aperçu avant d'appliquer. L'IA reçoit tous les cas de test du
   catalogue (« catalogTestCases », en lecture), qu'elle désigne par leur id :
   {format: "qa-catalog-ai", version: 1, kind: "suites" | "plans" | "risks",
    catalogTestCases: [{id, title, folder, environments, types, divisions, crud, ready,
                        automation, priority, tickets, stepCount | steps}],
    catalogTestSuites: [{id, title, testCases}]            (plans seulement)
    testSuites:   [{id, title, divisions, testCases: [idCas]}]
    testPlans:    [{id, title, kind, riskLevel, changeNumber, divisions,
                    items: [{suite: idSuite} | {case: idCas}]}]
    productRisks: [{id, code, title, division, domain, likelihood, impact, technique,
                    testCases: [idCas], notes}]}
   À l'import, un élément dont l'id existe est remplacé (un champ absent garde sa valeur ; les
   livraisons, critères et rapports d'un plan ne sont jamais touchés) ; sans id connu, il est
   créé ; un élément absent du fichier n'est pas touché ; la suppression se fait dans l'onglet.
   Un cas peut aussi être désigné par son titre exact s'il est unique. */

const AIX_FORMAT = 'qa-catalog-ai';
const AIX_VERSION = 1;
const AIX_SIZE_WARN = 120000; // caractères : au-delà, certaines IA coupent la demande

const AIX_KINDS = {
  suites: {
    key: 'testSuites', tab: 'testsuites', resource: 'testsuites', one: 'suite', many: 'suites', the: 'les suites', title: 'Suites de tests',
    list: () => state.testSuites || [],
    placeholderNew: 'Ex. une suite de smoke test par application ; une suite par interface',
    placeholderEdit: 'Ex. réordonner chaque suite dans un ordre d’exécution logique ; ajouter les cas manquants',
  },
  plans: {
    key: 'testPlans', tab: 'testplans', resource: 'testplans', one: 'plan', many: 'plans', the: 'les plans', title: 'Plans de tests',
    list: () => state.testPlans || [],
    placeholderNew: 'Ex. un plan de full regression du portail ; un plan pour un changement à risque moyen',
    placeholderEdit: 'Ex. donner à chaque plan sa nature et son niveau de risque ; compléter les plans de régression',
  },
  risks: {
    key: 'productRisks', tab: 'risks', resource: 'risks', one: 'risque', many: 'risques', the: 'les risques', title: 'Risques',
    list: () => state.productRisks || [],
    placeholderNew: 'Ex. identifier les risques des call flows et des interfaces, et les relier aux cas qui les couvrent',
    placeholderEdit: 'Ex. revoir la likelihood et l’impact ; relier chaque risque aux cas qui le couvrent',
  },
};

const aixNames = (list, ids, key) => (ids || []).map(id => ((list || []).find(x => x.id === id) || {})[key]).filter(Boolean);

/* Un cas du catalogue, en lecture pour l'IA. Compact (un gros catalogue fait vite 400 cas) :
   pas d'environnement s'il est le dossier, « ready » seulement s'il est prêt, « automation »
   seulement s'il n'est pas manuel. */
function aixCaseRef(c, withSteps) {
  const folder = folderOf(c).name;
  const o = { id: c.id, title: c.title || '', folder };
  const envs = aixNames(state.environments, c.environmentIds, 'title');
  if (envs.length && !(envs.length === 1 && envs[0] === folder)) o.environments = envs;
  if ((c.types || []).length) o.types = [...c.types];
  const divs = aixNames(state.businessDivisions, c.divisionIds, 'name');
  if (divs.length) o.divisions = divs;
  if (c.crud) o.crud = c.crud;
  if (c.ready) o.ready = true;
  if (c.automationStatus && c.automationStatus !== 'manual') o.automation = c.automationStatus;
  const cls = typeof caseRiskClass === 'function' ? caseRiskClass(c.id) : null;
  if (cls) o.priority = riskClassMeta(cls).priority;
  const keys = (c.jiraTickets || []).map(t => t.key).filter(Boolean);
  if (keys.length) o.tickets = keys;
  const steps = expandSteps(c.steps).filter(s => (s.action || '').trim() || (s.expected || '').trim());
  if (withSteps) o.steps = steps.map(s => ({ action: s.action || '', expected: s.expected || '' }));
  else o.stepCount = steps.length;
  return o;
}
function aixToExchange(kind, x) {
  if (kind === 'suites') {
    return { id: x.id, title: x.title || '', divisions: aixNames(state.businessDivisions, x.divisionIds, 'name'), testCases: [...(x.testCaseIds || [])] };
  }
  if (kind === 'plans') {
    const p = migratePlan(x);
    return {
      id: x.id, title: x.title || '', kind: x.kind || 'change', riskLevel: x.riskLevel || '', changeNumber: x.changeNumber || '',
      divisions: aixNames(state.businessDivisions, x.divisionIds, 'name'),
      items: (p.items || []).map(it => (it.type === 'suite' ? { suite: it.id } : { case: it.id })),
    };
  }
  return {
    id: x.id, code: x.code || '', title: x.title || '',
    division: ((state.businessDivisions || []).find(d => d.id === x.divisionId) || {}).name || '', domain: x.domain || '',
    likelihood: Number(x.likelihood) || 2, impact: Number(x.impact) || 2, technique: x.technique || '',
    testCases: [...(x.testCaseIds || [])], notes: x.notes || '',
  };
}

/* ---------- La demande ---------- */

function aixAllowedValues(kind) {
  const v = {};
  if ((state.businessDivisions || []).length) v.divisions = state.businessDivisions.map(d => d.name);
  if (kind === 'plans') { v.kind = CR_PLAN_KINDS.map(k => k.id); v.riskLevel = CR_RISK_LEVELS.map(r => r.id); }
  if (kind === 'risks') { v.technique = TEST_TECHNIQUES.map(t => t.id); v.likelihood = [1, 2, 3]; v.impact = [1, 2, 3]; }
  return v;
}
const AIX_COMMON_RULES = [
  'Les cas de test du catalogue sont dans « catalogTestCases » : ne les modifie pas et désigne-les par leur « id » exact.',
  'Dans catalogTestCases : « folder » est le dossier (l’environnement, « Transverse » ou « Interfaces ») ; un cas sans « ready » n’est pas encore prêt ; sans « automation », il est manuel ; priority (P1, P2, P3) vient des risques qui citent le cas ; stepCount est son nombre d’étapes.',
];
/* JSON lisible, mais un élément par ligne dans les listes de référence (catalogTestCases,
   catalogTestSuites) : la demande reste deux fois moins longue. */
function aixJsonText(obj) {
  const lists = ['catalogTestSuites', 'catalogTestCases'].filter(k => Array.isArray(obj[k]));
  const rest = Object.assign({}, obj);
  lists.forEach(k => delete rest[k]);
  let text = JSON.stringify(rest, null, 2);
  lists.forEach(k => {
    const arr = obj[k].length ? `[\n${obj[k].map(x => '    ' + JSON.stringify(x)).join(',\n')}\n  ]` : '[]';
    text = text.replace(/\n}$/, () => `,\n  "${k}": ${arr}\n}`); // fonction : un « $ » dans un titre reste tel quel
  });
  return text;
}
const AIX_KIND_RULES = {
  suites: [
    'Une suite regroupe des cas exécutés ensemble, dans l’ordre d’exécution : par exemple le smoke test d’une application, la régression d’un processus, les tests d’une interface.',
    '« testCases » est la liste ordonnée des id des cas de la suite ; un cas peut appartenir à plusieurs suites.',
    'Champs d’une suite : id (seulement pour une suite existante), title (obligatoire), divisions, testCases.',
    'Exemple d’élément : { "title": "Smoke test du portail", "divisions": [], "testCases": ["<id de cas>", "<id de cas>"] }',
  ],
  plans: [
    'Un test plan rassemble des suites et des cas pour un objectif : un changement à livrer (kind « change »), un smoke test (« smoke »), une targeted regression (« targeted ») ou une full regression (« full »).',
    '« items » est la liste ordonnée des éléments à exécuter : { "suite": "<id de suite>" } ou { "case": "<id de cas>" }. Les suites existantes sont dans « catalogTestSuites ».',
    '« riskLevel » (low, medium, high) fixe la profondeur : faible → smoke test, moyen → targeted regression, élevé → full regression.',
    '« changeNumber » : la référence du changement, si elle est connue. Les livraisons, critères et rapports d’un plan ne passent pas par ce fichier : ils restent tels quels.',
    'Champs d’un plan : id (seulement pour un plan existant), title (obligatoire), kind, riskLevel, changeNumber, divisions, items.',
    'Exemple d’élément : { "title": "Full regression du portail", "kind": "full", "riskLevel": "high", "items": [{ "suite": "<id de suite>" }, { "case": "<id de cas>" }] }',
  ],
  risks: [
    'Un risque produit décrit ce qui pourrait mal tourner pour le métier (« title »), par exemple : une facture émise avec un mauvais montant.',
    'likelihood et impact vont de 1 à 3 ; risk level = likelihood × impact : 6 ou 9 élevé (priorité P1), 3 ou 4 moyen (P2), 1 ou 2 faible (P3).',
    '« testCases » : les id des cas qui couvrent le risque ; ils prennent sa priorité. Un risque élevé demande au moins un cas de type « regression » et une « technique » de test.',
    '« division » : une division métier permise ; « domain » : le système, le processus ou l’interface concerné. Laisse « code » vide pour un nouveau risque : le catalogue le numérote.',
    'Champs d’un risque : id (seulement pour un risque existant), code, title (obligatoire), division, domain, likelihood, impact, technique, testCases, notes.',
    'Exemple d’élément : { "title": "Un appel est routé vers la mauvaise file d’attente", "domain": "Call flows", "likelihood": 2, "impact": 3, "technique": "decision_table", "testCases": ["<id de cas>"] }',
  ],
};
function aixRequest(kind, mode, text, withSteps) {
  const K = AIX_KINDS[kind];
  const items = K.list();
  const payload = { format: AIX_FORMAT, version: AIX_VERSION, kind };
  payload[K.key] = mode === 'edit' ? items.map(x => aixToExchange(kind, x)) : [];
  if (kind === 'plans') payload.catalogTestSuites = (state.testSuites || []).map(s => ({ id: s.id, title: s.title || '', testCases: [...(s.testCaseIds || [])] }));
  payload.catalogTestCases = [...state.testCases].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)).map(c => aixCaseRef(c, withSteps));
  const intro = mode === 'edit'
    ? `Tu es analyste de test. Voici ${items.length} ${K.many} d’un catalogue de tests, avec tous ses cas de test. Modifie ${K.the} selon cette demande : ${text || '[décris ici ce qu’il faut changer]'}.`
    : `Tu es analyste de test. À partir des cas de test de ce catalogue, propose de nouveaux ${K.many} : ${text || '[décris ici ce qu’il faut faire]'}.`;
  const rules = [
    ...(mode === 'edit'
      ? [`Garde l’« id » de chaque ${K.one} que tu modifies : le catalogue le remplacera. Un ${K.one} sans « id » sera créé. Un ${K.one} que tu ne renvoies pas reste tel quel ; la suppression se fait dans le catalogue.`]
      : [`Les nouveaux ${K.many} n’ont pas d’« id ».`]),
    ...AIX_KIND_RULES[kind],
    ...AIX_COMMON_RULES,
    `Réponds uniquement par le JSON, complet et valide, sans texte avant ni après : { "format": "${AIX_FORMAT}", "kind": "${kind}", "${K.key}": [ … ] }. Inutile de renvoyer catalogTestCases${kind === 'plans' ? ' ni catalogTestSuites' : ''}.`,
  ];
  return { intro, rules, payload, allowed: aixAllowedValues(kind) };
}
function aixRequestText(kind, mode, text, withSteps) {
  const r = aixRequest(kind, mode, text, withSteps);
  return [
    r.intro, '',
    'Règles :', ...r.rules.map(x => '- ' + x), '',
    ...(Object.keys(r.allowed).length ? ['Valeurs permises :', ...Object.keys(r.allowed).map(k => `- ${k} : ${r.allowed[k].join(', ')}`), ''] : []),
    'Les données du catalogue :',
    aixJsonText(r.payload),
  ].join('\n');
}
function aixRequestFile(kind, mode, text, withSteps) {
  const r = aixRequest(kind, mode, text, withSteps);
  return Object.assign({ instructions: [r.intro, ...r.rules], allowedValues: r.allowed }, r.payload);
}
/* Export simple (sans consigne) : se réimporte tel quel. */
function aixExportJson(kind) {
  const K = AIX_KINDS[kind];
  const o = { format: AIX_FORMAT, version: AIX_VERSION, kind, exportedAt: new Date().toISOString() };
  o[K.key] = K.list().map(x => aixToExchange(kind, x));
  return JSON.stringify(o, null, 2);
}

/* ---------- Lecture de la réponse ---------- */

function aixImportPlan(kind, text) {
  const K = AIX_KINDS[kind];
  let data;
  try { data = JSON.parse(tcxStripFence(text)); }
  catch (e) { throw new Error('JSON invalide : ' + e.message); }
  const alt = { testSuites: ['suites'], testPlans: ['plans'], productRisks: ['risks', 'risques'] }[K.key];
  const list = Array.isArray(data) ? data : (data && [K.key, ...alt].map(k => data[k]).find(Array.isArray));
  if (!Array.isArray(list)) {
    const other = Object.keys(AIX_KINDS).find(k => k !== kind && data && Array.isArray(data[AIX_KINDS[k].key]) && data[AIX_KINDS[k].key].length);
    throw new Error(other ? `Ce JSON contient des ${AIX_KINDS[other].many} : importez-le depuis l’onglet ${AIX_KINDS[other].title}.` : `Aucune liste « ${K.key} » dans le JSON.`);
  }
  const can = a => !window.QAPerm || QAPerm.can(a, K.resource);
  const collection = K.list();
  const seen = new Set();
  // Un cas : par id, sinon par titre exact s'il est unique
  const resolveCase = (ref, warnings) => {
    const r = typeof ref === 'object' && ref ? (ref.id || ref.case || ref.title) : ref;
    if (state.testCases.some(c => c.id === r)) return r;
    const byTitle = state.testCases.filter(c => tcxNorm(c.title) === tcxNorm(r));
    if (byTitle.length === 1) return byTitle[0].id;
    warnings.push(byTitle.length > 1 ? `titre ambigu : ${r}` : `cas inconnu : ${String(r).slice(0, 40)}`);
    return null;
  };
  const resolveCases = (refs, warnings) => {
    const out = [];
    [].concat(refs || []).forEach(ref => { const id = resolveCase(ref, warnings); if (id && !out.includes(id)) out.push(id); });
    return out;
  };
  const resolveDivisions = (names, warnings) => {
    const out = [];
    [].concat(names || []).forEach(n => {
      const d = (state.businessDivisions || []).find(x => x.id === n) || tcxFindByName(state.businessDivisions || [], n, 'name');
      if (d) { if (!out.includes(d.id)) out.push(d.id); } else if (n) warnings.push(`division inconnue : ${n}`);
    });
    return out;
  };

  return list.map(raw => {
    const r = raw && typeof raw === 'object' ? raw : {};
    const has = k => Object.prototype.hasOwnProperty.call(r, k);
    const base = r.id ? collection.find(x => x.id === r.id) : null;
    const warnings = [];
    let full;
    if (kind === 'suites') {
      const divs = resolveDivisions(r.divisions, warnings);
      full = {
        title: has('title') ? String(r.title || '').trim() : (base ? base.title : ''),
        divisionIds: divs.length ? divs : (base ? [...(base.divisionIds || [])] : []),
        testCaseIds: has('testCases') ? resolveCases(r.testCases, warnings) : (base ? [...(base.testCaseIds || [])] : []),
      };
      if (!full.testCaseIds.length) warnings.push('suite sans cas');
    } else if (kind === 'plans') {
      const divs = resolveDivisions(r.divisions, warnings);
      const kindOf = v => (CR_PLAN_KINDS.find(k => tcxNorm(k.id) === tcxNorm(v) || tcxNorm(k.label) === tcxNorm(v)) || {}).id;
      const riskOf = v => (CR_RISK_LEVELS.find(k => tcxNorm(k.id) === tcxNorm(v) || tcxNorm(k.label) === tcxNorm(v)) || {}).id;
      if (r.kind && !kindOf(r.kind)) warnings.push(`nature inconnue : ${r.kind}`);
      if (r.riskLevel && !riskOf(r.riskLevel)) warnings.push(`niveau de risque inconnu : ${r.riskLevel}`);
      const old = base ? (migratePlan(base).items || []) : [];
      let items = base ? tcxClone(old) : [];
      if (has('items')) {
        items = [];
        [].concat(r.items || []).forEach(it => {
          const o = it || {};
          const isSuite = o.suite != null || o.type === 'suite';
          const ref = isSuite ? (o.suite != null ? o.suite : o.id) : (o.case != null ? o.case : o.id);
          let id = null;
          if (isSuite) {
            const s = (state.testSuites || []).find(x => x.id === ref) || tcxFindByName(state.testSuites || [], ref, 'title');
            if (s) id = s.id; else warnings.push(`suite inconnue : ${String(ref).slice(0, 40)}`);
          } else id = resolveCase(ref, warnings);
          if (!id || items.some(x => x.type === (isSuite ? 'suite' : 'case') && x.id === id)) return;
          // Les lignes de données choisies pour un élément gardé restent
          const kept = old.find(x => x.type === (isSuite ? 'suite' : 'case') && x.id === id);
          items.push(kept ? tcxClone(kept) : { type: isSuite ? 'suite' : 'case', id });
        });
      }
      full = {
        title: has('title') ? String(r.title || '').trim() : (base ? base.title : ''),
        divisionIds: divs.length ? divs : (base ? [...(base.divisionIds || [])] : []),
        kind: kindOf(r.kind) || (base ? base.kind || 'change' : 'change'),
        riskLevel: has('riskLevel') ? (riskOf(r.riskLevel) || (base ? base.riskLevel || '' : '')) : (base ? base.riskLevel || '' : ''),
        changeNumber: has('changeNumber') ? String(r.changeNumber || '').trim() : (base ? base.changeNumber || '' : ''),
        items,
      };
      if (!items.length) warnings.push('plan vide');
    } else {
      const scale = (v, keep, name) => {
        if (v == null || v === '') return keep;
        const n = Math.round(Number(v));
        if (n >= 1 && n <= 3) return n;
        warnings.push(`${name} hors de 1 à 3 : ${v}`);
        return keep;
      };
      const division = r.division != null ? resolveDivisions([r.division], warnings)[0] : undefined;
      const tech = r.technique ? TEST_TECHNIQUES.find(t => tcxNorm(t.id) === tcxNorm(r.technique) || tcxNorm(t.label) === tcxNorm(r.technique)) : null;
      if (r.technique && !tech) warnings.push(`technique inconnue : ${r.technique}`);
      full = {
        code: String(r.code || '').trim() || (base ? base.code : ''),
        title: has('title') ? String(r.title || '').trim() : (base ? base.title : ''),
        divisionId: division || (base ? base.divisionId || '' : ''),
        domain: has('domain') ? String(r.domain || '').trim() : (base ? base.domain || '' : ''),
        likelihood: scale(r.likelihood, base ? Number(base.likelihood) || 2 : 2, 'likelihood'),
        impact: scale(r.impact, base ? Number(base.impact) || 2 : 2, 'impact'),
        technique: tech ? tech.id : (has('technique') && !r.technique ? '' : (base ? base.technique || '' : '')),
        testCaseIds: has('testCases') ? resolveCases(r.testCases, warnings) : (base ? [...(base.testCaseIds || [])] : []),
        notes: has('notes') ? String(r.notes || '') : (base ? base.notes || '' : ''),
      };
      const dup = full.code && (state.productRisks || []).find(x => x.code === full.code && (!base || x.id !== base.id));
      if (dup) { warnings.push(`code ${full.code} déjà pris : un nouveau code sera donné`); full.code = ''; }
      warnings.push(...riskWarnings(full));
    }
    const item = { action: base ? 'replace' : 'create', replaceId: base ? base.id : null, title: full.title, full, skip: false };
    if (base) item.before = { title: base.title };
    else if (r.id) warnings.push('identifiant inconnu dans ce catalogue : créé');
    if (r.delete) { item.skip = true; item.blocking = true; item.reason = `supprimer un ${K.one} se fait dans l’onglet`; return item; }
    if (base && seen.has(base.id)) { item.skip = true; item.blocking = true; item.reason = 'id en double dans le fichier'; return item; }
    if (base) seen.add(base.id);
    if (!full.title) { item.skip = true; item.blocking = true; item.reason = 'titre manquant'; return item; }
    if (!can(base ? 'update' : 'create')) { item.skip = true; item.blocking = true; item.reason = `votre rôle ne permet pas de ${base ? 'modifier' : 'créer'} ${K.the}`; return item; }
    if (warnings.length) item.warning = [...new Set(warnings)].join(' · ');
    return item;
  });
}

/* Applique le plan : remplacements sur place, puis créations. */
function aixApply(kind, items) {
  const res = { created: 0, replaced: 0 };
  items.filter(p => !p.skip).forEach(p => {
    const f = tcxClone(p.full);
    if (kind === 'risks') f.updatedAt = new Date().toISOString();
    if (p.action === 'replace') {
      const x = AIX_KINDS[kind].list().find(y => y.id === p.replaceId);
      if (!x) return;
      Object.assign(x, f);
      if (kind === 'plans') { delete x.suiteIds; delete x.testCaseIds; }
      res.replaced++;
      return;
    }
    if (kind === 'suites') { state.testSuites.push(Object.assign({ id: uid() }, f)); }
    if (kind === 'plans') { state.testPlans.push(Object.assign({ id: uid() }, f)); }
    if (kind === 'risks') {
      if (!Array.isArray(state.productRisks)) state.productRisks = [];
      state.productRisks.push(Object.assign({ id: uid(), createdAt: new Date().toISOString() }, f, { code: f.code || nextRiskCode() }));
    }
    res.created++;
  });
  return res;
}

/* ---------- Fenêtre « Assistance IA » ---------- */

function aixContentLabel(kind, f) {
  if (kind === 'suites') return `${f.testCaseIds.length} cas`;
  if (kind === 'plans') {
    const s = f.items.filter(i => i.type === 'suite').length, c = f.items.length - s;
    return [s && `${s} suite${s > 1 ? 's' : ''}`, c && `${c} cas`, (CR_PLAN_KINDS.find(k => k.id === f.kind) || {}).label, f.riskLevel && 'risque ' + ((CR_RISK_LEVELS.find(k => k.id === f.riskLevel) || {}).label || '').toLowerCase()].filter(Boolean).join(' · ') || '—';
  }
  const m = riskClassMeta(riskClass(f));
  return `${f.likelihood} × ${f.impact} = ${f.likelihood * f.impact} · ${m.label} · ${f.testCaseIds.length} cas`;
}
function aixStatusHtml(p) {
  if (p.skip) return `<span style="color:#8a4a1f;">${escapeHtml(p.reason || 'décoché')}</span>`;
  const what = p.action === 'replace'
    ? `<span style="color:var(--primary);">↻ remplace${p.before && p.before.title !== p.title ? ' « ' + escapeHtml(p.before.title) + ' »' : ''}</span>`
    : '<span style="color:var(--success);">＋ à créer</span>';
  return what + (p.warning ? `<div style="color:#8a4a1f;">⚠ ${escapeHtml(p.warning)}</div>` : '');
}

function openAiExchangeModal(kind) {
  const K = AIX_KINDS[kind];
  const n = K.list().length;
  let items = [];
  let pasted = '';

  const requestHtml = () => `
    <div style="font-size:13px;font-weight:600;margin-bottom:6px;">1. Préparer la demande</div>
    <div style="display:flex;gap:18px;flex-wrap:wrap;font-size:13px;margin-bottom:8px;">
      <label style="display:flex;gap:6px;align-items:center;${n ? '' : 'opacity:.5;'}"><input type="radio" name="aix-mode" value="edit" ${n ? 'checked' : 'disabled'}> Modifier ${escapeHtml(K.the)} existant${K.one === 'suite' ? 'e' : ''}s (${n})</label>
      <label style="display:flex;gap:6px;align-items:center;"><input type="radio" name="aix-mode" value="new" ${n ? '' : 'checked'}> Créer de nouve${K.one === 'suite' ? 'lles' : 'aux'} ${escapeHtml(K.many)}</label>
    </div>
    <div class="form-group">
      <label class="field-label">Ce qu’il faut faire</label>
      <textarea id="aix-text" rows="3"></textarea>
    </div>
    <label style="display:flex;gap:8px;align-items:center;font-size:12.5px;margin-bottom:6px;"><input type="checkbox" id="aix-steps"> Donner aussi les étapes de chaque cas (demande plus longue, compréhension plus fine)</label>
    <div id="aix-size" style="font-size:12px;color:var(--text-muted);margin-bottom:10px;"></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      <button class="btn btn-primary" id="aix-copy">Copier la demande pour l’IA</button>
      <button class="btn" id="aix-file">Télécharger la demande (.json)</button>
      <button class="btn" id="aix-export" ${n ? '' : 'disabled'} title="Les ${escapeHtml(K.many)} seuls, sans consigne">${ICON.download}<span>Exporter ${escapeHtml(K.the)} (.json)</span></button>
    </div>
    <div style="height:1px;background:var(--border);margin:18px 0 14px;"></div>
    <div style="font-size:13px;font-weight:600;margin-bottom:6px;">2. Importer la réponse</div>
    <div style="font-size:12.5px;color:var(--text-soft);margin-bottom:8px;">Collez la réponse de l’IA (même entourée de \`\`\`json) ou un fichier exporté. Vous verrez ce qui sera créé ou remplacé avant d’appliquer.</div>
    <textarea id="aix-answer" rows="5" style="font-family:var(--font-mono);font-size:12px;width:100%;" placeholder='{ "format": "${AIX_FORMAT}", "kind": "${kind}", "${K.key}": [ … ] }'>${escapeHtml(pasted)}</textarea>
    <input type="file" id="aix-answer-file" accept=".json,.txt,application/json,text/plain" style="margin-top:6px;">
    <div style="font-size:11.5px;color:var(--text-muted);margin-top:10px;">La demande contient les ${state.testCases.length} cas de test du catalogue (titre, dossier, types, divisions, priorité…), pour que l’IA choisisse les bons. Ne la collez pas dans une IA que votre entreprise n’autorise pas.</div>`;
  const requestFooter = () => `<button class="btn" data-close-modal>Fermer</button><button class="btn btn-primary" id="aix-analyse">Analyser la réponse →</button>`;

  const previewHtml = () => {
    const td = 'padding:6px 10px;border-bottom:1px solid var(--border);';
    const kept = items.filter(p => !p.skip).length;
    return `
      <div style="font-size:13px;color:var(--text-soft);margin-bottom:12px;padding:10px 12px;background:var(--surface-soft);border-radius:var(--radius-sm);">
        ${items.length} ${escapeHtml(K.many)} dans la réponse · <strong style="color:var(--success);">${kept}</strong> retenu${kept > 1 ? 's' : ''}. Un élément qui garde son identifiant remplace l’existant${kind === 'plans' ? ' (ses livraisons, critères et rapports restent)' : ''} ; les autres sont créés.
      </div>
      <div style="max-height:380px;overflow-y:auto;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface);">
        <table style="width:100%;border-collapse:collapse;font-size:12.5px;">
          <thead style="position:sticky;top:0;background:var(--surface-soft);"><tr>
            <th style="${td}width:30px;"></th><th style="${td}text-align:left;">${kind === 'risks' ? 'Risque' : 'Titre'}</th><th style="${td}text-align:left;width:230px;">Contenu</th><th style="${td}text-align:left;width:250px;">Action</th>
          </tr></thead>
          <tbody>${items.map((p, i) => `<tr style="${p.skip ? 'opacity:0.55;' : ''}">
            <td style="${td}"><input type="checkbox" data-aix-include="${i}" ${p.skip ? (p.blocking ? 'disabled' : '') : 'checked'}></td>
            <td style="${td}">${kind === 'risks' && p.full.code ? `<strong>${escapeHtml(p.full.code)}</strong> ` : ''}${escapeHtml(p.title || '(sans titre)')}</td>
            <td style="${td}color:var(--text-muted);">${escapeHtml(aixContentLabel(kind, p.full))}</td>
            <td style="${td}font-size:11.5px;" data-aix-status="${i}">${aixStatusHtml(p)}</td>
          </tr>`).join('')}</tbody>
        </table>
      </div>`;
  };
  const previewFooter = () => {
    const c = items.filter(p => !p.skip);
    const created = c.filter(p => p.action === 'create').length, replaced = c.length - created;
    const text = [created && `${created} nouve${K.one === 'suite' ? 'lle' : 'au'}${created > 1 ? (K.one === 'suite' ? 's' : 'x') : ''}`, replaced && `${replaced} remplacé${K.one === 'suite' ? 'e' : ''}${replaced > 1 ? 's' : ''}`].filter(Boolean).join(', ');
    return `<button class="btn" id="aix-back">← Retour</button><button class="btn btn-primary" id="aix-apply" ${c.length ? '' : 'disabled'}>${c.length ? 'Appliquer : ' + escapeHtml(text) : 'Rien à appliquer'}</button>`;
  };

  function showRequest() {
    document.getElementById('modal-body').innerHTML = requestHtml();
    document.getElementById('modal-footer').innerHTML = requestFooter();
    mountRequest(document.getElementById('modal-body'));
  }
  function mountRequest(body) {
    const mode = () => (body.querySelector('[name="aix-mode"]:checked') || {}).value || 'new';
    const text = () => body.querySelector('#aix-text').value.trim();
    const steps = () => body.querySelector('#aix-steps').checked;
    const refresh = () => {
      body.querySelector('#aix-text').placeholder = mode() === 'edit' ? K.placeholderEdit : K.placeholderNew;
      const size = aixRequestText(kind, mode(), text(), steps()).length;
      body.querySelector('#aix-size').innerHTML = `Taille de la demande : environ ${(Math.ceil(size / 1000) * 1000).toLocaleString('fr-CH')} caractères.${size > AIX_SIZE_WARN ? ' <span style="color:#8a4a1f;">C’est long : certaines IA risquent de la couper' + (steps() ? ' ; décochez les étapes.' : '.') + '</span>' : ''}`;
    };
    body.querySelectorAll('[name="aix-mode"]').forEach(r => r.onchange = refresh);
    body.querySelector('#aix-steps').onchange = refresh;
    refresh();
    body.querySelector('#aix-copy').onclick = async () => {
      toast(await tcxCopy(aixRequestText(kind, mode(), text(), steps())) ? 'Demande copiée : collez-la dans votre IA' : 'Copie impossible');
    };
    body.querySelector('#aix-file').onclick = () => tcxDownload(`demande-ia-${kind}-${today()}.json`, aixJsonText(aixRequestFile(kind, mode(), text(), steps())));
    body.querySelector('#aix-export').onclick = () => tcxDownload(`${kind}-${today()}.json`, aixExportJson(kind));
    const file = body.querySelector('#aix-answer-file');
    file.onchange = () => {
      const f = file.files && file.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => { body.querySelector('#aix-answer').value = reader.result || ''; };
      reader.readAsText(f, 'UTF-8');
    };
    document.getElementById('aix-analyse').onclick = () => {
      pasted = body.querySelector('#aix-answer').value;
      if (!pasted.trim()) { toast('Collez la réponse de l’IA'); return; }
      try { items = aixImportPlan(kind, pasted); }
      catch (e) { toast(e.message, 6000); return; }
      if (!items.length) { toast(`Aucun ${K.one} dans la réponse`); return; }
      showPreview();
    };
  }
  function showPreview() {
    document.getElementById('modal-body').innerHTML = previewHtml();
    document.getElementById('modal-footer').innerHTML = previewFooter();
    const body = document.getElementById('modal-body');
    body.querySelectorAll('[data-aix-include]').forEach(cb => cb.onchange = () => {
      const p = items[+cb.dataset.aixInclude];
      p.skip = !cb.checked;
      cb.closest('tr').style.opacity = p.skip ? '0.55' : '';
      body.querySelector(`[data-aix-status="${cb.dataset.aixInclude}"]`).innerHTML = aixStatusHtml(p);
      document.getElementById('modal-footer').innerHTML = previewFooter();
      wirePreviewFooter();
    });
    wirePreviewFooter();
  }
  function wirePreviewFooter() {
    document.getElementById('aix-back').onclick = showRequest;
    const apply = document.getElementById('aix-apply');
    if (apply) apply.onclick = () => {
      const res = aixApply(kind, items);
      save();
      closeModal();
      switchTab(K.tab);
      toast([res.created && `${res.created} créé${res.created > 1 ? 's' : ''}`, res.replaced && `${res.replaced} remplacé${res.replaced > 1 ? 's' : ''}`].filter(Boolean).join(' · ') || 'Rien à appliquer', 5000);
    };
  }

  openModal(`Assistance IA · ${K.title}`, requestHtml(), requestFooter(), (body) => {
    document.getElementById('modal').classList.add('modal-wide');
    mountRequest(body);
  });
}
