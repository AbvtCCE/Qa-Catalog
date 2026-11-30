/* Catalogue de tests — module « people.js ».
   Fait partie de l'application principale (index.html). L'ordre de chargement
   des <script> compte : voir index.html. Ne pas ouvrir isolément. */
/* ===== Personnes : testeurs, compétences, acteurs et liens =====
   - Type de testeur : interne, interne métier, externe, fournisseur (tester.kind, company, role).
   - Compétences ISTQB d'un testeur interne : 8 axes notés de 0 à 4 (tester.skills,
     skillsAssessedAt), montrés en radar (octogone). Check-list AU-06 : « un tableau qui montre
     qui sait tester quoi ».
   - Compétences attendues sur un projet : project.expectedSkills {axe: 0-4}, project.skillNotes,
     project.testerIds (l'équipe) ; comparées au meilleur niveau de l'équipe.
   - Acteurs (parties prenantes, check-list AU-04) : state.actors [{id, name, role, organisation,
     kind, influence 1-3, interest 1-3, attitude, expectations, notes, nextAction, nextActionDate,
     interactions [{id, date, type, sentiment, summary}], createdAt}].
   - Liens entre personnes (testeurs et acteurs) : state.relations [{id, from, to, kind, note}],
     from et to valant « t:<id testeur> » ou « a:<id acteur> ». */

const TESTER_KINDS = [
  { id: 'internal', label: 'Interne', internal: true, desc: 'Employé de l’entreprise qui teste : QA, équipe de test.' },
  { id: 'business', label: 'Interne métier', internal: true, desc: 'Utilisateur clé ou expert métier de l’entreprise, qui teste en plus de son travail.' },
  { id: 'external', label: 'Externe', internal: false, desc: 'Consultant, régie ou prestataire de test.' },
  { id: 'vendor', label: 'Fournisseur', internal: false, desc: 'Éditeur ou intégrateur qui teste sa propre livraison.' },
];
/* Huit axes tirés des syllabus ISTQB (Foundation v4.0 et modules avancés). */
const ISTQB_SKILLS = [
  { id: 'fundamentals', label: 'Fondamentaux du test', short: 'Fondamentaux', ref: 'CTFL ch. 1', desc: 'Principes du test, processus et rôles : savoir pourquoi et comment on teste.' },
  { id: 'lifecycle', label: 'Test dans le cycle de vie', short: 'Cycle de vie', ref: 'CTFL ch. 2, CTFL-AT', desc: 'Niveaux et types de test, test en agile et en DevOps, test de maintenance et de régression.' },
  { id: 'static', label: 'Test statique et revues', short: 'Revues', ref: 'CTFL ch. 3', desc: 'Relire exigences et spécifications, mener une revue, trouver les défauts avant l’exécution.' },
  { id: 'design', label: 'Analyse et conception des tests', short: 'Conception', ref: 'CTFL ch. 4, CTAL-TA', desc: 'Partitions, valeurs limites, tables de décision, transitions d’état, test basé sur l’expérience, critères d’acceptation.' },
  { id: 'management', label: 'Gestion des tests et des défauts', short: 'Gestion', ref: 'CTFL ch. 5, CTAL-TM', desc: 'Planifier, estimer, suivre, test basé sur les risques, rapports, gestion des défauts.' },
  { id: 'tools', label: 'Outils et automatisation', short: 'Automatisation', ref: 'CTFL ch. 6, CT-TAE', desc: 'Utiliser les outils de test, automatiser des tests et maintenir l’automatisation.' },
  { id: 'domain', label: 'Connaissance métier', short: 'Métier', ref: 'CTFL 1.5.1', desc: 'Comprendre les processus, les règles et le vocabulaire du métier, et ce qui compte pour les utilisateurs.' },
  { id: 'soft', label: 'Communication et travail en équipe', short: 'Communication', ref: 'CTFL 1.5.1, 1.5.2', desc: 'Annoncer défauts et risques avec tact, collaborer avec le métier et les développeurs, esprit critique.' },
];
const SKILL_LEVELS = [
  { v: 0, label: 'Aucune', desc: 'Jamais pratiqué.' },
  { v: 1, label: 'Notions', desc: 'Connaît le principe, n’a pas encore pratiqué seul.' },
  { v: 2, label: 'Guidé', desc: 'Pratique avec de l’aide ou un modèle.' },
  { v: 3, label: 'Autonome', desc: 'Pratique seul, avec un résultat fiable.' },
  { v: 4, label: 'Référent', desc: 'Forme et conseille les autres.' },
];
const ACTOR_KINDS = [
  { id: 'internal', label: 'Interne' }, { id: 'external', label: 'Externe' },
  { id: 'vendor', label: 'Fournisseur' }, { id: 'client', label: 'Client' }, { id: 'authority', label: 'Autorité, audit' },
];
const ACTOR_ATTITUDES = [
  { id: 'champion', label: 'Moteur', badge: 'badge-success', desc: 'Porte la qualité et la défend.' },
  { id: 'supporter', label: 'Favorable', badge: 'badge-success', desc: 'Soutient quand on le sollicite.' },
  { id: 'neutral', label: 'Neutre', badge: '', desc: 'Ni pour ni contre.' },
  { id: 'skeptic', label: 'Réservé', badge: 'badge-warning', desc: 'Doute de l’intérêt ou du coût du test.' },
  { id: 'opponent', label: 'Opposé', badge: 'badge-danger', desc: 'Freine ou conteste la démarche.' },
];
const INTERACTION_TYPES = [
  { id: 'meeting', label: 'Réunion' }, { id: 'workshop', label: 'Atelier' }, { id: 'call', label: 'Appel' },
  { id: 'message', label: 'E-mail ou message' }, { id: 'report', label: 'Rapport envoyé' }, { id: 'informal', label: 'Échange informel' },
];
const INTERACTION_SENTIMENTS = [
  { id: 'positive', label: 'Positif', color: 'var(--success)' }, { id: 'neutral', label: 'Neutre', color: 'var(--text-muted)' },
  { id: 'negative', label: 'Tendu', color: '#8a3a2c' },
];
/* Liens : libellé dans le sens « de → vers », et dans l'autre sens. */
const RELATION_KINDS = [
  { id: 'manager', label: 'est responsable de', inverse: 'a pour responsable' },
  { id: 'works', label: 'travaille avec', inverse: 'travaille avec' },
  { id: 'mentor', label: 'accompagne', inverse: 'est accompagné par' },
  { id: 'backup', label: 'est suppléant de', inverse: 'a pour suppléant' },
  { id: 'tests_for', label: 'teste pour', inverse: 'reçoit les tests de' },
  { id: 'influences', label: 'influence', inverse: 'est influencé par' },
  { id: 'tension', label: 'relation difficile avec', inverse: 'relation difficile avec' },
];
/* Grille influence × intérêt (Mendelow) : ce qu'il faut faire avec chaque acteur. */
const ACTOR_STRATEGIES = {
  manage: { id: 'manage', label: 'Associer de près', desc: 'Le consulter, l’informer en premier, l’impliquer dans les décisions.' },
  satisfy: { id: 'satisfy', label: 'Satisfaire', desc: 'Peu de détails, mais des résultats et pas de surprise.' },
  inform: { id: 'inform', label: 'Informer', desc: 'Le tenir au courant régulièrement ; un relais utile.' },
  monitor: { id: 'monitor', label: 'Surveiller', desc: 'Un contact de temps en temps suffit.' },
};
// Lignes : influence 3, 2, 1 ; colonnes : intérêt 1, 2, 3
const ACTOR_GRID = { 3: ['satisfy', 'manage', 'manage'], 2: ['satisfy', 'inform', 'manage'], 1: ['monitor', 'monitor', 'inform'] };
function actorStrategy(a) {
  const inf = Math.min(3, Math.max(1, Number(a.influence) || 2)), int = Math.min(3, Math.max(1, Number(a.interest) || 2));
  return ACTOR_STRATEGIES[ACTOR_GRID[inf][int - 1]];
}

/* Sous-onglets de l'onglet Testeurs (renderTesters, renderers.js) ; le dernier choisi est retenu. */
const TESTERS_TABS = [
  { id: 'testers', label: 'Testeurs' },
  { id: 'actors', label: 'Acteurs et liens' },
  { id: 'skills', label: 'Compétences par projet' },
  { id: 'divisions', label: 'Divisions métier' },
  { id: 'levels', label: 'Niveaux' },
];
const TESTERS_TAB_KEY = 'qa-testers-tab';
function testersSubTab() {
  try { const v = localStorage.getItem(TESTERS_TAB_KEY); return TESTERS_TABS.some(t => t.id === v) ? v : 'testers'; } catch (e) { return 'testers'; }
}
function setTestersSubTab(id) {
  try { localStorage.setItem(TESTERS_TAB_KEY, id); } catch (e) { /* navigation privée */ }
}

const testerKind = t => TESTER_KINDS.find(k => k.id === (t && t.kind)) || null;
const isInternalTester = t => !!(testerKind(t) || {}).internal;
const peopleCanEdit = (resource) => !window.QAPerm || QAPerm.can('update', resource || 'testers');
const hasSkills = t => !!(t && t.skills && ISTQB_SKILLS.some(s => t.skills[s.id] != null && t.skills[s.id] !== ''));
const skillVal = (t, id) => (t && t.skills && t.skills[id] != null && t.skills[id] !== '' ? Number(t.skills[id]) : null);

/* ---------- Personnes et liens ---------- */

function personByRef(ref) {
  const [type, id] = String(ref || '').split(':');
  if (type === 't') { const t = (state.testers || []).find(x => x.id === id); return t ? { ref, type, obj: t, name: t.name || '(sans nom)', sub: (testerKind(t) || {}).label || 'Testeur' } : null; }
  if (type === 'a') { const a = (state.actors || []).find(x => x.id === id); return a ? { ref, type, obj: a, name: a.name || '(sans nom)', sub: a.role || 'Acteur' } : null; }
  return null;
}
function allPersons() {
  return [
    ...(state.testers || []).map(t => personByRef('t:' + t.id)),
    ...(state.actors || []).map(a => personByRef('a:' + a.id)),
  ].filter(Boolean).sort((x, y) => x.name.localeCompare(y.name));
}
function relationsOf(ref) {
  return (state.relations || []).filter(r => r.from === ref || r.to === ref).map(r => {
    const out = r.from === ref;
    const other = personByRef(out ? r.to : r.from);
    const k = RELATION_KINDS.find(x => x.id === r.kind) || RELATION_KINDS[1];
    return other ? { rel: r, other, text: out ? k.label : k.inverse } : null;
  }).filter(Boolean);
}
/* À appeler quand une personne disparaît : ses liens et sa place dans les équipes de projet. */
function peopleCleanup(ref) {
  state.relations = (state.relations || []).filter(r => r.from !== ref && r.to !== ref);
  const [type, id] = ref.split(':');
  if (type === 't') (state.projects || []).forEach(p => { if (Array.isArray(p.testerIds)) p.testerIds = p.testerIds.filter(x => x !== id); });
}
function relationsListHtml(ref, canEdit) {
  const rels = relationsOf(ref);
  return `${rels.length ? `<ul class="ppl-rel-list">${rels.map(x => `<li>
      <span style="color:var(--text-muted);">${escapeHtml(x.text)}</span>
      <a href="#" data-ppl-open="${x.other.ref}">${escapeHtml(x.other.name)}</a>
      <span class="badge" style="font-size:10.5px;">${escapeHtml(x.other.sub)}</span>
      ${x.rel.note ? `<span style="color:var(--text-muted);font-size:12px;">· ${escapeHtml(x.rel.note)}</span>` : ''}
      ${canEdit ? `<button class="btn-icon btn-ghost" data-ppl-unlink="${x.rel.id}" title="Retirer ce lien" style="width:22px;height:22px;">${ICON.close}</button>` : ''}
    </li>`).join('')}</ul>` : '<p style="font-size:12.5px;color:var(--text-muted);margin:0 0 6px;">Aucun lien.</p>'}
    ${canEdit ? `<button class="btn btn-sm" data-ppl-link="${ref}">${ICON.plus}<span>Ajouter un lien</span></button>` : ''}`;
}
/* Branche les liens d'une fiche : ouvrir l'autre personne, retirer, ajouter. reopen() réaffiche la fiche. */
function wireRelations(root, reopen) {
  root.querySelectorAll('[data-ppl-open]').forEach(a => a.onclick = (e) => { e.preventDefault(); openPersonSheet(a.dataset.pplOpen); });
  root.querySelectorAll('[data-ppl-unlink]').forEach(b => b.onclick = () => {
    state.relations = (state.relations || []).filter(r => r.id !== b.dataset.pplUnlink);
    save();
    reopen();
  });
  root.querySelectorAll('[data-ppl-link]').forEach(b => b.onclick = () => openRelationModal(b.dataset.pplLink, reopen));
}
function openPersonSheet(ref) {
  const [type, id] = String(ref).split(':');
  if (type === 't') openTesterSheet(id); else if (type === 'a') openActorSheet(id);
}

function openRelationModal(fromRef, after) {
  const me = personByRef(fromRef);
  if (!me) return;
  const others = allPersons().filter(p => p.ref !== fromRef);
  if (!others.length) { toast('Ajoutez d’abord une autre personne (testeur ou acteur)'); return; }
  const opt = list => list.map(p => `<option value="${p.ref}">${escapeHtml(p.name)} · ${escapeHtml(p.sub)}</option>`).join('');
  openModal(`Nouveau lien · ${me.name}`, `
    <div class="form-group">
      <label class="field-label">${escapeHtml(me.name)}…</label>
      <select id="rel-kind">${RELATION_KINDS.map(k => `<option value="${k.id}">${escapeHtml(k.label)}</option>`).join('')}</select>
    </div>
    <div class="form-group">
      <label class="field-label">…qui ?</label>
      <select id="rel-to">
        ${others.some(p => p.type === 't') ? `<optgroup label="Testeurs">${opt(others.filter(p => p.type === 't'))}</optgroup>` : ''}
        ${others.some(p => p.type === 'a') ? `<optgroup label="Acteurs">${opt(others.filter(p => p.type === 'a'))}</optgroup>` : ''}
      </select>
    </div>
    <div class="form-group">
      <label class="field-label">Note <span class="hint">optionnel</span></label>
      <input type="text" id="rel-note" placeholder="Ex. depuis le projet X, binôme pour les tests d’interface">
    </div>
    <div id="rel-preview" style="font-size:12.5px;color:var(--text-soft);"></div>
  `, `<button class="btn" data-close-modal>Annuler</button><button class="btn btn-primary" id="rel-save">Ajouter le lien</button>`, (body) => {
    const preview = () => {
      const k = RELATION_KINDS.find(x => x.id === body.querySelector('#rel-kind').value);
      const o = personByRef(body.querySelector('#rel-to').value);
      body.querySelector('#rel-preview').textContent = o ? `${me.name} ${k.label} ${o.name} ; vu depuis ${o.name} : ${k.inverse} ${me.name}.` : '';
    };
    body.querySelector('#rel-kind').onchange = preview;
    body.querySelector('#rel-to').onchange = preview;
    preview();
    document.getElementById('rel-save').onclick = () => {
      const to = body.querySelector('#rel-to').value, kind = body.querySelector('#rel-kind').value;
      if (!Array.isArray(state.relations)) state.relations = [];
      // Même lien déjà noté (dans les deux sens pour un lien symétrique : « travaille avec »)
      const k = RELATION_KINDS.find(x => x.id === kind);
      const symmetric = k.label === k.inverse;
      if (state.relations.some(r => r.kind === kind && ((r.from === fromRef && r.to === to) || (symmetric && r.from === to && r.to === fromRef)))) {
        toast('Ce lien existe déjà'); return;
      }
      state.relations.push({ id: uid(), from: fromRef, to, kind, note: body.querySelector('#rel-note').value.trim() });
      save();
      toast('Lien ajouté');
      if (after) after(); else closeModal();
    };
  });
}

/* ---------- Radar des compétences (octogone) ---------- */

/* series : [{values: {axe: 0-4}, color, dashed, fill}] ; opts.size, opts.labels. */
function skillsRadarSvg(series, opts) {
  const o = Object.assign({ size: 360, labels: true }, opts || {});
  const W = o.labels ? o.size + 40 : o.size, H = o.labels ? o.size - 20 : o.size;
  const cx = W / 2, cy = H / 2, R = o.labels ? o.size / 2 - 62 : o.size / 2 - 6;
  const n = ISTQB_SKILLS.length;
  const ang = i => (-90 + i * 360 / n) * Math.PI / 180;
  const pt = (i, v) => [cx + R * (v / 4) * Math.cos(ang(i)), cy + R * (v / 4) * Math.sin(ang(i))];
  const poly = v => ISTQB_SKILLS.map((s, i) => pt(i, typeof v === 'function' ? v(s) : v).map(x => x.toFixed(1)).join(',')).join(' ');
  const rings = [1, 2, 3, 4].map(k => `<polygon points="${poly(k)}" style="fill:none;stroke:var(--border);stroke-width:${k === 4 ? 1.2 : 0.8};"/>`).join('');
  const axes = ISTQB_SKILLS.map((s, i) => { const [x, y] = pt(i, 4); return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" style="stroke:var(--border);stroke-width:0.8;"/>`; }).join('');
  const labels = o.labels ? ISTQB_SKILLS.map((s, i) => {
    const c = Math.cos(ang(i)), sn = Math.sin(ang(i));
    const [x, y] = [cx + (R + 12) * c, cy + (R + 12) * sn];
    const anchor = c > 0.3 ? 'start' : c < -0.3 ? 'end' : 'middle';
    return `<text x="${x.toFixed(1)}" y="${(y + (sn > 0.3 ? 10 : sn < -0.3 ? -3 : 4)).toFixed(1)}" text-anchor="${anchor}" style="font-size:11px;fill:var(--text-soft);"><title>${escapeHtml(s.label + ' (' + s.ref + ')')}</title>${escapeHtml(s.short)}</text>`;
  }).join('') + [1, 2, 3, 4].map(k => `<text x="${(cx + 3).toFixed(1)}" y="${(cy - R * k / 4 + 3).toFixed(1)}" style="font-size:9px;fill:var(--text-muted);">${k}</text>`).join('') : '';
  const shapes = (series || []).map(s => {
    const vals = sk => Number((s.values || {})[sk.id]) || 0;
    const dots = ISTQB_SKILLS.map((sk, i) => { const [x, y] = pt(i, vals(sk)); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${o.labels ? 2.6 : 1.6}" style="fill:${s.color};"/>`; }).join('');
    return `<polygon points="${poly(vals)}" style="fill:${s.fill === false ? 'none' : s.color};fill-opacity:0.16;stroke:${s.color};stroke-width:${o.labels ? 2 : 1.4};${s.dashed ? 'stroke-dasharray:5 4;' : ''}"/>${s.dashed ? '' : dots}`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="ppl-radar" role="img" aria-label="Compétences ISTQB">${rings}${axes}${shapes}${labels}</svg>`;
}
const RADAR_COLORS = { tester: 'var(--primary)', expected: '#c0782a', team: 'var(--success)' };
function radarLegendHtml(items) {
  return `<div class="ppl-legend">${items.map(([color, label, dashed]) => `<span><i style="border-color:${color};${dashed ? 'border-style:dashed;' : `background:${color};`}"></i>${escapeHtml(label)}</span>`).join('')}</div>`;
}

/* ---------- Fiche testeur : champs supplémentaires et compétences ---------- */

/* Champs ajoutés à la fenêtre du testeur (renderers.js, openTesterModal). */
function testerExtraFieldsHtml(t) {
  const kind = t.kind || '';
  return `
    <div class="form-row form-row-3">
      <div class="form-group">
        <label class="field-label">Type</label>
        <select id="tst-kind"><option value="">— À préciser —</option>${TESTER_KINDS.map(k => `<option value="${k.id}" ${kind === k.id ? 'selected' : ''} title="${escapeHtml(k.desc)}">${escapeHtml(k.label)}</option>`).join('')}</select>
      </div>
      <div class="form-group">
        <label class="field-label">Fonction</label>
        <input type="text" id="tst-role" value="${escapeHtml(t.role || '')}" placeholder="Ex. Test analyst, key user">
      </div>
      <div class="form-group" id="tst-company-row">
        <label class="field-label">Société</label>
        <input type="text" id="tst-company" value="${escapeHtml(t.company || '')}" placeholder="Pour un externe ou un fournisseur">
      </div>
    </div>
    <div class="form-group" id="tst-skills-row">
      <label class="field-label">Compétences ISTQB <span class="hint">0 aucune · 1 notions · 2 guidé · 3 autonome · 4 référent</span></label>
      <div class="ppl-skill-edit">
        ${ISTQB_SKILLS.map(s => `<div class="ppl-skill-row" title="${escapeHtml(s.desc)}">
          <div><strong>${escapeHtml(s.label)}</strong> <span style="color:var(--text-muted);font-size:11px;">${escapeHtml(s.ref)}</span></div>
          <div class="ppl-seg" data-skill="${s.id}">${SKILL_LEVELS.map(l => `<button type="button" class="${skillVal(t, s.id) === l.v ? 'on' : ''}" data-v="${l.v}" title="${escapeHtml(l.label + ' : ' + l.desc)}">${l.v}</button>`).join('')}</div>
        </div>`).join('')}
      </div>
      <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">Évaluées avec la personne, à partir d’exemples concrets ; recliquer un niveau l’efface.${t.skillsAssessedAt ? ` Dernière évaluation : ${escapeHtml(wrFmt(t.skillsAssessedAt))}.` : ''}</div>
    </div>`;
}
function wireTesterExtraFields(body, t) {
  const skills = Object.assign({}, t.skills || {});
  const sync = () => {
    const k = TESTER_KINDS.find(x => x.id === body.querySelector('#tst-kind').value);
    body.querySelector('#tst-skills-row').style.display = k && k.internal ? '' : 'none';
    body.querySelector('#tst-company-row').style.visibility = k && !k.internal ? 'visible' : 'hidden';
  };
  body.querySelector('#tst-kind').onchange = sync;
  sync();
  body.querySelectorAll('.ppl-seg').forEach(seg => seg.querySelectorAll('button').forEach(b => b.onclick = () => {
    const id = seg.dataset.skill, v = Number(b.dataset.v);
    if (skills[id] === v) delete skills[id]; else skills[id] = v;
    seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', skills[id] === Number(x.dataset.v)));
  }));
  return () => {
    const kind = body.querySelector('#tst-kind').value;
    const before = JSON.stringify(t.skills || {});
    t.kind = kind || '';
    t.role = body.querySelector('#tst-role').value.trim();
    t.company = TESTER_KINDS.some(k => k.id === kind && !k.internal) ? body.querySelector('#tst-company').value.trim() : '';
    if ((TESTER_KINDS.find(k => k.id === kind) || {}).internal) {
      t.skills = skills;
      if (JSON.stringify(skills) !== before) t.skillsAssessedAt = today();
    }
  };
}

function strengthsHtml(t) {
  const strong = ISTQB_SKILLS.filter(s => skillVal(t, s.id) >= 3);
  const weak = ISTQB_SKILLS.filter(s => skillVal(t, s.id) != null && skillVal(t, s.id) <= 1);
  const li = s => `<li><strong>${escapeHtml(s.label)}</strong> <span style="color:var(--text-muted);">${skillVal(t, s.id)} · ${escapeHtml(SKILL_LEVELS[skillVal(t, s.id)].label.toLowerCase())} · ${escapeHtml(s.ref)}</span></li>`;
  return `<div class="ppl-sw">
    <div><div class="tcv-label">Forces</div>${strong.length ? `<ul>${strong.map(li).join('')}</ul>` : '<p>Aucun axe à 3 ou plus.</p>'}</div>
    <div><div class="tcv-label">À développer</div>${weak.length ? `<ul>${weak.map(li).join('')}</ul>` : '<p>Aucun axe à 1 ou moins.</p>'}</div>
  </div>`;
}

function openTesterSheet(id) {
  const t = (state.testers || []).find(x => x.id === id);
  if (!t) return;
  const k = testerKind(t);
  const canEdit = peopleCanEdit('testers');
  const lvl = t.levelId ? levelById(t.levelId) : null;
  const divs = (t.divisionIds || []).map(d => ((state.businessDivisions || []).find(x => x.id === d) || {}).name).filter(Boolean);
  const projects = (state.projects || []).filter(p => (p.testerIds || []).includes(t.id));
  const field = (name, html) => (html ? `<div class="tcv-field"><div class="tcv-label">${name}</div><div class="tcv-value">${html}</div></div>` : '');
  const projectGaps = p => {
    const exp = p.expectedSkills || {};
    const gaps = ISTQB_SKILLS.filter(s => Number(exp[s.id]) > 0 && (skillVal(t, s.id) == null || skillVal(t, s.id) < Number(exp[s.id])));
    if (!k || !k.internal) return '<span style="color:var(--text-muted);">compétences non suivies (externe)</span>';
    if (!hasSkills(t)) return '<span style="color:var(--text-muted);">compétences à évaluer</span>';
    return gaps.length ? `<span style="color:#8a4a1f;">à renforcer : ${gaps.map(s => escapeHtml(s.short) + ' (' + (skillVal(t, s.id) ?? '–') + ' / ' + exp[s.id] + ')').join(', ')}</span>` : '<span style="color:var(--success);">au niveau attendu</span>';
  };
  const skillsBlock = !k
    ? '<p style="font-size:13px;color:var(--text-soft);">Précisez le type du testeur (Modifier) : les compétences ISTQB se suivent pour les testeurs internes.</p>'
    : !k.internal
      ? `<p style="font-size:13px;color:var(--text-soft);">${escapeHtml(k.label)} : les compétences sont fixées par le contrat ou la société${t.company ? ' (' + escapeHtml(t.company) + ')' : ''}, elles ne sont pas évaluées ici.</p>`
      : !hasSkills(t)
        ? `<p style="font-size:13px;color:var(--text-soft);">Compétences pas encore évaluées. ${canEdit ? 'Cliquez « Modifier » et notez les 8 axes avec la personne.' : ''}</p>`
        : `<div class="ppl-radar-wrap">${skillsRadarSvg([{ values: t.skills, color: RADAR_COLORS.tester }])}<div style="flex:1;min-width:240px;">${strengthsHtml(t)}
            <div style="font-size:11.5px;color:var(--text-muted);margin-top:8px;">Évaluées le ${t.skillsAssessedAt ? escapeHtml(wrFmt(t.skillsAssessedAt)) : '–'}. Échelle : ${SKILL_LEVELS.map(l => l.v + ' ' + l.label.toLowerCase()).join(', ')}.</div></div></div>`;
  const reopen = () => openTesterSheet(id);
  openModal(t.name || 'Testeur', `
    <div class="tcv-badges" style="margin-bottom:12px;">
      <span class="badge ${k ? (k.internal ? 'badge-primary' : 'badge-accent') : 'badge-warning'}">${escapeHtml(k ? k.label : 'Type à préciser')}</span>
      ${t.role ? `<span class="badge">${escapeHtml(t.role)}</span>` : ''}
      ${t.company ? `<span class="badge">${escapeHtml(t.company)}</span>` : ''}
    </div>
    <div class="tcv-grid">
      ${field('Niveau', lvl ? escapeHtml(lvl.name) : '')}
      ${field('Divisions métier', divs.map(d => `<span class="badge badge-accent">${escapeHtml(d)}</span>`).join(' '))}
      ${field('Peut exécuter', t.levelId ? `${casesAccessibleTo(t, state.testCases).length} cas sur ${state.testCases.length}` : '')}
      ${field('Notes', escapeHtml(t.notes || ''))}
    </div>
    <div class="tcv-section">Compétences ISTQB</div>
    ${skillsBlock}
    <div class="tcv-section">Projets</div>
    ${projects.length ? `<ul class="ppl-rel-list">${projects.map(p => `<li><strong>${escapeHtml(p.name)}</strong> · ${projectGaps(p)}</li>`).join('')}</ul>` : '<p style="font-size:12.5px;color:var(--text-muted);margin:0;">Dans aucune équipe de projet (Testeurs › Compétences par projet).</p>'}
    <div class="tcv-section">Liens avec d’autres personnes</div>
    ${relationsListHtml('t:' + t.id, canEdit)}
  `, `<span style="flex:1;"></span><button class="btn" data-close-modal>Fermer</button>${canEdit ? `<button class="btn btn-primary" id="tsh-edit">${ICON.edit}<span>Modifier</span></button>` : ''}`, (body) => {
    document.getElementById('modal').classList.add('modal-wide');
    wireRelations(body, reopen);
    const edit = document.getElementById('tsh-edit');
    if (edit) edit.onclick = () => openTesterModal(t.id);
  });
}

/* ---------- Compétences attendues par projet ---------- */

function projectTeam(p) {
  const team = (p.testerIds || []).map(id => (state.testers || []).find(t => t.id === id)).filter(Boolean);
  const evaluated = team.filter(t => isInternalTester(t) && hasSkills(t));
  const coverage = {};
  ISTQB_SKILLS.forEach(s => {
    const vals = evaluated.map(t => skillVal(t, s.id)).filter(v => v != null);
    coverage[s.id] = vals.length ? Math.max(...vals) : null;
  });
  return { team, evaluated, coverage };
}
const PPL_PROJECT_KEY = 'qa-ppl-project';

function renderProjectSkills(root) {
  const projects = state.projects || [];
  if (!projects.length) {
    root.innerHTML = emptyState('Aucun projet', 'Créez d’abord un projet dans l’onglet Projets : vous pourrez ensuite définir les compétences attendues d’un testeur et l’équipe.');
    return;
  }
  let pid = '';
  try { pid = localStorage.getItem(PPL_PROJECT_KEY) || ''; } catch (e) { pid = ''; }
  const p = projects.find(x => x.id === pid) || projects[0];
  const canEdit = peopleCanEdit('projects');
  const exp = Object.assign({}, p.expectedSkills || {});
  const notes = Object.assign({}, p.skillNotes || {});
  const teamIds = new Set(p.testerIds || []);
  const { team, evaluated, coverage } = projectTeam(p);
  const compareWith = root.dataset.compare || 'team';
  const dis = canEdit ? '' : 'disabled';
  const cmp = compareWith === 'team' ? null : evaluated.find(t => t.id === compareWith);
  const series = [{ values: exp, color: RADAR_COLORS.expected, dashed: true, fill: false }];
  if (cmp) series.push({ values: cmp.skills, color: RADAR_COLORS.tester });
  else if (evaluated.length) series.push({ values: Object.fromEntries(Object.entries(coverage).map(([k, v]) => [k, v || 0])), color: RADAR_COLORS.team });
  const cell = (v, e) => {
    if (v == null) return '<td class="ppl-gap-na">–</td>';
    const gap = (Number(e) || 0) - v;
    return `<td class="${!Number(e) ? '' : gap <= 0 ? 'ppl-gap-ok' : gap === 1 ? 'ppl-gap-warn' : 'ppl-gap-bad'}">${v}</td>`;
  };
  const uncovered = ISTQB_SKILLS.filter(s => Number(exp[s.id]) > 0 && (coverage[s.id] == null || coverage[s.id] < Number(exp[s.id])));
  const testers = (state.testers || []).slice().sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  root.innerHTML = `
    <div class="card" style="margin-bottom:16px;">
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
        <label style="font-size:13px;">Projet <select id="ps-project">${projects.map(x => `<option value="${x.id}" ${x.id === p.id ? 'selected' : ''}>${escapeHtml(x.name)}</option>`).join('')}</select></label>
        <span style="font-size:12.5px;color:var(--text-soft);flex:1;">Le profil attendu d’un testeur sur ce projet, comparé à l’équipe. Les niveaux : ${SKILL_LEVELS.map(l => l.v + ' ' + l.label.toLowerCase()).join(', ')}.</span>
      </div>
    </div>
    <div style="display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start;margin-bottom:16px;">
      <div class="card" style="flex:1.3;min-width:380px;">
        <h3 style="font-size:15px;margin:0 0 8px;">Compétences attendues</h3>
        <table class="ppl-exp">
          ${ISTQB_SKILLS.map(s => `<tr title="${escapeHtml(s.desc)}">
            <td><strong>${escapeHtml(s.label)}</strong><div style="font-size:11px;color:var(--text-muted);">${escapeHtml(s.ref)}</div></td>
            <td><div class="ppl-seg" data-exp="${s.id}">${SKILL_LEVELS.map(l => `<button type="button" class="${Number(exp[s.id]) === l.v && exp[s.id] != null ? 'on' : ''}" data-v="${l.v}" title="${escapeHtml(l.label)}" ${dis}>${l.v}</button>`).join('')}</div></td>
            <td><input data-exp-note="${s.id}" value="${escapeHtml(notes[s.id] || '')}" placeholder="Pourquoi sur ce projet" ${dis}></td>
          </tr>`).join('')}
        </table>
        <h3 style="font-size:15px;margin:14px 0 6px;">Équipe du projet</h3>
        ${testers.length ? `<div class="check-group" id="ps-team">${testers.map(t => `<label class="check-pill ${teamIds.has(t.id) ? 'checked' : ''}"><input type="checkbox" value="${t.id}" ${teamIds.has(t.id) ? 'checked' : ''} ${dis}><span>${escapeHtml(t.name)}${testerKind(t) ? ' · ' + escapeHtml(testerKind(t).label.toLowerCase()) : ''}</span></label>`).join('')}</div>` : '<p style="font-size:12.5px;color:var(--text-muted);">Aucun testeur : ajoutez-en dans l’onglet Testeurs.</p>'}
        ${canEdit ? '<button class="btn btn-primary btn-sm" id="ps-save" style="margin-top:12px;">Enregistrer le profil et l’équipe</button>' : ''}
      </div>
      <div class="card" style="flex:1;min-width:320px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <h3 style="font-size:15px;margin:0;">Attendu et équipe</h3>
          <select id="ps-compare" style="font-size:12.5px;"><option value="team">Meilleur niveau de l’équipe</option>${evaluated.map(t => `<option value="${t.id}" ${compareWith === t.id ? 'selected' : ''}>${escapeHtml(t.name)}</option>`).join('')}</select>
        </div>
        ${skillsRadarSvg(series)}
        ${radarLegendHtml([[RADAR_COLORS.expected, 'Attendu', true], [cmp ? RADAR_COLORS.tester : RADAR_COLORS.team, cmp ? cmp.name : 'Meilleur niveau de l’équipe']])}
        ${!evaluated.length ? '<p style="font-size:12.5px;color:var(--text-muted);margin:6px 0 0;">Aucun testeur interne évalué dans l’équipe.</p>' : ''}
      </div>
    </div>
    <div class="card" style="overflow-x:auto;">
      <h3 style="font-size:15px;margin:0 0 8px;">Écarts</h3>
      ${team.length ? `<table class="ppl-gaps">
        <thead><tr><th>Compétence</th><th>Attendu</th>${team.map(t => `<th title="${escapeHtml((testerKind(t) || {}).label || '')}">${escapeHtml(t.name)}</th>`).join('')}<th>Meilleur</th></tr></thead>
        <tbody>${ISTQB_SKILLS.map(s => `<tr><td>${escapeHtml(s.label)}</td><td><strong>${exp[s.id] != null ? exp[s.id] : '–'}</strong></td>
          ${team.map(t => (isInternalTester(t) ? cell(skillVal(t, s.id), exp[s.id]) : '<td class="ppl-gap-na" title="Externe : non évalué">n.é.</td>')).join('')}
          ${cell(coverage[s.id], exp[s.id])}</tr>`).join('')}</tbody>
      </table>
      <p style="font-size:12.5px;margin:10px 0 0;color:${uncovered.length ? '#8a4a1f' : 'var(--success)'};">${uncovered.length
        ? `À couvrir : ${uncovered.map(s => `${escapeHtml(s.label)} (attendu ${exp[s.id]}, meilleur ${coverage[s.id] != null ? coverage[s.id] : 'non évalué'})`).join(' ; ')}. Pistes : former ou accompagner (lien « accompagne »), ou s’appuyer sur un externe.`
        : (Object.values(exp).some(v => Number(v) > 0) ? 'L’équipe couvre chaque compétence attendue.' : 'Définissez les compétences attendues à gauche.')}</p>` : '<p style="font-size:12.5px;color:var(--text-muted);margin:0;">Choisissez l’équipe du projet.</p>'}
    </div>`;

  root.querySelector('#ps-project').onchange = (e) => { try { localStorage.setItem(PPL_PROJECT_KEY, e.target.value); } catch (er) { /* navigation privée */ } delete root.dataset.compare; renderProjectSkills(root); };
  root.querySelector('#ps-compare').onchange = (e) => { root.dataset.compare = e.target.value; renderProjectSkills(root); };
  if (!canEdit) return;
  root.querySelectorAll('[data-exp]').forEach(seg => seg.querySelectorAll('button').forEach(b => b.onclick = () => {
    const id = seg.dataset.exp, v = Number(b.dataset.v);
    if (exp[id] === v) delete exp[id]; else exp[id] = v;
    seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', exp[id] === Number(x.dataset.v)));
  }));
  root.querySelectorAll('#ps-team .check-pill').forEach(pill => pill.addEventListener('click', (ev) => {
    ev.preventDefault();
    const cb = pill.querySelector('input');
    cb.checked = !cb.checked;
    pill.classList.toggle('checked', cb.checked);
  }));
  root.querySelector('#ps-save').onclick = () => {
    p.expectedSkills = exp;
    const n = {};
    root.querySelectorAll('[data-exp-note]').forEach(i => { if (i.value.trim()) n[i.dataset.expNote] = i.value.trim(); });
    p.skillNotes = n;
    p.testerIds = Array.from(root.querySelectorAll('#ps-team input:checked')).map(i => i.value);
    save();
    toast('Profil attendu et équipe enregistrés');
    renderProjectSkills(root);
  };
}

/* ---------- Acteurs et suivi social ---------- */

const daysSince = iso => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 86400000) : null);
function lastInteraction(a) {
  return (a.interactions || []).slice().sort((x, y) => String(y.date).localeCompare(String(x.date)))[0] || null;
}
/* À relancer : action prévue dépassée, ou trop longtemps sans échange (30 jours si influent, 60 sinon). */
function actorFollowUp(a) {
  const last = lastInteraction(a);
  const d = daysSince(last && last.date);
  const limit = Number(a.influence) >= 3 ? 30 : 60;
  if (a.nextActionDate && a.nextActionDate < today()) return { late: true, text: `action prévue le ${wrFmt(a.nextActionDate)} : ${a.nextAction || 'à faire'}` };
  if (d == null) return { late: true, text: 'aucun échange noté' };
  if (d > limit) return { late: true, text: `dernier échange il y a ${d} jours` };
  return { late: false, text: last ? `dernier échange il y a ${d} jour${d > 1 ? 's' : ''}` : '' };
}
const attitudeMeta = id => ACTOR_ATTITUDES.find(x => x.id === id) || ACTOR_ATTITUDES[2];

/* Carte des liens : les personnes reliées, placées en cercle. */
function relationsMapSvg() {
  const refs = [...new Set((state.relations || []).flatMap(r => [r.from, r.to]))].map(personByRef).filter(Boolean);
  if (!refs.length) return '<p style="font-size:12.5px;color:var(--text-muted);margin:0;">Aucun lien pour l’instant : ajoutez-en depuis la fiche d’un testeur ou d’un acteur.</p>';
  const n = refs.length, W = 640, H = Math.max(320, Math.min(560, 160 + n * 18)), cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 70;
  const pos = {};
  refs.forEach((p, i) => { const a = (-90 + i * 360 / n) * Math.PI / 180; pos[p.ref] = { x: cx + R * Math.cos(a), y: cy + R * Math.sin(a), c: Math.cos(a), s: Math.sin(a), p }; });
  const lines = (state.relations || []).filter(r => pos[r.from] && pos[r.to]).map(r => {
    const a = pos[r.from], b = pos[r.to];
    const k = RELATION_KINDS.find(x => x.id === r.kind) || RELATION_KINDS[1];
    const tension = r.kind === 'tension';
    return `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" style="stroke:${tension ? '#b0473a' : r.kind === 'manager' ? 'var(--text-soft)' : 'var(--primary)'};stroke-width:1.6;opacity:0.7;${tension ? 'stroke-dasharray:5 4;' : ''}"><title>${escapeHtml(`${a.p.name} ${k.label} ${b.p.name}`)}</title></line>`;
  }).join('');
  const nodes = Object.values(pos).map(o => {
    const anchor = o.c > 0.3 ? 'start' : o.c < -0.3 ? 'end' : 'middle';
    const tx = o.x + 10 * o.c, ty = o.y + 10 * o.s + (o.s > 0.3 ? 8 : o.s < -0.3 ? -2 : 4);
    const color = o.p.type === 't' ? 'var(--primary)' : '#c0782a';
    return `<g class="ppl-node" data-ppl-open="${o.p.ref}"><circle cx="${o.x.toFixed(1)}" cy="${o.y.toFixed(1)}" r="7" style="fill:${color};stroke:var(--surface);stroke-width:2;"/>
      <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="${anchor}" style="font-size:11.5px;fill:var(--text);">${escapeHtml(o.p.name)}</text></g>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="ppl-map" role="img" aria-label="Carte des liens">${lines}${nodes}</svg>
    ${radarLegendHtml([['var(--primary)', 'Testeur'], ['#c0782a', 'Acteur'], ['#b0473a', 'Relation difficile', true]])}`;
}

function renderActors(root) {
  const actors = (state.actors || []).slice().sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  const canEdit = peopleCanEdit('testers');
  const late = actors.map(a => ({ a, f: actorFollowUp(a) })).filter(x => x.f.late);
  const grid = [3, 2, 1].map(inf => `<tr><th class="ppl-grid-axis">${inf === 3 ? 'Influence forte' : inf === 2 ? 'moyenne' : 'faible'}</th>${[1, 2, 3].map(int => {
    const who = actors.filter(a => Number(a.influence) === inf && Number(a.interest) === int);
    const st = actorStrategy({ influence: inf, interest: int });
    return `<td class="ppl-grid-${st.id}" title="${escapeHtml(st.label + ' : ' + st.desc)}">${who.map(a => `<a href="#" class="badge ${attitudeMeta(a.attitude).badge}" data-ppl-open="a:${a.id}">${escapeHtml(a.name)}</a>`).join(' ')}</td>`;
  }).join('')}</tr>`).join('');

  root.innerHTML = `
    <div class="card" style="margin-bottom:16px;">
      <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center;">
        <div style="font-size:12.5px;color:var(--text-soft);flex:1;min-width:260px;">Les personnes qui comptent pour la qualité sans tester elles-mêmes : direction, chefs de projet, métier, développeurs, exploitation, fournisseurs (check-list AU-04). Pour chacune : son influence, son intérêt, son attitude, ce qu’elle attend, et le suivi des échanges.</div>
        ${canEdit ? `<button class="btn btn-primary" id="act-add">${ICON.plus}<span>Nouvel acteur</span></button>` : ''}
      </div>
    </div>
    ${late.length ? `<div class="card" style="margin-bottom:16px;border-color:var(--warning);">
      <h3 style="font-size:15px;margin:0 0 6px;">À relancer (${late.length})</h3>
      <ul class="ppl-rel-list">${late.map(x => `<li><a href="#" data-ppl-open="a:${x.a.id}">${escapeHtml(x.a.name)}</a> <span style="color:#8a4a1f;">· ${escapeHtml(x.f.text)}</span></li>`).join('')}</ul>
    </div>` : ''}
    <div style="display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start;margin-bottom:16px;">
      <div class="card" style="flex:1;min-width:340px;">
        <h3 style="font-size:15px;margin:0 0 8px;">Influence et intérêt</h3>
        <table class="ppl-grid"><tbody>${grid}</tbody>
          <tfoot><tr><th></th><th>Intérêt faible</th><th>moyen</th><th>fort</th></tr></tfoot></table>
        <div style="font-size:11.5px;color:var(--text-muted);margin-top:6px;">Couleur de fond : ${Object.values(ACTOR_STRATEGIES).map(s => `<span class="ppl-grid-${s.id}" style="padding:0 5px;border-radius:4px;" title="${escapeHtml(s.desc)}">${s.label}</span>`).join(' ')}. Couleur du nom : l’attitude.</div>
      </div>
      <div class="card" style="flex:1.2;min-width:360px;">
        <h3 style="font-size:15px;margin:0 0 8px;">Carte des liens</h3>
        ${relationsMapSvg()}
      </div>
    </div>
    ${actors.length ? `<div class="card" style="overflow-x:auto;">
      <table class="ppl-table">
        <thead><tr><th>Acteur</th><th>Organisation</th><th>Attitude</th><th>Influence · intérêt</th><th>Suivi</th><th>Liens</th></tr></thead>
        <tbody>${actors.map(a => { const f = actorFollowUp(a); const at = attitudeMeta(a.attitude); return `<tr data-ppl-row="a:${a.id}">
          <td><strong>${escapeHtml(a.name)}</strong>${a.role ? `<div style="font-size:11.5px;color:var(--text-muted);">${escapeHtml(a.role)}</div>` : ''}</td>
          <td>${escapeHtml(a.organisation || '')}${a.kind ? ` <span class="badge" style="font-size:10.5px;">${escapeHtml((ACTOR_KINDS.find(k => k.id === a.kind) || {}).label || '')}</span>` : ''}</td>
          <td><span class="badge ${at.badge}">${escapeHtml(at.label)}</span></td>
          <td>${a.influence || '–'} · ${a.interest || '–'} <span style="color:var(--text-muted);font-size:11.5px;">${escapeHtml(actorStrategy(a).label)}</span></td>
          <td style="color:${f.late ? '#8a4a1f' : 'var(--text-soft)'};font-size:12px;">${escapeHtml(f.text)}${a.nextAction && !f.late ? `<div>prochaine action : ${escapeHtml(a.nextAction)}${a.nextActionDate ? ' (' + escapeHtml(wrFmt(a.nextActionDate)) + ')' : ''}</div>` : ''}</td>
          <td>${relationsOf('a:' + a.id).length || ''}</td>
        </tr>`; }).join('')}</tbody>
      </table></div>` : emptyState('Aucun acteur', 'Ajoutez les personnes à suivre : un sponsor, un chef de projet, un responsable métier, un fournisseur…')}`;

  root.querySelectorAll('[data-ppl-open]').forEach(a => a.onclick = (e) => { e.preventDefault(); openPersonSheet(a.dataset.pplOpen); });
  root.querySelectorAll('[data-ppl-row]').forEach(tr => tr.onclick = () => openPersonSheet(tr.dataset.pplRow));
  const add = root.querySelector('#act-add');
  if (add) add.onclick = () => openActorModal();
}

function openActorModal(id) {
  const existing = (state.actors || []).find(a => a.id === id);
  const a = existing ? JSON.parse(JSON.stringify(existing)) : { id: uid(), name: '', role: '', organisation: '', kind: 'internal', influence: 2, interest: 2, attitude: 'neutral', expectations: '', notes: '', nextAction: '', nextActionDate: '', interactions: [], createdAt: new Date().toISOString() };
  const sel = (sid, list, cur, lab) => `<select id="${sid}">${list.map(x => `<option value="${x.id}" ${String(cur) === String(x.id) ? 'selected' : ''}>${escapeHtml(lab(x))}</option>`).join('')}</select>`;
  const scale = [{ id: 1, l: '1 · faible' }, { id: 2, l: '2 · moyenne' }, { id: 3, l: '3 · forte' }];
  openModal(existing ? `Modifier · ${a.name}` : 'Nouvel acteur', `
    <div class="form-row form-row-3">
      <div class="form-group"><label class="field-label">Nom <span class="required">*</span></label><input type="text" id="act-name" value="${escapeHtml(a.name)}"></div>
      <div class="form-group"><label class="field-label">Fonction</label><input type="text" id="act-role" value="${escapeHtml(a.role || '')}" placeholder="Ex. sponsor, chef de projet, responsable métier"></div>
      <div class="form-group"><label class="field-label">Organisation</label><input type="text" id="act-org" value="${escapeHtml(a.organisation || '')}" placeholder="Service ou société"></div>
    </div>
    <div class="form-row form-row-3">
      <div class="form-group"><label class="field-label">Type</label>${sel('act-kind', ACTOR_KINDS, a.kind, x => x.label)}</div>
      <div class="form-group"><label class="field-label">Influence <span class="hint">sur les décisions qualité</span></label>${sel('act-inf', scale, a.influence, x => x.l)}</div>
      <div class="form-group"><label class="field-label">Intérêt <span class="hint">pour la qualité</span></label>${sel('act-int', [{ id: 1, l: '1 · faible' }, { id: 2, l: '2 · moyen' }, { id: 3, l: '3 · fort' }], a.interest, x => x.l)}</div>
    </div>
    <div class="form-group"><label class="field-label">Attitude</label>${sel('act-att', ACTOR_ATTITUDES, a.attitude, x => x.label + ' — ' + x.desc)}</div>
    <div class="form-group"><label class="field-label">Ce qu’il attend de la qualité</label><textarea id="act-exp" rows="2" placeholder="Ex. pas d’incident sur la facturation, un rapport court chaque mois">${escapeHtml(a.expectations || '')}</textarea></div>
    <div class="form-row">
      <div class="form-group"><label class="field-label">Prochaine action</label><input type="text" id="act-next" value="${escapeHtml(a.nextAction || '')}" placeholder="Ex. présenter le bilan du trimestre"></div>
      <div class="form-group"><label class="field-label">pour le</label><input type="date" id="act-next-date" value="${escapeHtml(a.nextActionDate || '')}"></div>
    </div>
    <div class="form-group"><label class="field-label">Notes</label><textarea id="act-notes" rows="2">${escapeHtml(a.notes || '')}</textarea></div>
    <div id="act-strategy" style="font-size:12.5px;color:var(--text-soft);"></div>
  `, `${existing ? '<button class="btn btn-danger" id="act-delete">Supprimer</button>' : ''}<span style="flex:1;"></span><button class="btn" data-close-modal>Annuler</button><button class="btn btn-primary" id="act-save">${existing ? 'Enregistrer' : 'Créer'}</button>`, (body) => {
    const strat = () => { const s = actorStrategy({ influence: +body.querySelector('#act-inf').value, interest: +body.querySelector('#act-int').value }); body.querySelector('#act-strategy').textContent = `Conduite à tenir : ${s.label}. ${s.desc}`; };
    body.querySelector('#act-inf').onchange = strat;
    body.querySelector('#act-int').onchange = strat;
    strat();
    document.getElementById('act-save').onclick = () => {
      a.name = body.querySelector('#act-name').value.trim();
      if (!a.name) { toast('Le nom est requis'); return; }
      a.role = body.querySelector('#act-role').value.trim();
      a.organisation = body.querySelector('#act-org').value.trim();
      a.kind = body.querySelector('#act-kind').value;
      a.influence = +body.querySelector('#act-inf').value;
      a.interest = +body.querySelector('#act-int').value;
      a.attitude = body.querySelector('#act-att').value;
      a.expectations = body.querySelector('#act-exp').value.trim();
      a.nextAction = body.querySelector('#act-next').value.trim();
      a.nextActionDate = body.querySelector('#act-next-date').value;
      a.notes = body.querySelector('#act-notes').value.trim();
      if (!Array.isArray(state.actors)) state.actors = [];
      const i = state.actors.findIndex(x => x.id === a.id);
      if (i >= 0) state.actors[i] = a; else state.actors.push(a);
      save();
      toast(existing ? 'Acteur modifié' : 'Acteur créé');
      switchTab('testers');
      openActorSheet(a.id);
    };
    const del = document.getElementById('act-delete');
    if (del) del.onclick = () => confirmDialog(`Supprimer ${a.name} ? Ses échanges et ses liens seront perdus.`, () => {
      state.actors = (state.actors || []).filter(x => x.id !== a.id);
      peopleCleanup('a:' + a.id);
      save();
      switchTab('testers');
      toast('Acteur supprimé');
    });
  });
}

function openActorSheet(id) {
  const a = (state.actors || []).find(x => x.id === id);
  if (!a) return;
  const canEdit = peopleCanEdit('testers');
  const at = attitudeMeta(a.attitude);
  const st = actorStrategy(a);
  const f = actorFollowUp(a);
  const items = (a.interactions || []).slice().sort((x, y) => String(y.date).localeCompare(String(x.date)));
  const field = (name, html) => (html ? `<div class="tcv-field"><div class="tcv-label">${name}</div><div class="tcv-value">${html}</div></div>` : '');
  const reopen = () => { switchTab('testers'); openActorSheet(id); };
  openModal(a.name, `
    <div class="tcv-badges" style="margin-bottom:12px;">
      <span class="badge ${at.badge}" title="${escapeHtml(at.desc)}">${escapeHtml(at.label)}</span>
      ${a.role ? `<span class="badge">${escapeHtml(a.role)}</span>` : ''}
      ${a.organisation ? `<span class="badge">${escapeHtml(a.organisation)}</span>` : ''}
      <span class="badge badge-primary" title="${escapeHtml(st.desc)}">${escapeHtml(st.label)}</span>
    </div>
    <div class="tcv-grid">
      ${field('Influence · intérêt', `${a.influence} · ${a.interest} — ${escapeHtml(st.desc)}`)}
      ${field('Ce qu’il attend', escapeHtml(a.expectations || ''))}
      ${field('Prochaine action', a.nextAction ? `${escapeHtml(a.nextAction)}${a.nextActionDate ? ' · ' + escapeHtml(wrFmt(a.nextActionDate)) : ''}` : '')}
      ${field('Suivi', `<span style="color:${f.late ? '#8a4a1f' : 'inherit'};">${escapeHtml(f.text)}</span>`)}
      ${field('Notes', escapeHtml(a.notes || ''))}
    </div>
    <div class="tcv-section">Échanges</div>
    ${canEdit ? `<div class="ppl-int-form">
      <input type="date" id="int-date" value="${today()}">
      <select id="int-type">${INTERACTION_TYPES.map(t => `<option value="${t.id}">${escapeHtml(t.label)}</option>`).join('')}</select>
      <select id="int-sent">${INTERACTION_SENTIMENTS.map(s => `<option value="${s.id}" ${s.id === 'neutral' ? 'selected' : ''}>${escapeHtml(s.label)}</option>`).join('')}</select>
      <input type="text" id="int-summary" placeholder="Ce qui s’est dit, ce qui est décidé" style="flex:1;min-width:200px;">
      <button class="btn btn-sm btn-primary" id="int-add">Noter</button>
    </div>` : ''}
    ${items.length ? `<ul class="ppl-timeline">${items.map(x => { const s = INTERACTION_SENTIMENTS.find(y => y.id === x.sentiment) || INTERACTION_SENTIMENTS[1]; return `<li>
      <span class="ppl-dot" style="background:${s.color};" title="${escapeHtml(s.label)}"></span>
      <span style="color:var(--text-muted);white-space:nowrap;">${escapeHtml(wrFmt(x.date))} · ${escapeHtml((INTERACTION_TYPES.find(t => t.id === x.type) || {}).label || '')}</span>
      <span style="flex:1;">${escapeHtml(x.summary || '')}</span>
      ${canEdit ? `<button class="btn-icon btn-ghost" data-int-del="${x.id}" title="Retirer" style="width:22px;height:22px;">${ICON.close}</button>` : ''}
    </li>`; }).join('')}</ul>` : '<p style="font-size:12.5px;color:var(--text-muted);margin:6px 0 0;">Aucun échange noté.</p>'}
    <div class="tcv-section">Liens avec d’autres personnes</div>
    ${relationsListHtml('a:' + a.id, canEdit)}
  `, `<span style="flex:1;"></span><button class="btn" data-close-modal>Fermer</button>${canEdit ? `<button class="btn btn-primary" id="ash-edit">${ICON.edit}<span>Modifier</span></button>` : ''}`, (body) => {
    document.getElementById('modal').classList.add('modal-wide');
    wireRelations(body, reopen);
    const edit = document.getElementById('ash-edit');
    if (edit) edit.onclick = () => openActorModal(a.id);
    const add = body.querySelector('#int-add');
    if (add) add.onclick = () => {
      const summary = body.querySelector('#int-summary').value.trim();
      if (!summary) { toast('Notez ce qui s’est dit'); return; }
      if (!Array.isArray(a.interactions)) a.interactions = [];
      a.interactions.push({ id: uid(), date: body.querySelector('#int-date').value || today(), type: body.querySelector('#int-type').value, sentiment: body.querySelector('#int-sent').value, summary });
      save();
      reopen();
    };
    body.querySelectorAll('[data-int-del]').forEach(b => b.onclick = () => {
      a.interactions = (a.interactions || []).filter(x => x.id !== b.dataset.intDel);
      save();
      reopen();
    });
  });
}
