/* Catalogue de tests — module « renderers.js ».
   Fait partie de l'application principale (index.html). L'ordre de chargement
   des <script> compte : voir index.html. Ne pas ouvrir isolément. */
/* =====================================================================
   DASHBOARD
   ===================================================================== */
function renderDashboard(view) {
  const cases = state.testCases;
  const totalCases = cases.length;
  const readyCases = cases.filter(c => c.ready).length;
  const automatedCases = cases.filter(c => c.automated).length;
  const automatedReady = cases.filter(c => c.ready && c.automated).length;
  const autoBacklog = cases.filter(c => c.toAutomate && !c.automated).length;
  const autoBacklogTime = sumBy(cases.filter(c => c.toAutomate && !c.automated), c => Number(c.estimatedTime) || 0);

  const readyPct = totalCases ? Math.round((readyCases / totalCases) * 100) : 0;
  const automationPct = totalCases ? Math.round((automatedCases / totalCases) * 100) : 0;
  const totalTime = sumBy(cases, c => Number(c.estimatedTime) || 0);
  const readyTime = sumBy(cases.filter(c => c.ready), c => Number(c.estimatedTime) || 0);

  // Anomaly stats
  const anStats = anomalyStats();

  // Project campaigns — sorted by urgency
  const PHASE_ORDER = { upcoming: 0, active: 1, undated: 2, past: 3 };
  const campaigns = (state.projects || []).map(p => ({ p, s: projectStats(p) }));
  campaigns.sort((a, b) => {
    const pa = PHASE_ORDER[a.s.phase], pb = PHASE_ORDER[b.s.phase];
    if (pa !== pb) return pa - pb;
    if (a.s.phase === 'upcoming') return a.s.daysToStart - b.s.daysToStart;
    if (a.s.phase === 'active')   return a.s.remainingDays - b.s.remainingDays;
    if (a.s.phase === 'past')     return a.s.daysToEnd - b.s.daysToEnd;
    return a.p.name.localeCompare(b.p.name);
  });
  // Show only those that are "live" on the dashboard (upcoming + active + recently past <30d)
  const liveCampaigns = campaigns.filter(({ s }) =>
    s.phase === 'upcoming' || s.phase === 'active' ||
    (s.phase === 'past' && -s.daysToEnd <= 30) ||
    s.phase === 'undated'
  );
  const urgentCampaigns = campaigns.filter(({ s }) => s.urgency === 'high');

  // Distribution par dossier
  const folderCounts = {};
  cases.forEach(c => {
    const f = folderOf(c);
    folderCounts[f.name] = (folderCounts[f.name] || 0) + 1;
  });
  const folderEntries = Object.entries(folderCounts).sort((a, b) => b[1] - a[1]);
  const maxFolder = Math.max(1, ...folderEntries.map(e => e[1]));

  // Distribution par type
  const typeCounts = {};
  cases.forEach(c => (c.types || []).forEach(t => { typeCounts[t] = (typeCounts[t] || 0) + 1; }));
  const typeEntries = Object.entries(typeCounts).sort((a, b) => b[1] - a[1]);
  const maxType = Math.max(1, ...typeEntries.map(e => e[1]));

  // Donut readiness
  const donutData = [
    { label: 'Prêts',     value: readyCases,             color: 'var(--success)' },
    { label: 'À préparer', value: totalCases - readyCases, color: 'var(--border-strong)' },
  ];

  view.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Dashboard</h1>
        <div class="subtitle">Suivi du catalogue (${totalCases} cas · ${state.environments.length} env · ${state.testSuites.length} suite${state.testSuites.length !== 1 ? 's' : ''} · ${state.testPlans.length} plan${state.testPlans.length !== 1 ? 's' : ''} · ${(state.projects || []).length} projet${(state.projects || []).length !== 1 ? 's' : ''}) et des campagnes de tests en cours</div>
      </div>
      <div class="actions">
        <button class="btn" id="add-project-from-dash" data-perm="projects:create">${ICON.plus}<span>Nouveau projet</span></button>
      </div>
    </div>

    ${urgentCampaigns.length > 0 ? `
      <div class="alert-banner">
        ${ICON.alert}
        <div class="body">
          <strong>${urgentCampaigns.length} campagne${urgentCampaigns.length > 1 ? 's' : ''} urgente${urgentCampaigns.length > 1 ? 's' : ''}</strong>
          ${urgentCampaigns.map(({ p, s }) => `${escapeHtml(p.name)} — ${escapeHtml(projectStatusLabel(s))}${s.allCases.length > 0 ? ' · ' + s.pct + '% prêt' : ''}`).join(' · ')}
        </div>
        <button data-goto-projects>Voir les projets</button>
      </div>
    ` : ''}

    ${liveCampaigns.length > 0 ? `
      <div style="margin-bottom:24px;">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px;">
          ${ICON.calendar}
          <h2 style="margin:0;font-size:16px;letter-spacing:-0.01em;">Campagnes</h2>
          <span style="font-size:12px;color:var(--text-muted);">${liveCampaigns.length} active${liveCampaigns.length > 1 ? 's' : ''} ou à venir</span>
        </div>
        <div class="campaign-grid">
          ${liveCampaigns.map(({ p, s }) => renderCampaignTile(p, s)).join('')}
        </div>
      </div>
    ` : (state.projects || []).length === 0 ? `
      <div style="padding:24px;text-align:center;background:var(--surface);border:1px dashed var(--border-strong);border-radius:var(--radius);margin-bottom:24px;">
        <div style="font-size:13px;color:var(--text-soft);margin-bottom:10px;">Aucune campagne planifiée. Créez un projet pour activer le suivi temporel.</div>
        <button class="btn btn-primary" data-goto-projects>${ICON.plus}<span>Créer un projet</span></button>
      </div>
    ` : ''}

    ${anStats.criticalOpen > 0 || anStats.orphans > 0 ? `
      <div class="alert-banner ${anStats.criticalOpen > 0 ? '' : 'warn'}">
        ${ICON.alert}
        <div class="body">
          ${anStats.criticalOpen > 0 ? `<strong>${anStats.criticalOpen} Blocker ouvert${anStats.criticalOpen > 1 ? 's' : ''}</strong>` : ''}
          ${anStats.orphans > 0 ? `${anStats.criticalOpen > 0 ? '<br>' : '<strong>'}${anStats.orphans} anomalie${anStats.orphans > 1 ? 's' : ''} sans cas de test lié — la traçabilité doit être complétée${anStats.criticalOpen > 0 ? '' : '</strong>'}` : ''}
        </div>
        <button data-goto-anomalies>Voir l'onglet</button>
      </div>
    ` : ''}

    ${renderMeasureSummary()}

    <div class="dashboard-grid">
      <div class="stat-card">
        <div class="label">Préparation</div>
        <div class="value">${readyPct}<span style="font-size:18px;color:var(--text-soft);">%</span></div>
        <div class="delta">${readyCases} / ${totalCases} cas prêts</div>
        <div class="progress-bar"><div style="width:${readyPct}%"></div></div>
      </div>

      <div class="stat-card">
        <div class="label">Automatisation</div>
        <div class="value">${automationPct}<span style="font-size:18px;color:var(--text-soft);">%</span></div>
        <div class="delta">${automatedCases} cas automatisés (${automatedReady} prêts)${autoBacklog > 0 ? ' · <strong style="color:#8a4a1f;">' + autoBacklog + ' en backlog auto</strong>' + (autoBacklogTime ? ' (' + formatMin(autoBacklogTime) + ')' : '') : ''}</div>
        <div class="progress-bar accent"><div style="width:${automationPct}%; background:var(--accent);"></div></div>
      </div>

      <div class="stat-card">
        <div class="label">Effort total</div>
        <div class="value">${formatMin(totalTime)}</div>
        <div class="delta">Prêt: ${formatMin(readyTime)}</div>
      </div>

      <div class="stat-card" data-anomaly-card style="cursor:pointer;">
        <div class="label">Anomalies ouvertes</div>
        <div class="value" style="color:${anStats.open > 0 ? 'var(--accent)' : 'var(--text)'};">${anStats.open}<span style="font-size:14px;color:var(--text-muted);"> / ${anStats.total}</span></div>
        <div class="delta" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          ${anStats.criticalOpen > 0 ? `<span class="badge badge-danger" style="font-size:10.5px;padding:1px 6px;">${anStats.criticalOpen} Blocker</span>` : ''}
          ${anStats.orphans > 0 ? `<span class="badge badge-accent" style="font-size:10.5px;padding:1px 6px;">${anStats.orphans} sans cas lié</span>` : ''}
          ${anStats.criticalOpen === 0 && anStats.orphans === 0 ? `<span style="color:var(--success);">${anStats.total === 0 ? 'aucune anomalie' : 'tout est tracé'}</span>` : ''}
        </div>
      </div>

      <div class="stat-card col-6">
        <h3>Préparation des cas</h3>
        <div class="donut">
          ${donutSvg(donutData)}
          <div class="donut-legend">
            ${donutData.map(d => `
              <div class="legend-item">
                <span class="legend-swatch" style="background:${d.color}"></span>
                <span class="legend-label">${d.label}</span>
                <span class="legend-value">${d.value}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <div class="stat-card col-6">
        <h3>Répartition par dossier</h3>
        ${folderEntries.length === 0 ? '<p style="color:var(--text-muted);font-size:13px;">Aucun cas pour l\'instant.</p>' : `
          <div class="bar-chart">
            ${folderEntries.map(([name, count]) => `
              <div class="bar-row">
                <div class="label" title="${escapeHtml(name)}">${escapeHtml(name)}</div>
                <div class="bar"><div style="width:${(count / maxFolder) * 100}%"></div></div>
                <div class="value">${count}</div>
              </div>
            `).join('')}
          </div>
        `}
      </div>

      <div class="stat-card col-12">
        <h3>Répartition par type de test</h3>
        ${typeEntries.length === 0 ? '<p style="color:var(--text-muted);font-size:13px;">Aucun type assigné pour l\'instant.</p>' : `
          <div class="bar-chart">
            ${typeEntries.map(([id, count]) => {
              const lbl = (TEST_TYPES.find(t => t.id === id) || { label: id }).label;
              return `
                <div class="bar-row">
                  <div class="label">${escapeHtml(lbl)}</div>
                  <div class="bar"><div style="width:${(count / maxType) * 100}%; background:var(--accent);"></div></div>
                  <div class="value">${count}</div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      </div>
    </div>
  `;

  document.getElementById('add-project-from-dash').onclick = () => openProjectModal();
  view.querySelectorAll('[data-goto-measure]').forEach(b => { b.onclick = () => switchTab('measure'); });
  view.querySelectorAll('[data-goto-anomalies], [data-anomaly-card]').forEach(b => {
    b.onclick = () => switchTab('anomalies');
  });
  view.querySelectorAll('[data-goto-projects]').forEach(b => {
    b.onclick = () => switchTab('projects');
  });
  view.querySelectorAll('[data-edit-project]').forEach(b => {
    b.onclick = (e) => { e.stopPropagation(); openProjectModal(b.dataset.editProject); };
  });
  view.querySelectorAll('[data-campaign-tile]').forEach(b => {
    b.onclick = () => switchTab('projects');
  });
}

/* Compact campaign tile for the dashboard */
function renderCampaignTile(p, s) {
  const status = projectStatusLabel(s);
  const badgeClass = projectStatusBadgeClass(s);
  return `
    <div class="card" data-campaign-tile style="cursor:pointer;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
        <div style="flex:1;min-width:0;">
          <h3 style="font-size:14.5px;line-height:1.35;margin:0;">${escapeHtml(p.name)}</h3>
          ${p.startDate || p.endDate ? `<div style="font-size:11.5px;color:var(--text-muted);margin-top:3px;">${escapeHtml(p.startDate || '?')} → ${escapeHtml(p.endDate || '?')}</div>` : ''}
        </div>
        <button class="btn-icon btn-ghost" data-edit-project="${p.id}" title="Modifier">${ICON.edit}</button>
      </div>
      <div style="margin:10px 0 8px;">
        <span class="badge ${badgeClass}">${escapeHtml(status)}</span>
        ${s.criticalOpenAnomalies && s.criticalOpenAnomalies.length > 0 ? `<span class="badge badge-danger" style="margin-left:4px;">${s.criticalOpenAnomalies.length} Blocker</span>` : ''}
      </div>
      ${s.allCases.length > 0 ? `
        <div style="font-size:12px;color:var(--text-soft);margin-bottom:4px;display:flex;justify-content:space-between;">
          <span>Préparation</span>
          <span><strong style="color:var(--text);">${s.pct}%</strong></span>
        </div>
        <div class="progress-bar" style="height:5px;"><div style="width:${s.pct}%;background:${s.pct >= 80 ? 'var(--success)' : s.pct >= 50 ? 'var(--accent)' : 'var(--danger)'};"></div></div>
      ` : `
        <div style="font-size:12px;color:var(--text-muted);font-style:italic;">Aucun plan lié.</div>
      `}
      <div style="display:flex;gap:8px;font-size:11.5px;color:var(--text-muted);margin-top:10px;padding-top:8px;border-top:1px solid var(--border);">
        <span>${s.linkedPlans.length} plan${s.linkedPlans.length !== 1 ? 's' : ''}</span>
        <span>${s.allCases.length} cas</span>
        ${s.openAnomalies && s.openAnomalies.length > 0 ? `<span style="margin-left:auto;color:var(--accent);">${s.openAnomalies.length} anomalie${s.openAnomalies.length > 1 ? 's' : ''}</span>` : ''}
      </div>
    </div>
  `;
}

function donutSvg(data) {
  const total = data.reduce((a, x) => a + x.value, 0) || 1;
  const r = 50, cx = 70, cy = 70, stroke = 18;
  const C = 2 * Math.PI * r;
  let offset = 0;
  let segments = '';
  data.forEach(d => {
    const len = (d.value / total) * C;
    if (len === 0) return;
    segments += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${d.color}" stroke-width="${stroke}" stroke-dasharray="${len} ${C}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${cx} ${cy})" />`;
    offset += len;
  });
  const pct = data[0] ? Math.round((data[0].value / total) * 100) : 0;
  return `
    <svg class="donut-svg" viewBox="0 0 140 140">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--border)" stroke-width="${stroke}"/>
      ${segments}
      <text x="${cx}" y="${cy + 2}" text-anchor="middle" dominant-baseline="middle" font-size="22" font-weight="600" fill="var(--text)">${pct}%</text>
      <text x="${cx}" y="${cy + 22}" text-anchor="middle" font-size="10" fill="var(--text-soft)">prêts</text>
    </svg>
  `;
}

/* =====================================================================
   ENVIRONNEMENTS
   ===================================================================== */
function renderEnvironments(view) {
  const envs = state.environments;
  const counts = {};
  state.testCases.forEach(c => c.environmentIds.forEach(id => { counts[id] = (counts[id] || 0) + 1; }));

  view.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Environnements</h1>
        <div class="subtitle">Définissez où vos cas de tests s'exécutent. Chaque environnement forme un dossier.</div>
      </div>
      <div class="actions">
        <button class="btn btn-primary" id="add-env" data-perm="environments:create">${ICON.plus}<span>Nouvel environnement</span></button>
      </div>
    </div>

    <div style="background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:14px 16px;margin-bottom:18px;">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
        <span style="color:#1F4173;">${ICON.link}</span>
        <span style="font-weight:500;font-size:13.5px;">Outils reliés</span>
      </div>
      <div style="font-size:12px;color:var(--text-muted);margin-bottom:10px;">Les outils de votre entreprise, quels qu'ils soient. Le nom s'affiche dans les écrans et les rapports ; dans le modèle de lien, <code style="font-family:var(--font-mono);font-size:11.5px;background:var(--surface-soft);padding:1px 4px;border-radius:3px;">{ref}</code> est remplacé par la référence. Laissez vide ce que vous n'utilisez pas : les références restent alors du texte.</div>
      <div style="display:grid;grid-template-columns:minmax(150px,200px) minmax(120px,180px) 1fr;gap:6px 8px;align-items:center;">
        ${TOOL_KINDS.map(t => `
          <div style="font-size:12.5px;" title="${escapeHtml(t.examples)}">${escapeHtml(t.label)}</div>
          <input type="text" data-tool-name="${t.id}" value="${escapeHtml(toolSettings(t.id).name || '')}" placeholder="${escapeHtml(t.examples.split(',')[0])}" style="font-size:12.5px;">
          <input type="text" data-tool-url="${t.id}" value="${escapeHtml(toolSettings(t.id).urlTemplate || '')}" placeholder="${escapeHtml(t.placeholder)}" style="font-family:var(--font-mono);font-size:12px;">`).join('')}
      </div>
      <div style="margin-top:8px;"><button class="btn btn-sm" id="tools-save" data-perm="environments:update">Enregistrer</button></div>
    </div>

    ${envs.length === 0 ? emptyState('Aucun environnement', 'Commencez par déclarer vos environnements: Recette, Production, Mobile…') : `
      <div class="card-grid">
        ${envs.map(e => `
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
              <div style="flex:1;min-width:0;">
                <h3 style="font-size:15px;margin-bottom:4px;">${escapeHtml(e.title)}</h3>
                ${e.address ? `<div style="font-size:12.5px;color:var(--text-soft);font-family:var(--font-mono);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(e.address)}</div>` : ''}
              </div>
              <div style="display:flex;gap:2px;flex-shrink:0;">
                <button class="btn-icon btn-ghost" data-env-outages="${e.id}" title="Journal d’indisponibilité">${ICON.alert}</button>
                <button class="btn-icon btn-ghost" data-env-copy="${e.id}" title="Copier la fiche (wiki, e-mail)">${ICON.export}</button>
                <button class="btn-icon btn-ghost" data-edit-env="${e.id}" title="Modifier">${ICON.edit}</button>
                <button class="btn-icon btn-ghost" data-delete-env="${e.id}" title="Supprimer">${ICON.trash}</button>
              </div>
            </div>
            <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border);font-size:12px;color:var(--text-soft);">
              <span class="badge">${counts[e.id] || 0} cas associés</span>
              ${e.owner ? `<span class="badge" title="Responsable">${escapeHtml(e.owner)}</span>` : ''}
              ${e.lastRefresh ? `<span class="badge" title="Dernier refresh">refresh ${escapeHtml(wrFmt(e.lastRefresh))}</span>` : ''}
              ${(() => { const m = envOutagesIn(e, wrIso(new Date()).slice(0, 7) + '-01', wrIso(new Date()).slice(0, 7) + '-31'); return m.length ? `<span class="badge badge-warning" title="Indisponibilités ce mois">${m.length} indispo. ce mois</span>` : ''; })()}
              ${!e.role && !e.owner ? '<span class="badge badge-muted" title="Rôle et responsable à renseigner (Modifier)">Fiche à compléter</span>' : ''}
            </div>
          </div>
        `).join('')}
      </div>
    `}
  `;

  document.getElementById('add-env').onclick = () => openEnvironmentModal();
  document.getElementById('tools-save').onclick = () => {
    if (!state.settings) state.settings = {};
    const tools = {};
    TOOL_KINDS.forEach(t => {
      const name = view.querySelector(`[data-tool-name="${t.id}"]`).value.trim();
      const urlTemplate = view.querySelector(`[data-tool-url="${t.id}"]`).value.trim();
      if (name || urlTemplate) tools[t.id] = { name, urlTemplate };
    });
    state.settings.tools = tools;
    state.settings.jiraBaseUrl = '';   // remplacé par l'outil des exigences
    save();
    toast('Outils reliés enregistrés');
  };
  view.querySelectorAll('[data-edit-env]').forEach(b => b.onclick = () => openEnvironmentModal(b.dataset.editEnv));
  view.querySelectorAll('[data-env-outages]').forEach(b => b.onclick = () => openEnvOutagesModal(b.dataset.envOutages));
  view.querySelectorAll('[data-env-copy]').forEach(b => b.onclick = async () => {
    const env = state.environments.find(x => x.id === b.dataset.envCopy);
    const ok = await copyRichText(envFicheHtml(env), envFicheMarkdown(env));
    toast(ok ? 'Fiche copiée' : 'Copie impossible');
  });
  view.querySelectorAll('[data-delete-env]').forEach(b => b.onclick = () => {
    const id = b.dataset.deleteEnv;
    const used = state.testCases.some(c => c.environmentIds.includes(id));
    confirmDialog(used ? 'Cet environnement est utilisé par certains cas. Le supprimer le retirera de ces cas. Continuer ?' : 'Supprimer cet environnement ?', () => {
      state.environments = state.environments.filter(e => e.id !== id);
      state.testCases.forEach(c => { c.environmentIds = c.environmentIds.filter(x => x !== id); });
      save();
      switchTab('environments');
      toast('Environnement supprimé');
    });
  });
}

function openEnvironmentModal(id) {
  const env = id ? state.environments.find(e => e.id === id) : { id: uid(), title: '', address: '' };
  openModal(id ? 'Modifier l\'environnement' : 'Nouvel environnement', `
    <div class="form-group">
      <label class="field-label">Titre <span class="required">*</span></label>
      <input type="text" id="env-title" value="${escapeHtml(env.title)}" placeholder="Ex. Recette T1, Production, Mobile iOS">
    </div>
    <div class="form-group">
      <label class="field-label">Adresse <span class="hint">optionnelle</span></label>
      <input type="text" id="env-address" value="${escapeHtml(env.address || '')}" placeholder="https://recette.example.ch ou serveur:port">
    </div>
    <div class="form-group" style="margin-bottom:6px;">
      <label class="field-label">Fiche du test environment <span class="hint">modèle « Test environment : fiche »</span></label>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="field-label">Rôle <span class="hint">test levels qui s’y déroulent</span></label><input type="text" id="env-role" value="${escapeHtml(env.role || '')}" placeholder="System testing, UAT…"></div>
      <div class="form-group"><label class="field-label">Responsable</label><input type="text" id="env-owner" value="${escapeHtml(env.owner || '')}"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="field-label">Systèmes et versions</label><input type="text" id="env-systems" value="${escapeHtml(env.systems || '')}"></div>
      <div class="form-group"><label class="field-label">Interfaces <span class="hint">branchées, simulées ou absentes</span></label><input type="text" id="env-interfaces" value="${escapeHtml(env.interfaces || '')}"></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label class="field-label">Dernier refresh</label><input type="date" id="env-refresh" value="${escapeHtml(env.lastRefresh || '')}"></div>
      <div class="form-group"><label class="field-label">Fréquence du refresh</label><input type="text" id="env-refresh-freq" value="${escapeHtml(env.refreshFrequency || '')}" placeholder="Ex. chaque trimestre"></div>
    </div>
    <div class="form-group"><label class="field-label">Écarts connus avec la production</label><textarea id="env-gaps" rows="2">${escapeHtml(env.prodGaps || '')}</textarea></div>
    <div class="form-group"><label class="field-label">Règles d’utilisation <span class="hint">réservation, fenêtres de déploiement</span></label><textarea id="env-rules" rows="2">${escapeHtml(env.usageRules || '')}</textarea></div>
  `, `
    <button class="btn" data-close-modal>Annuler</button>
    <button class="btn btn-primary" id="env-save">Enregistrer</button>
  `, () => {
    document.getElementById('env-save').onclick = () => {
      const title = document.getElementById('env-title').value.trim();
      if (!title) { toast('Le titre est requis'); return; }
      env.title = title;
      env.address = document.getElementById('env-address').value.trim();
      env.role = document.getElementById('env-role').value.trim();
      env.owner = document.getElementById('env-owner').value.trim();
      env.systems = document.getElementById('env-systems').value.trim();
      env.interfaces = document.getElementById('env-interfaces').value.trim();
      env.lastRefresh = document.getElementById('env-refresh').value;
      env.refreshFrequency = document.getElementById('env-refresh-freq').value.trim();
      env.prodGaps = document.getElementById('env-gaps').value.trim();
      env.usageRules = document.getElementById('env-rules').value.trim();
      if (id) {
        const idx = state.environments.findIndex(e => e.id === id);
        state.environments[idx] = env;
      } else {
        state.environments.push(env);
      }
      save();
      closeModal();
      switchTab('environments');
      toast(id ? 'Environnement modifié' : 'Environnement créé');
    };
  });
}

/* =====================================================================
   CAS DE TESTS
   ===================================================================== */
let tcFilters = { search: '', envId: '', type: '', ready: '', automated: '', crud: '', minLevel: '', division: '', steps: '', risk: '' };
let tcSelection = new Set(); // ids of selected cases for bulk edit
/* Affichage de la liste, propre à chaque navigateur : dossiers et familles dépliés, densité. */
const TC_VIEW_KEY = 'qa-tc-view';
function tcView() {
  let v = {};
  try { v = JSON.parse(localStorage.getItem(TC_VIEW_KEY)) || {}; } catch (e) { v = {}; }
  if (!v.open || typeof v.open !== 'object') v.open = {};
  return v;
}
function saveTcView(v) {
  try { localStorage.setItem(TC_VIEW_KEY, JSON.stringify(v)); } catch (e) { /* navigation privée */ }
}
const tcFilterOpen = { sig: '', open: {} }; // replis pendant une recherche (non mémorisés)

function renderTestCases(view) {
  // Always work with cases sorted by sortOrder (manual ordering)
  const cases = [...state.testCases].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  const filtered = cases.filter(c => {
    if (tcFilters.search && !(c.title || '').toLowerCase().includes(tcFilters.search.toLowerCase())) return false;
    if (tcFilters.envId === '__transverse' && !(c.environmentIds.length >= 2 && !c.isInterface)) return false;
    if (tcFilters.envId === '__interfaces' && !c.isInterface) return false;
    if (tcFilters.envId && tcFilters.envId !== '__transverse' && tcFilters.envId !== '__interfaces' && !c.environmentIds.includes(tcFilters.envId)) return false;
    if (tcFilters.type && !(c.types || []).includes(tcFilters.type)) return false;
    if (tcFilters.ready === 'yes' && !c.ready) return false;
    if (tcFilters.ready === 'no' && c.ready) return false;
    if (tcFilters.automated && (c.automationStatus || 'manual') !== tcFilters.automated) return false;
    if (tcFilters.crud === '__none' && c.crud) return false;
    // Priorité dérivée du risque (S5)
    if (tcFilters.risk === '__none' && caseRiskClass(c.id)) return false;
    if (tcFilters.risk && tcFilters.risk !== '__none' && caseRiskClass(c.id) !== tcFilters.risk) return false;
    if (tcFilters.crud && tcFilters.crud !== '__none' && c.crud !== tcFilters.crud) return false;
    if (tcFilters.minLevel === '__none' && c.minLevelId) return false;
    if (tcFilters.minLevel && tcFilters.minLevel !== '__none' && c.minLevelId !== tcFilters.minLevel) return false;
    if (tcFilters.division === '__none' && (c.divisionIds || []).length > 0) return false;
    if (tcFilters.division && tcFilters.division !== '__none' && !(c.divisionIds || []).includes(tcFilters.division)) return false;
    if (tcFilters.steps) {
      const expandedCount = expandSteps(c.steps).filter(s => (s.action || '').trim() || (s.expected || '').trim()).length;
      if (tcFilters.steps === 'empty' && expandedCount !== 0) return false;
      if (tcFilters.steps === 'thin' && expandedCount >= 3) return false;
      if (tcFilters.steps === 'ok' && expandedCount < 3) return false;
    }
    return true;
  });

  // Group by folder
  const groups = {};
  filtered.forEach(c => {
    const f = folderOf(c);
    if (!groups[f.id]) groups[f.id] = { folder: f, items: [] };
    groups[f.id].items.push(c);
  });
  // Sort: interfaces first, then transverse, then envs alpha
  const sortedGroups = Object.values(groups).sort((a, b) => {
    if (a.folder.kind === 'interfaces' && b.folder.kind !== 'interfaces') return -1;
    if (b.folder.kind === 'interfaces' && a.folder.kind !== 'interfaces') return 1;
    if (a.folder.kind === 'transverse' && b.folder.kind === 'env') return -1;
    if (b.folder.kind === 'transverse' && a.folder.kind === 'env') return 1;
    return a.folder.name.localeCompare(b.folder.name);
  });

  // Lisibilité d'un gros catalogue : dossiers et familles repliables (familles = titres au même
  // préfixe avant « _ », par exemple les variantes d'un call flow), badges communs à tout un
  // groupe affichés une seule fois dans son en-tête, affichage compact.
  const tv = tcView();
  const compact = tv.compact !== false;
  const filtering = Object.values(tcFilters).some(Boolean);
  const filterSig = JSON.stringify(tcFilters);
  if (tcFilterOpen.sig !== filterSig) { tcFilterOpen.sig = filterSig; tcFilterOpen.open = {}; }
  // Pendant une recherche, tout est déplié (on veut voir les résultats) ; les replis restent pour la recherche en cours
  const openMap = filtering ? tcFilterOpen.open : tv.open;
  const folderDefault = cases.length <= 60;
  const isOpen = (key, def) => (key in openMap ? openMap[key] : (filtering ? true : def));
  const groupMembers = {};
  const allKeys = [];
  const displayOrder = []; // ordre des cas à l'écran (dossiers, familles), pour la vue en lecture
  const commonOf = (items, field) => (items.length < 2 ? [] : (items[0][field] || []).filter(id => items.every(c => (c[field] || []).includes(id))));
  const badgesOf = (divIds, typeIds) =>
    divIds.map(id => (state.businessDivisions || []).find(d => d.id === id)).filter(Boolean).map(d => `<span class="badge badge-accent">${escapeHtml(d.name)}</span>`).join('') +
    typeIds.map(id => TEST_TYPES.find(t => t.id === id)).filter(Boolean).map(t => `<span class="badge">${escapeHtml(t.label)}</span>`).join('');
  const statsOf = items => {
    const ready = items.filter(c => c.ready).length;
    const empty = items.filter(c => !expandSteps(c.steps).some(s => (s.action || '').trim() || (s.expected || '').trim())).length;
    return `${ready} prêt${ready > 1 ? 's' : ''}${empty ? ` · <span style="color:#8a3a2c;">${empty} sans étape</span>` : ''}`;
  };
  const groupCheck = (key, items) => {
    groupMembers[key] = items.map(c => c.id);
    const n = items.filter(c => tcSelection.has(c.id)).length;
    return `<input type="checkbox" class="testcase-select" data-tc-group-select="${escapeHtml(key)}" ${n === items.length ? 'checked' : ''} ${n > 0 && n < items.length ? 'data-partial="1"' : ''} title="Sélectionner ces ${items.length} cas">`;
  };
  const familyOf = t => { const i = String(t || '').indexOf('_'); return i >= 3 ? t.slice(0, i).trim() : ''; };
  const rowsHtml = (items, hideDivs, hideTypes, family) => items.map((tc, i) => testCaseRow(tc, {
    prevId: i > 0 ? items[i - 1].id : '', nextId: i < items.length - 1 ? items[i + 1].id : '',
    hideDivs, hideTypes,
    titleText: family ? (tc.title.slice(family.length).replace(/^\s*_\s*/, '') || tc.title) : '',
  })).join('');
  function tcFolderHtml(g) {
    const key = 'f:' + g.folder.id;
    allKeys.push(key);
    const open = isOpen(key, folderDefault);
    const fDivs = commonOf(g.items, 'divisionIds'), fTypes = commonOf(g.items, 'types');
    // Familles : au moins 3 cas au même préfixe, placées à la position de leur premier cas
    const byFam = {};
    g.items.forEach(c => { const k = familyOf(c.title); if (k) (byFam[k] = byFam[k] || []).push(c); });
    const blocks = [], seen = new Set();
    g.items.forEach(c => {
      const k = familyOf(c.title);
      if (k && byFam[k].length >= 3) { if (!seen.has(k)) { seen.add(k); blocks.push({ family: k, items: byFam[k] }); } }
      else blocks.push({ item: c });
    });
    blocks.forEach(b => displayOrder.push(...(b.item ? [b.item.id] : b.items.map(c => c.id))));
    const singles = blocks.filter(b => b.item).map(b => b.item);
    const famKeys = blocks.filter(b => b.family).map(b => key + '|' + b.family);
    allKeys.push(...famKeys);
    let body = '';
    if (open) {
      let s = 0;
      body = blocks.map(b => {
        if (b.item) {
          const i = s++;
          return testCaseRow(b.item, { prevId: i > 0 ? singles[i - 1].id : '', nextId: i < singles.length - 1 ? singles[i + 1].id : '', hideDivs: fDivs, hideTypes: fTypes });
        }
        const fk = key + '|' + b.family;
        const fOpen = isOpen(fk, false);
        const hDivs = [...new Set([...fDivs, ...commonOf(b.items, 'divisionIds')])];
        const hTypes = [...new Set([...fTypes, ...commonOf(b.items, 'types')])];
        return `<div class="tc-family">
          <div class="tc-family-header" data-tc-toggle="${escapeHtml(fk)}" data-default="0" title="${fOpen ? 'Replier' : 'Déplier'} les variantes">
            <span class="tc-chevron">${fOpen ? '▾' : '▸'}</span>${groupCheck(fk, b.items)}
            <span class="tc-family-name">${escapeHtml(b.family)}</span>
            <span class="tc-family-count">${b.items.length} variantes</span>
            <span class="testcase-meta">${badgesOf(hDivs.filter(x => !fDivs.includes(x)), hTypes.filter(x => !fTypes.includes(x)))}</span>
            <span class="count">${statsOf(b.items)}</span>
          </div>
          ${fOpen ? `<div class="tc-family-body">${rowsHtml(b.items, hDivs, hTypes, b.family)}</div>` : ''}
        </div>`;
      }).join('');
    }
    return `
      <div class="folder-section">
        <div class="folder-header ${g.folder.kind} tc-toggle" data-tc-toggle="${escapeHtml(key)}" data-default="${folderDefault ? 1 : 0}" title="${open ? 'Replier' : 'Déplier'} le dossier">
          <span class="tc-chevron">${open ? '▾' : '▸'}</span>${groupCheck(key, g.items)}
          ${ICON.folder}
          <span>${escapeHtml(g.folder.name)}</span>
          <span class="testcase-meta" style="font-weight:400;">${badgesOf(fDivs, fTypes)}</span>
          <span class="count">${g.items.length} cas · ${statsOf(g.items)}${famKeys.length ? ` · ${famKeys.length} famille${famKeys.length > 1 ? 's' : ''}` : ''}</span>
        </div>
        ${body}
      </div>`;
  }

  view.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Cas de tests</h1>
        <div class="subtitle">${cases.length} au total · ${cases.filter(c => c.ready).length} prêts · ${cases.filter(c => c.automated).length} automatisés · ${cases.filter(c => c.toAutomate && !c.automated).length} en backlog auto</div>
      </div>
      <div class="actions">
        <button class="btn" id="import-tc" title="Un CSV, ou un JSON : export du catalogue ou réponse d’une IA">${ICON.upload}<span>Importer</span></button>
        <button class="btn" id="export-tc" title="Exporter des cas en JSON, ou préparer une demande pour une IA">${ICON.download}<span>Exporter</span></button>
        <button class="btn btn-primary" id="add-tc" data-perm="testcases:create">${ICON.plus}<span>Nouveau cas</span></button>
      </div>
    </div>

    <div class="filter-bar">
      <input type="text" id="f-search" placeholder="Rechercher par titre…" value="${escapeHtml(tcFilters.search)}">
      <select id="f-env">
        <option value="">Tous les dossiers</option>
        <option value="__transverse" ${tcFilters.envId === '__transverse' ? 'selected' : ''}>Transverse</option>
        <option value="__interfaces" ${tcFilters.envId === '__interfaces' ? 'selected' : ''}>Interfaces</option>
        ${state.environments.map(e => `<option value="${e.id}" ${tcFilters.envId === e.id ? 'selected' : ''}>${escapeHtml(e.title)}</option>`).join('')}
      </select>
      <select id="f-type">
        <option value="">Tous les types</option>
        ${TEST_TYPES.map(t => `<option value="${t.id}" ${tcFilters.type === t.id ? 'selected' : ''}>${t.label}</option>`).join('')}
      </select>
      <select id="f-ready">
        <option value="">État (tous)</option>
        <option value="yes" ${tcFilters.ready === 'yes' ? 'selected' : ''}>Prêts</option>
        <option value="no" ${tcFilters.ready === 'no' ? 'selected' : ''}>À préparer</option>
      </select>
      <select id="f-auto">
        <option value="">Automatisation (tous)</option>
        ${AUTOMATION_STATUSES.map(st => `<option value="${st.id}" ${tcFilters.automated === st.id ? 'selected' : ''}>${escapeHtml(st.label)}</option>`).join('')}
      </select>
      <select id="f-steps">
        <option value="">Étapes (toutes)</option>
        <option value="empty" ${tcFilters.steps === 'empty' ? 'selected' : ''}>Sans étape</option>
        <option value="thin" ${tcFilters.steps === 'thin' ? 'selected' : ''}>Moins de 3 étapes</option>
        <option value="ok" ${tcFilters.steps === 'ok' ? 'selected' : ''}>3 étapes ou plus</option>
      </select>
      ${(state.productRisks || []).length > 0 ? `
        <select id="f-risk">
          <option value="">Priorité (toutes)</option>
          ${RISK_CLASSES.map(rc => `<option value="${rc.id}" ${tcFilters.risk === rc.id ? 'selected' : ''}>${rc.priority} — risque ${rc.label.toLowerCase()}</option>`).join('')}
          <option value="__none" ${tcFilters.risk === '__none' ? 'selected' : ''}>Sans risque lié</option>
        </select>
      ` : ''}
      <select id="f-crud">
        <option value="">CRUD (tous)</option>
        ${CRUD_OPS.map(op => `<option value="${op.id}" ${tcFilters.crud === op.id ? 'selected' : ''}>${op.short} — ${escapeHtml(op.label)}</option>`).join('')}
        <option value="__none" ${tcFilters.crud === '__none' ? 'selected' : ''}>Sans CRUD</option>
      </select>
      ${(state.testerLevels || []).length > 0 ? `
        <select id="f-level">
          <option value="">Niveau requis (tous)</option>
          ${sortedLevels().map(l => `<option value="${l.id}" ${tcFilters.minLevel === l.id ? 'selected' : ''}>${escapeHtml(l.name)}</option>`).join('')}
          <option value="__none" ${tcFilters.minLevel === '__none' ? 'selected' : ''}>Sans niveau requis</option>
        </select>
      ` : ''}
      ${(state.businessDivisions || []).length > 0 ? `
        <select id="f-division">
          <option value="">Division métier (toutes)</option>
          ${(state.businessDivisions || []).map(d => `<option value="${d.id}" ${tcFilters.division === d.id ? 'selected' : ''}>${escapeHtml(d.name)}</option>`).join('')}
          <option value="__none" ${tcFilters.division === '__none' ? 'selected' : ''}>Sans division</option>
        </select>
      ` : ''}
    </div>

    <div id="tc-bulk-bar" class="bulk-bar" style="display:${tcSelection.size > 0 ? 'flex' : 'none'};">
      <div class="bulk-info">
        <strong id="tc-bulk-count">${tcSelection.size}</strong> cas sélectionné${tcSelection.size > 1 ? 's' : ''}
      </div>
      <div class="bulk-actions">
        <button class="btn btn-sm" id="tc-select-filtered">Sélectionner tous les cas filtrés</button>
        <button class="btn btn-sm" id="tc-select-clear">Tout désélectionner</button>
        <button class="btn btn-sm btn-primary" id="tc-bulk-edit">${ICON.edit}<span>Modifier en masse…</span></button>
        <button class="btn btn-sm" id="tc-bulk-export">${ICON.download}<span>Exporter la sélection</span></button>
        ${(window.QAPerm && QAPerm.canManageUsers()) ? `<button class="btn btn-sm btn-danger" id="tc-bulk-delete">${ICON.trash}<span>Supprimer la sélection</span></button>` : ''}
      </div>
    </div>

    ${cases.length === 0 ? emptyState('Aucun cas de test', 'Créez votre premier cas. Il sera classé automatiquement selon son ou ses environnements.') :
      filtered.length === 0 ? emptyState('Aucun résultat', 'Ajustez les filtres pour voir des cas.') : `
      <div class="tc-listbar">
        <span>${filtered.length} cas${filtering ? ' trouvés' : ''} · ${sortedGroups.length} dossier${sortedGroups.length > 1 ? 's' : ''}</span>
        <button class="btn btn-sm" id="tc-open-all">Tout déplier</button>
        <button class="btn btn-sm" id="tc-close-all">Tout replier</button>
        <label class="tc-compact-toggle"><input type="checkbox" id="tc-compact" ${compact ? 'checked' : ''}> Affichage compact</label>
      </div>
      <div class="tc-list${compact ? ' tc-compact' : ''}">${sortedGroups.map(tcFolderHtml).join('')}</div>`
    }
  `;

  document.getElementById('add-tc').onclick = () => openTestCaseModal();
  document.getElementById('import-tc').onclick = () => openCsvImportModal(view);
  document.getElementById('export-tc').onclick = () => openTestCaseExportModal(filtered.map(c => c.id));
  const bulkExportBtn = document.getElementById('tc-bulk-export');
  if (bulkExportBtn) bulkExportBtn.onclick = () => openTestCaseExportModal(filtered.map(c => c.id));
  document.getElementById('f-search').oninput = (e) => { tcFilters.search = e.target.value; renderTestCases(view); };
  document.getElementById('f-env').onchange = (e) => { tcFilters.envId = e.target.value; renderTestCases(view); };
  document.getElementById('f-type').onchange = (e) => { tcFilters.type = e.target.value; renderTestCases(view); };
  document.getElementById('f-ready').onchange = (e) => { tcFilters.ready = e.target.value; renderTestCases(view); };
  document.getElementById('f-auto').onchange = (e) => { tcFilters.automated = e.target.value; renderTestCases(view); };
  if (document.getElementById('f-steps')) {
    document.getElementById('f-steps').onchange = (e) => { tcFilters.steps = e.target.value; renderTestCases(view); };
  }
  document.getElementById('f-crud').onchange = (e) => { tcFilters.crud = e.target.value; renderTestCases(view); };
  if (document.getElementById('f-risk')) {
    document.getElementById('f-risk').onchange = (e) => { tcFilters.risk = e.target.value; renderTestCases(view); };
  }
  if (document.getElementById('f-level')) {
    document.getElementById('f-level').onchange = (e) => { tcFilters.minLevel = e.target.value; renderTestCases(view); };
  }
  if (document.getElementById('f-division')) {
    document.getElementById('f-division').onchange = (e) => { tcFilters.division = e.target.value; renderTestCases(view); };
  }

  view.querySelectorAll('[data-edit-tc]').forEach(b => b.onclick = () => openTestCaseModal(b.dataset.editTc));
  // Clic sur une ligne : vue en lecture ; Précédent et Suivant suivent la liste affichée
  view.querySelectorAll('[data-tc-row]').forEach(row => row.onclick = (e) => {
    if (e.target.closest('input, button, a, select, label')) return;
    openTestCaseView(row.dataset.tcRow, displayOrder);
  });
  view.querySelectorAll('[data-delete-tc]').forEach(b => b.onclick = () => {
    confirmDialog('Supprimer ce cas de test ? Il sera retiré des suites et plans.', () => {
      const id = b.dataset.deleteTc;
      state.testCases = state.testCases.filter(c => c.id !== id);
      state.testCases.forEach(c => { if (Array.isArray(c.linkedCaseIds)) c.linkedCaseIds = c.linkedCaseIds.filter(x => x !== id); });
      state.testSuites.forEach(s => s.testCaseIds = (s.testCaseIds || []).filter(x => x !== id));
      state.testPlans.forEach(p => p.testCaseIds = (p.testCaseIds || []).filter(x => x !== id));
      save();
      renderTestCases(view);
      toast('Cas supprimé');
    });
  });
  // Reorder: swap sortOrder with the neighbour displayed just above or below (same folder or
  // same family), so movement matches what the user sees.
  function swapTc(id, otherId) {
    const target = state.testCases.find(c => c.id === id);
    const swapWith = state.testCases.find(c => c.id === otherId);
    if (!target || !swapWith) return;
    if ((target.sortOrder || 0) === (swapWith.sortOrder || 0)) {
      // Ordres égaux (anciennes données) : renuméroter d'abord dans l'ordre affiché
      [...state.testCases].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)).forEach((c, i) => { c.sortOrder = i + 1; });
    }
    const tmp = target.sortOrder;
    target.sortOrder = swapWith.sortOrder;
    swapWith.sortOrder = tmp;
    save().catch(e => console.error('Save after reorder failed', e));
    renderTestCases(view);
  }
  view.querySelectorAll('[data-tc-up]').forEach(b => b.onclick = () => swapTc(b.dataset.tcUp, b.dataset.swap));
  view.querySelectorAll('[data-tc-down]').forEach(b => b.onclick = () => swapTc(b.dataset.tcDown, b.dataset.swap));

  // Dossiers et familles : déplier ou replier, sélectionner tout le groupe
  const setOpen = (key, value) => { openMap[key] = value; if (!filtering) saveTcView(tv); };
  view.querySelectorAll('[data-tc-toggle]').forEach(h => h.onclick = (e) => {
    if (e.target.closest('input, button, a')) return;
    const key = h.dataset.tcToggle;
    setOpen(key, !isOpen(key, h.dataset.default === '1'));
    renderTestCases(view);
  });
  view.querySelectorAll('[data-tc-group-select]').forEach(cb => {
    if (cb.dataset.partial) cb.indeterminate = true;
    cb.onclick = (e) => {
      e.stopPropagation();
      const ids = groupMembers[cb.dataset.tcGroupSelect] || [];
      ids.forEach(id => (cb.checked ? tcSelection.add(id) : tcSelection.delete(id)));
      renderTestCases(view);
    };
  });
  const openAll = document.getElementById('tc-open-all');
  if (openAll) openAll.onclick = () => { allKeys.forEach(k => { openMap[k] = true; }); if (!filtering) saveTcView(tv); renderTestCases(view); };
  const closeAll = document.getElementById('tc-close-all');
  if (closeAll) closeAll.onclick = () => { allKeys.forEach(k => { openMap[k] = false; }); if (!filtering) saveTcView(tv); renderTestCases(view); };
  const compactCb = document.getElementById('tc-compact');
  if (compactCb) compactCb.onchange = () => { tv.compact = compactCb.checked; saveTcView(tv); renderTestCases(view); };

  // Bulk selection wiring
  view.querySelectorAll('[data-tc-select]').forEach(cb => cb.onclick = (e) => {
    e.stopPropagation();
    const id = cb.dataset.tcSelect;
    if (cb.checked) tcSelection.add(id); else tcSelection.delete(id);
    // Update row visual + bar without full re-render
    const row = cb.closest('.testcase-row');
    if (row) row.classList.toggle('selected', cb.checked);
    const bar = document.getElementById('tc-bulk-bar');
    const cnt = document.getElementById('tc-bulk-count');
    if (bar) bar.style.display = tcSelection.size > 0 ? 'flex' : 'none';
    if (cnt) cnt.textContent = String(tcSelection.size);
  });
  const selFilteredBtn = document.getElementById('tc-select-filtered');
  if (selFilteredBtn) selFilteredBtn.onclick = () => {
    filtered.forEach(c => tcSelection.add(c.id));
    renderTestCases(view);
  };
  const selClearBtn = document.getElementById('tc-select-clear');
  if (selClearBtn) selClearBtn.onclick = () => {
    tcSelection.clear();
    renderTestCases(view);
  };
  const bulkEditBtn = document.getElementById('tc-bulk-edit');
  if (bulkEditBtn) bulkEditBtn.onclick = () => openBulkEditModal(view);
  const bulkDeleteBtn = document.getElementById('tc-bulk-delete');
  if (bulkDeleteBtn) bulkDeleteBtn.onclick = () => {
    // Suppression groupée réservée à l'admin (qa_manager). Double-contrôle logique en plus du masquage du bouton.
    if (!(window.QAPerm && QAPerm.canManageUsers())) { toast('Action réservée à l\'administrateur'); return; }
    const ids = new Set(tcSelection);
    if (ids.size === 0) return;
    const n = ids.size;
    confirmDialog(`Supprimer définitivement ${n} cas de test sélectionné${n > 1 ? 's' : ''} ? Ils seront retirés des suites, des plans et des liaisons.`, () => {
      state.testCases = state.testCases.filter(c => !ids.has(c.id));
      state.testCases.forEach(c => { if (Array.isArray(c.linkedCaseIds)) c.linkedCaseIds = c.linkedCaseIds.filter(x => !ids.has(x)); });
      state.testSuites.forEach(s => s.testCaseIds = (s.testCaseIds || []).filter(x => !ids.has(x)));
      state.testPlans.forEach(p => p.testCaseIds = (p.testCaseIds || []).filter(x => !ids.has(x)));
      tcSelection.clear();
      save();
      renderTestCases(view);
      toast(`${n} cas supprimé${n > 1 ? 's' : ''}`);
    });
  };
  // Restore focus to search if user was typing
  const fs = document.getElementById('f-search');
  if (tcFilters.search) { fs.focus(); fs.setSelectionRange(fs.value.length, fs.value.length); }
}

/* Parse a single CSV line, respecting double-quoted fields with escaped quotes ("").
   Returns array of cells. Separator is ';' by default but auto-detect if needed. */
function parseCsvLine(line, sep) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else { inQuotes = false; }
      } else {
        cur += ch;
      }
    } else {
      if (ch === '"') { inQuotes = true; }
      else if (ch === sep) { out.push(cur); cur = ''; }
      else { cur += ch; }
    }
  }
  out.push(cur);
  return out;
}

function parseCsv(text) {
  // Strip BOM, normalize newlines
  const cleaned = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  // Auto-detect separator: ';' or ',' or '\t' (priority to ';' as user requested)
  const firstLine = cleaned.split('\n')[0] || '';
  let sep = ';';
  if (!firstLine.includes(';')) {
    if (firstLine.includes('\t')) sep = '\t';
    else if (firstLine.includes(',')) sep = ',';
  }
  const rows = [];
  // Manual line-by-line walker that respects quoted newlines
  let line = '';
  let inQuotes = false;
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === '"') {
      if (inQuotes && cleaned[i + 1] === '"') { line += '""'; i++; }
      else { inQuotes = !inQuotes; line += ch; }
    } else if (ch === '\n' && !inQuotes) {
      if (line.trim()) rows.push(parseCsvLine(line, sep));
      line = '';
    } else {
      line += ch;
    }
  }
  if (line.trim()) rows.push(parseCsvLine(line, sep));
  return { rows, separator: sep };
}

function openCsvImportModal(view) {
  // Trois phases : 1 = coller/importer + valeurs par défaut ; 2 = mapping des colonnes ; 3 = aperçu avant import.
  let phase = 1;
  let rawText = '';        // texte CSV brut collé (pour restaurer la zone de texte au retour)
  let allRows = [];        // toutes les lignes du CSV (ligne d'en-tête éventuelle incluse)
  let detectedSep = ';';
  let colCount = 0;        // nombre de colonnes détecté (max sur toutes les lignes)
  let hasHeader = true;    // la première ligne contient-elle les noms de colonnes ?
  let headerNames = [];    // libellés d'en-tête (ou « Colonne N » si pas d'en-tête)
  let mapping = [];        // rôle choisi par colonne : '' | 'title' | 'jira' | 'steps' | 'expected'
  let importPlan = [];     // { jiraKey, title, steps, skip, reason?, warning?, blocking?, full? }
  let jsonMode = false;    // texte JSON (export du catalogue, réponse d'une IA) : pas de mapping, aperçu direct
  let importBlocks = [];   // JSON : blocs d'étapes à créer, modifier ou supprimer (testcase-exchange.js)

  const ROLE_LABELS = { title: 'Titre', jira: ticketKeyLabel(), steps: 'Étapes', expected: 'Résultat attendu' };

  // Une cellule « Étapes » / « Résultat attendu » = une entrée par ligne. On CONSERVE les lignes vides
  // internes (sinon l'alignement steps/expected par index se décale) ; seules les lignes vides finales
  // sont retirées.
  function splitCellLines(cell) {
    const arr = String(cell == null ? '' : cell).replace(/\r/g, '').split('\n').map(s => s.trim());
    while (arr.length && !arr[arr.length - 1]) arr.pop();
    return arr;
  }
  // Construit les étapes à partir des cellules mappées « steps » et « expected », alignées par index,
  // puis supprime les étapes vides DANS LES DEUX colonnes.
  function buildSteps(stepsCell, expectedCell) {
    const acts = splitCellLines(stepsCell);
    const exps = splitCellLines(expectedCell);
    const n = Math.max(acts.length, exps.length);
    const out = [];
    for (let k = 0; k < n; k++) {
      const action = acts[k] || '';
      const expected = exps[k] || '';
      if (action || expected) out.push({ type: 'step', action, expected, requiresScreenshot: false });
    }
    return out.length ? out : [{ type: 'step', action: '', expected: '', requiresScreenshot: false }];
  }
  // Devine le rôle d'une colonne d'après son libellé d'en-tête (attendu avant étape : « résultat attendu » ≠ étape).
  function guessRole(name) {
    const n = (name || '').toLowerCase().trim();
    if (!n) return '';
    if (/attendu|expected|r[ée]sultat/.test(n)) return 'expected';
    if (/[ée]tape|step|action|proc[ée]dure|sc[ée]nario/.test(n)) return 'steps';
    if (/jira|cl[ée]|ticket|\bkey\b/.test(n)) return 'jira';
    if (/titre|title|r[ée]sum[ée]|summary|\bnom\b|libell|description/.test(n)) return 'title';
    return '';
  }
  // Première ligne = en-tête si aucune cellule ne ressemble à une clé Jira ET au moins une cellule COURTE
  // (libellé terse) correspond à un rôle. Le garde de longueur évite de prendre une phrase-titre contenant
  // un mot-clé (« Scénario de connexion ») pour un en-tête et de supprimer ainsi le premier vrai cas.
  function looksLikeHeaderRow(row) {
    if (!row || !row.length) return false;
    if (row.some(c => /^[A-Za-z][A-Za-z0-9]*-\d+$/.test((c || '').trim()))) return false;
    return row.some(c => {
      const t = (c || '').trim();
      if (!t || t.length > 32 || t.split(/\s+/).length > 4) return false;
      return guessRole(t) !== '';
    });
  }
  // (Re)calcule les libellés d'en-tête et une proposition de mapping (un même rôle n'est deviné qu'une fois).
  function computeHeaderAndGuess() {
    headerNames = [];
    mapping = [];
    const headerRow = hasHeader ? allRows[0] : null;
    const used = new Set();
    for (let i = 0; i < colCount; i++) {
      headerNames[i] = headerRow ? ((headerRow[i] || '').trim() || ('Colonne ' + (i + 1))) : ('Colonne ' + (i + 1));
      let role = headerRow ? guessRole(headerRow[i]) : (i === 0 ? 'title' : '');
      if (role && used.has(role)) role = '';
      if (role) used.add(role);
      mapping[i] = role;
    }
  }

  function modalHtmlPhase1() {
    return `
      <div style="font-size:13px;color:var(--text-soft);margin-bottom:12px;line-height:1.5;">
        Collez le contenu CSV ci-dessous (séparateur <code>;</code>, ou auto-détecté si <code>,</code> ou tab). À l'étape suivante, vous associerez <strong>chaque colonne à un champ</strong> (Titre, ${escapeHtml(ticketKeyLabel())}, Étapes, Résultat attendu). Dans une colonne « Étapes », <strong>chaque retour à la ligne de la cellule devient une étape</strong>.
        <br>Vous pouvez aussi coller un <strong>JSON</strong> : un fichier exporté par « Exporter », ou la réponse d’une IA à la demande préparée par « Exporter ». Le catalogue le reconnaît et passe directement à l’aperçu : un cas qui garde son identifiant <strong>remplace</strong> le cas existant, les autres sont créés, et les blocs d’étapes du fichier sont créés, modifiés ou supprimés.
      </div>

      <div class="form-row">
        <div class="form-group">
          <label class="field-label">Coller le CSV ou le JSON ici <span class="required">*</span></label>
          <textarea id="csv-text" rows="8" placeholder="ABC-1234;Vérifier connexion utilisateur&#10;ABC-1235;Annuler une commande validée&#10;..." style="font-family:var(--font-mono);font-size:12.5px;"></textarea>
        </div>
        <div class="form-group">
          <label class="field-label">… ou importer un fichier .csv ou .json</label>
          <input type="file" id="csv-file" accept=".csv,.txt,.json,text/csv,text/plain,application/json">
          <div style="font-size:11.5px;color:var(--text-muted);margin-top:6px;">L'encodage UTF-8 (avec ou sans BOM) est attendu. Pour Excel : « Enregistrer sous → CSV UTF-8 ».</div>
        </div>
      </div>

      <div style="height:1px;background:var(--border);margin:18px 0 14px;"></div>
      <div style="font-size:13px;color:var(--text);margin-bottom:10px;font-weight:500;">Valeurs par défaut appliquées à tous les cas importés</div>
      <div style="font-size:12px;color:var(--text-muted);margin-bottom:12px;">Ces champs seront identiques pour chaque cas créé. Vous pourrez les éditer individuellement après l'import, ou utiliser l'édition de masse. Pour un JSON, ils ne s’appliquent qu’aux nouveaux cas, pour les champs absents du fichier ; un cas remplacé garde ses valeurs.</div>

      <div class="form-group">
        <label class="field-label">Environnements <span class="required">*</span></label>
        ${state.environments.length === 0
          ? '<p style="font-size:12.5px;color:#8a3a2c;margin:0;">Aucun environnement défini. Allez dans l\'onglet Environnements pour en créer avant d\'importer.</p>'
          : `<div class="check-group" id="csv-envs">
              ${state.environments.map(e => `
                <label class="check-pill">
                  <input type="checkbox" value="${e.id}">
                  <span>${escapeHtml(e.title)}</span>
                </label>
              `).join('')}
            </div>`}
      </div>

      <div class="form-row form-row-3">
        <div class="form-group">
          <label class="field-label">Opération CRUD</label>
          <select id="csv-crud">
            <option value="">— Aucune —</option>
            ${CRUD_OPS.map(op => `<option value="${op.id}">${op.short} — ${escapeHtml(op.label)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="field-label">Niveau requis</label>
          <select id="csv-minlevel" ${(state.testerLevels || []).length === 0 ? 'disabled' : ''}>
            <option value="">— Aucun —</option>
            ${sortedLevels().map(l => `<option value="${l.id}">${escapeHtml(l.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="field-label">Temps estimé (min)</label>
          <input type="number" id="csv-time" min="0" placeholder="ex. 15">
        </div>
      </div>

      ${(state.businessDivisions || []).length > 0 ? `
        <div class="form-group">
          <label class="field-label">Divisions métier</label>
          <div class="check-group" id="csv-divisions">
            ${state.businessDivisions.map(d => `
              <label class="check-pill">
                <input type="checkbox" value="${d.id}">
                <span>${escapeHtml(d.name)}</span>
              </label>
            `).join('')}
          </div>
        </div>
      ` : ''}

      <div class="form-row form-row-3">
        <div class="form-group">
          <label class="field-label">Types de tests</label>
          <select id="csv-types-helper" multiple size="3" style="height:auto;font-size:12px;">
            ${TEST_TYPES.map(t => `<option value="${t.id}">${escapeHtml(t.label)}</option>`).join('')}
          </select>
          <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">Ctrl/Cmd + clic pour multi-sélection</div>
        </div>
        <div class="form-group">
          <label class="field-label">État</label>
          <div style="display:flex;flex-direction:column;gap:6px;padding-top:6px;">
            <label class="switch"><input type="checkbox" id="csv-ready"><span class="switch-track"></span><span style="font-size:13px;">Prêt</span></label>
            <label class="switch"><input type="checkbox" id="csv-toauto"><span class="switch-track"></span><span style="font-size:13px;">À automatiser</span></label>
            <label class="switch"><input type="checkbox" id="csv-interface"><span class="switch-track"></span><span style="font-size:13px;">Interface</span></label>
          </div>
        </div>
        <div class="form-group">
          <label class="field-label">Doublons (références déjà liées)</label>
          <select id="csv-dup-mode">
            <option value="skip">Ignorer (par défaut)</option>
            <option value="duplicate">Importer quand même</option>
          </select>
          <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">Une référence peut déjà être liée à un cas existant.</div>
        </div>
      </div>
    `;
  }

  function modalFooterPhase1() {
    return `
      <button class="btn" data-close-modal>Annuler</button>
      <button class="btn btn-primary" id="csv-preview">Analyser →</button>
    `;
  }

  // Valeur d'exemple d'une colonne (première donnée non vide), tronquée et sur une seule ligne.
  function sampleFor(colIdx) {
    const dataRows = hasHeader ? allRows.slice(1) : allRows;
    for (let r = 0; r < dataRows.length; r++) {
      const v = (dataRows[r] && dataRows[r][colIdx] != null) ? String(dataRows[r][colIdx]).trim() : '';
      if (v) {
        const oneLine = v.replace(/\r/g, '').replace(/\n/g, ' ↵ ');
        return oneLine.length > 70 ? oneLine.slice(0, 70) + '…' : oneLine;
      }
    }
    return '';
  }

  // ---- Phase 2 : mapping des colonnes ----
  function modalHtmlMap() {
    const roleOptions = (sel) => [
      ['', '— Ignorer —'], ['title', 'Titre'], ['jira', ticketKeyLabel()],
      ['steps', 'Étapes (1 par ligne)'], ['expected', 'Résultat attendu (1 par ligne)'],
    ].map(([v, l]) => `<option value="${v}" ${sel === v ? 'selected' : ''}>${l}</option>`).join('');
    return `
      <div style="font-size:13px;color:var(--text-soft);margin-bottom:14px;line-height:1.5;">
        Associez chaque colonne de votre CSV à un champ. Une colonne <strong>Étapes</strong> (ou <strong>Résultat attendu</strong>) crée <strong>une étape par ligne</strong> de la cellule. Le champ <strong>Titre</strong> est obligatoire.
      </div>
      <label class="switch" style="display:inline-flex;align-items:center;gap:8px;margin-bottom:14px;cursor:pointer;">
        <input type="checkbox" id="csv-has-header" ${hasHeader ? 'checked' : ''}><span class="switch-track"></span>
        <span style="font-size:13px;">La première ligne contient les noms de colonnes</span>
      </label>
      <div style="max-height:360px;overflow-y:auto;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface);">
        <table style="width:100%;border-collapse:collapse;font-size:12.5px;">
          <thead style="position:sticky;top:0;background:var(--surface-soft);">
            <tr>
              <th style="text-align:left;padding:8px 10px;border-bottom:1px solid var(--border);width:34px;">#</th>
              <th style="text-align:left;padding:8px 10px;border-bottom:1px solid var(--border);">Colonne CSV</th>
              <th style="text-align:left;padding:8px 10px;border-bottom:1px solid var(--border);">Exemple (1<sup>re</sup> donnée)</th>
              <th style="text-align:left;padding:8px 10px;border-bottom:1px solid var(--border);width:230px;">Correspond à</th>
            </tr>
          </thead>
          <tbody>
            ${Array.from({ length: colCount }, (_, i) => `
              <tr>
                <td style="padding:6px 10px;border-bottom:1px solid var(--border);color:var(--text-muted);">${i + 1}</td>
                <td style="padding:6px 10px;border-bottom:1px solid var(--border);font-weight:500;">${escapeHtml(headerNames[i] || ('Colonne ' + (i + 1)))}</td>
                <td style="padding:6px 10px;border-bottom:1px solid var(--border);color:var(--text-muted);font-family:var(--font-mono);font-size:11.5px;">${sampleFor(i) ? escapeHtml(sampleFor(i)) : '<span style="opacity:.5;">(vide)</span>'}</td>
                <td style="padding:6px 10px;border-bottom:1px solid var(--border);"><select data-map-col="${i}" style="width:100%;">${roleOptions(mapping[i] || '')}</select></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      <div id="csv-map-error" style="font-size:12px;color:#8a3a2c;margin-top:10px;min-height:16px;"></div>
    `;
  }

  function modalFooterMap() {
    return `
      <button class="btn" id="csv-map-back">← Retour</button>
      <button class="btn btn-primary" id="csv-map-next">Aperçu →</button>
    `;
  }

  // ---- Phase 3 : aperçu avant import ----
  function modalHtmlPreview() {
    const total = importPlan.length;
    const willImport = importPlan.filter(p => !p.skip).length;
    const skipped = importPlan.filter(p => p.skip).length;
    const showJira = jsonMode ? importPlan.some(p => p.jiraKey) : mapping.includes('jira');
    return `
      <div style="font-size:13px;color:var(--text-soft);margin-bottom:14px;padding:10px 12px;background:var(--surface-soft);border-radius:var(--radius-sm);">
        Détecté : <strong style="color:var(--text);">${total}</strong> ${jsonMode ? 'cas' : 'ligne' + (total > 1 ? 's' : '')} · <strong style="color:var(--success);">${willImport}</strong> ${jsonMode ? 'retenus' : 'à importer'}${skipped > 0 ? ` · <strong style="color:#8a4a1f;">${skipped}</strong> ignoré${jsonMode ? '' : 'e'}${skipped > 1 ? 's' : ''}` : ''}.
        ${jsonMode ? 'Format : JSON. Un cas qui garde son identifiant remplace le cas existant (ses captures, son historique et sa place sont gardés). Les environnements, types, divisions, niveaux et blocs sont reconnus par leur nom ; un nom inconnu est signalé.' : `Séparateur : <code>${detectedSep === '\t' ? 'tabulation' : detectedSep}</code>.`}
      </div>
      ${jsonMode ? tcxBlocksPreviewHtml(importBlocks) : ''}
      ${jsonMode && importPlan.length ? '<div style="font-size:13px;font-weight:600;margin:0 0 6px;">Cas de test</div>' : ''}

      <div style="max-height:340px;overflow-y:auto;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface);${importPlan.length ? '' : 'display:none;'}">
        <table style="width:100%;border-collapse:collapse;font-size:12.5px;">
          <thead style="position:sticky;top:0;background:var(--surface-soft);">
            <tr>
              <th style="text-align:left;padding:8px 10px;border-bottom:1px solid var(--border);width:30px;"></th>
              <th style="text-align:left;padding:8px 10px;border-bottom:1px solid var(--border);width:40px;">#</th>
              ${showJira ? '<th style="text-align:left;padding:8px 10px;border-bottom:1px solid var(--border);width:120px;">' + escapeHtml(ticketKeyLabel()) + '</th>' : ''}
              <th style="text-align:left;padding:8px 10px;border-bottom:1px solid var(--border);">Titre</th>
              <th style="text-align:left;padding:8px 10px;border-bottom:1px solid var(--border);width:90px;">Étapes</th>
              <th style="text-align:left;padding:8px 10px;border-bottom:1px solid var(--border);width:${jsonMode ? 260 : 140}px;">Statut</th>
            </tr>
          </thead>
          <tbody>
            ${importPlan.map((p, i) => {
              const stepCount = p.steps.filter(s => (s.action || '').trim() || (s.expected || '').trim()).length;
              return `
              <tr style="${p.skip ? 'opacity:0.55;' : ''}">
                <td style="padding:6px 10px;border-bottom:1px solid var(--border);"><input type="checkbox" data-csv-include="${i}" ${p.skip ? (p.blocking || p.reason === 'titre manquant' ? 'disabled' : '') : 'checked'}></td>
                <td style="padding:6px 10px;border-bottom:1px solid var(--border);color:var(--text-muted);">${i + 1}</td>
                ${showJira ? `<td style="padding:6px 10px;border-bottom:1px solid var(--border);font-family:var(--font-mono);font-size:12px;">${escapeHtml(p.jiraKey || '—')}</td>` : ''}
                <td style="padding:6px 10px;border-bottom:1px solid var(--border);">${escapeHtml(p.title || '(vide)')}</td>
                <td style="padding:6px 10px;border-bottom:1px solid var(--border);color:var(--text-muted);">${jsonMode ? tcxPreviewSteps(p.steps, importBlocks) : (stepCount > 0 ? stepCount : '—')}</td>
                <td style="padding:6px 10px;border-bottom:1px solid var(--border);font-size:11.5px;">${previewStatus(p)}</td>
              </tr>
            `;}).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function modalFooterPreview() {
    const willImport = importPlan.filter(p => !p.skip).length;
    const sum = jsonMode ? tcxPlanSummary(importPlan, importBlocks) : null;
    return `
      <button class="btn" id="csv-back">← Retour</button>
      ${jsonMode
        ? `<button class="btn btn-primary" id="csv-commit" ${sum.count === 0 ? 'disabled' : ''}>${sum.count ? 'Appliquer : ' + escapeHtml(sum.text) : 'Rien à appliquer'}</button>`
        : `<button class="btn btn-primary" id="csv-commit" ${willImport === 0 ? 'disabled' : ''}>Importer ${willImport} cas</button>`}
    `;
  }
  // Statut d'une ligne de l'aperçu (JSON : nouveau ou remplacé, avertissements)
  function previewStatus(p) {
    if (jsonMode) return tcxCaseStatusHtml(p);
    return p.skip
      ? `<span style="color:#8a4a1f;">${escapeHtml(p.reason || 'ignoré')}</span>`
      : (p.warning ? `<span style="color:#8a4a1f;">⚠ ${escapeHtml(p.warning)}</span>` : '<span style="color:var(--success);">✓ à importer</span>');
  }

  // Hold the user's chosen defaults across phase transitions
  let defaults = null;

  function mountPhase1(body) {
    const fileInput = body.querySelector('#csv-file');
    const textarea = body.querySelector('#csv-text');
    if (fileInput) fileInput.onchange = () => {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => { textarea.value = reader.result || ''; };
      reader.readAsText(f, 'UTF-8');
    };
    body.querySelectorAll('.check-pill').forEach(pill => {
      pill.addEventListener('click', (ev) => {
        if (ev.target.tagName === 'INPUT') return;
        ev.preventDefault();
        const cb = pill.querySelector('input');
        cb.checked = !cb.checked;
        pill.classList.toggle('checked', cb.checked);
      });
    });

    document.getElementById('csv-preview').onclick = () => {
      const text = textarea.value || '';
      if (!text.trim()) { toast('Collez un CSV ou un JSON, ou importez un fichier'); return; }
      const envIds = Array.from(body.querySelectorAll('#csv-envs input:checked')).map(i => i.value);
      const isJson = tcxLooksLikeJson(text);
      // Un JSON peut donner l'environnement de chaque cas : le défaut n'est exigé que pour un CSV
      if (!isJson && state.environments.length > 0 && envIds.length === 0) { toast('Sélectionnez au moins un environnement'); return; }

      // Capture defaults
      defaults = {
        environmentIds: envIds,
        crud: body.querySelector('#csv-crud').value || null,
        minLevelId: body.querySelector('#csv-minlevel').value || null,
        estimatedTime: body.querySelector('#csv-time').value ? Number(body.querySelector('#csv-time').value) : '',
        divisionIds: Array.from(body.querySelectorAll('#csv-divisions input:checked') || []).map(i => i.value),
        types: Array.from(body.querySelector('#csv-types-helper').selectedOptions).map(o => o.value),
        ready: body.querySelector('#csv-ready').checked,
        toAutomate: body.querySelector('#csv-toauto').checked,
        isInterface: body.querySelector('#csv-interface').checked,
        dupMode: body.querySelector('#csv-dup-mode').value,
      };

      rawText = text;
      if (isJson) {
        try { const plan = exchangeImportPlan(text, defaults); importPlan = plan.cases; importBlocks = plan.blocks; }
        catch (e) { toast(e.message, 6000); return; }
        jsonMode = true;
        phase = 3;
        document.getElementById('modal-body').innerHTML = modalHtmlPreview();
        document.getElementById('modal-footer').innerHTML = modalFooterPreview();
        mountPreview(document.getElementById('modal-body'));
        return;
      }
      jsonMode = false;
      const parsed = parseCsv(text);
      detectedSep = parsed.separator;
      allRows = parsed.rows;
      if (allRows.length === 0) { toast('Aucune ligne exploitable dans le CSV'); return; }
      colCount = allRows.reduce((m, r) => Math.max(m, r.length), 0);
      hasHeader = looksLikeHeaderRow(allRows[0]);
      computeHeaderAndGuess();

      phase = 2;
      document.getElementById('modal-body').innerHTML = modalHtmlMap();
      document.getElementById('modal-footer').innerHTML = modalFooterMap();
      mountMap(document.getElementById('modal-body'));
    };
  }

  // Lit les <select> de rôle dans le tableau de mapping et met à jour `mapping`.
  function readMappingFromSelects(body) {
    body.querySelectorAll('[data-map-col]').forEach(sel => { mapping[+sel.dataset.mapCol] = sel.value || ''; });
  }

  // Construit le plan d'import (une entrée par ligne de données) à partir du mapping.
  function buildPlan() {
    const colOf = {};
    mapping.forEach((role, i) => { if (role && colOf[role] == null) colOf[role] = i; });
    const dataRows = hasHeader ? allRows.slice(1) : allRows;
    const hasJira = colOf.jira != null;

    const seenKeys = new Set();
    const existingKeys = new Set();
    state.testCases.forEach(c => (c.jiraTickets || []).forEach(t => { if (t.key) existingKeys.add(t.key.toUpperCase()); }));

    importPlan = dataRows.map(row => {
      const title = (row[colOf.title] || '').trim();
      const jiraKey = hasJira ? (row[colOf.jira] || '').trim().toUpperCase() : '';
      const steps = buildSteps(
        colOf.steps != null ? row[colOf.steps] : '',
        colOf.expected != null ? row[colOf.expected] : ''
      );
      const item = { jiraKey, title, steps, skip: false };
      if (!title) { item.skip = true; item.reason = 'titre manquant'; return item; }
      if (hasJira && jiraKey && existingKeys.has(jiraKey) && defaults.dupMode === 'skip') { item.skip = true; item.reason = 'référence déjà liée'; return item; }
      if (hasJira && jiraKey && seenKeys.has(jiraKey) && defaults.dupMode === 'skip') { item.skip = true; item.reason = 'doublon dans le CSV'; return item; }
      if (hasJira && jiraKey) seenKeys.add(jiraKey);
      return item;
    });
  }

  // Restaure la zone de texte et les valeurs par défaut quand on revient à la phase 1.
  function restorePhase1() {
    const ta = document.getElementById('csv-text');
    if (ta) ta.value = rawText;
    if (!defaults) return;
    defaults.environmentIds.forEach(id => {
      const cb = document.querySelector(`#csv-envs input[value="${id}"]`);
      if (cb) { cb.checked = true; cb.parentElement.classList.add('checked'); }
    });
    if (defaults.crud) document.getElementById('csv-crud').value = defaults.crud;
    if (defaults.minLevelId) document.getElementById('csv-minlevel').value = defaults.minLevelId;
    if (defaults.estimatedTime) document.getElementById('csv-time').value = defaults.estimatedTime;
    defaults.divisionIds.forEach(id => {
      const cb = document.querySelector(`#csv-divisions input[value="${id}"]`);
      if (cb) { cb.checked = true; cb.parentElement.classList.add('checked'); }
    });
    defaults.types.forEach(id => {
      const opt = document.querySelector(`#csv-types-helper option[value="${id}"]`);
      if (opt) opt.selected = true;
    });
    const r = document.getElementById('csv-ready'); if (r) r.checked = defaults.ready;
    const a = document.getElementById('csv-toauto'); if (a) a.checked = defaults.toAutomate;
    const it = document.getElementById('csv-interface'); if (it) it.checked = defaults.isInterface;
    const dm = document.getElementById('csv-dup-mode'); if (dm) dm.value = defaults.dupMode;
  }

  function mountMap(body) {
    // Changer « première ligne = en-tête » : on conserve le mapping choisi, on recalcule les libellés/exemples.
    const hdr = body.querySelector('#csv-has-header');
    if (hdr) hdr.onchange = (e) => {
      readMappingFromSelects(body);
      hasHeader = e.target.checked;
      const headerRow = hasHeader ? allRows[0] : null;
      for (let i = 0; i < colCount; i++) {
        headerNames[i] = headerRow ? ((headerRow[i] || '').trim() || ('Colonne ' + (i + 1))) : ('Colonne ' + (i + 1));
      }
      document.getElementById('modal-body').innerHTML = modalHtmlMap();
      document.getElementById('modal-footer').innerHTML = modalFooterMap();
      mountMap(document.getElementById('modal-body'));
    };

    const back = document.getElementById('csv-map-back');
    if (back) back.onclick = () => {
      readMappingFromSelects(body);
      phase = 1;
      document.getElementById('modal-body').innerHTML = modalHtmlPhase1();
      document.getElementById('modal-footer').innerHTML = modalFooterPhase1();
      restorePhase1();
      mountPhase1(document.getElementById('modal-body'));
    };

    const next = document.getElementById('csv-map-next');
    if (next) next.onclick = () => {
      readMappingFromSelects(body);
      const err = body.querySelector('#csv-map-error');
      const counts = {};
      mapping.forEach(r => { if (r) counts[r] = (counts[r] || 0) + 1; });
      if (!counts.title) { if (err) err.textContent = 'Associez une colonne au champ « Titre » (obligatoire).'; return; }
      const dup = Object.keys(counts).filter(r => counts[r] > 1);
      if (dup.length) { if (err) err.textContent = 'Chaque champ ne peut être associé qu\'à une seule colonne : ' + dup.map(r => ROLE_LABELS[r]).join(', ') + '.'; return; }
      buildPlan();
      phase = 3;
      document.getElementById('modal-body').innerHTML = modalHtmlPreview();
      document.getElementById('modal-footer').innerHTML = modalFooterPreview();
      mountPreview(document.getElementById('modal-body'));
    };
  }

  function mountPreview(body) {
    body.querySelectorAll('[data-csv-include]').forEach(cb => {
      cb.onchange = () => {
        const p = importPlan[+cb.dataset.csvInclude];
        p.skip = !cb.checked;
        const tr = cb.closest('tr');
        if (tr) {
          tr.style.opacity = p.skip ? '0.55' : '';
          const statusCell = tr.lastElementChild;
          if (statusCell) statusCell.innerHTML = previewStatus(p);
        }
        document.getElementById('modal-footer').innerHTML = modalFooterPreview();
        wirePreviewFooter();
      };
    });
    body.querySelectorAll('[data-blk-include]').forEach(cb => {
      cb.onchange = () => {
        const b = importBlocks[+cb.dataset.blkInclude];
        b.skip = !cb.checked;
        if (b.skip && !b.reason) b.reason = 'décoché';
        const tr = cb.closest('tr');
        if (tr) tr.style.opacity = b.skip ? '0.55' : '';
        const cell = body.querySelector(`[data-blk-status="${cb.dataset.blkInclude}"]`);
        if (cell) cell.innerHTML = tcxBlockStatusHtml(b);
        document.getElementById('modal-footer').innerHTML = modalFooterPreview();
        wirePreviewFooter();
      };
    });
    wirePreviewFooter();
  }

  function wirePreviewFooter() {
    const back = document.getElementById('csv-back');
    if (back) back.onclick = () => {
      if (jsonMode) {
        // Pas de mapping pour un JSON : retour à la saisie
        jsonMode = false;
        phase = 1;
        document.getElementById('modal-body').innerHTML = modalHtmlPhase1();
        document.getElementById('modal-footer').innerHTML = modalFooterPhase1();
        restorePhase1();
        mountPhase1(document.getElementById('modal-body'));
        return;
      }
      phase = 2;
      document.getElementById('modal-body').innerHTML = modalHtmlMap();
      document.getElementById('modal-footer').innerHTML = modalFooterMap();
      mountMap(document.getElementById('modal-body'));
    };
    const commit = document.getElementById('csv-commit');
    if (commit) commit.onclick = () => {
      if (jsonMode) {
        // JSON : blocs puis cas (créés ou remplacés), suppressions de blocs en dernier
        const res = applyExchangePlan(importPlan, importBlocks);
        save();
        closeModal();
        renderTestCases(view);
        toast(tcxResultText(res), 5000);
        return;
      }
      const toImport = importPlan.filter(p => !p.skip && (p.title || '').trim());
      if (toImport.length === 0) { toast('Rien à importer'); return; }
      const maxOrder = state.testCases.reduce((m, c) => Math.max(m, c.sortOrder || 0), 0);
      let added = 0;
      toImport.forEach((p, i) => {
        const steps = (p.steps && p.steps.length)
          ? p.steps.map(s => ({ type: 'step', action: s.action || '', expected: s.expected || '', requiresScreenshot: false }))
          : [{ type: 'step', action: '', expected: '', requiresScreenshot: false }];
        const tc = {
          id: uid(),
          title: p.title,
          environmentIds: [...defaults.environmentIds],
          isInterface: defaults.isInterface,
          steps,
          screenshots: [],
          ready: defaults.ready,
          automated: false,
          toAutomate: defaults.toAutomate,
          automationStatus: defaults.toAutomate ? 'candidate' : 'manual',
          maintenanceLog: [],
          estimatedTime: defaults.estimatedTime || '',
          types: [...defaults.types],
          crud: defaults.crud,
          minLevelId: defaults.minLevelId,
          divisionIds: [...defaults.divisionIds],
          jiraTickets: p.jiraKey ? [{ key: p.jiraKey, summary: '' }] : [],
          linkedCaseIds: [],
          sortOrder: maxOrder + i + 1,
        };
        state.testCases.push(tc);
        added++;
      });
      save();
      closeModal();
      renderTestCases(view);
      toast(`${added} cas importé${added > 1 ? 's' : ''}`);
    };
  }

  openModal('Importer des cas (CSV ou JSON)', modalHtmlPhase1(), modalFooterPhase1(), (body) => {
    mountPhase1(body);
  });
}

function openBulkEditModal(view) {
  const ids = Array.from(tcSelection);
  if (ids.length === 0) { toast('Aucun cas sélectionné'); return; }
  const targets = state.testCases.filter(c => ids.includes(c.id));
  // Each editable field has a "modify this field" toggle. Off = unchanged.
  // For multi-select fields, we offer add / remove / replace modes.

  openModal('Modifier en masse', `
    <div style="font-size:13px;color:var(--text-soft);margin-bottom:14px;padding:10px 12px;background:var(--surface-soft);border-radius:var(--radius-sm);">
      <strong style="color:var(--text);">${targets.length} cas</strong> sélectionnés. Activez uniquement les champs que vous voulez modifier — les autres restent intacts.
    </div>

    <fieldset class="bulk-field">
      <label class="bulk-toggle"><input type="checkbox" id="bf-ready"> <span>État « Prêt »</span></label>
      <select id="bv-ready" disabled>
        <option value="true">Marquer comme prêt</option>
        <option value="false">Marquer comme à préparer</option>
      </select>
    </fieldset>

    <fieldset class="bulk-field">
      <label class="bulk-toggle"><input type="checkbox" id="bf-autoStatus"> <span>Statut d’automatisation</span></label>
      <select id="bv-autoStatus" disabled>
        ${AUTOMATION_STATUSES.map(st => `<option value="${st.id}">${escapeHtml(st.label)}</option>`).join('')}
      </select>
    </fieldset>

    <fieldset class="bulk-field">
      <label class="bulk-toggle"><input type="checkbox" id="bf-crud"> <span>Opération CRUD</span></label>
      <select id="bv-crud" disabled>
        <option value="">— Effacer la valeur —</option>
        ${CRUD_OPS.map(op => `<option value="${op.id}">${op.short} — ${escapeHtml(op.label)}</option>`).join('')}
      </select>
    </fieldset>

    ${(state.testerLevels || []).length > 0 ? `
      <fieldset class="bulk-field">
        <label class="bulk-toggle"><input type="checkbox" id="bf-minLevel"> <span>Niveau requis</span></label>
        <select id="bv-minLevel" disabled>
          <option value="">— Aucun (effacer) —</option>
          ${sortedLevels().map(l => `<option value="${l.id}">${escapeHtml(l.name)}</option>`).join('')}
        </select>
      </fieldset>
    ` : ''}

    <fieldset class="bulk-field">
      <label class="bulk-toggle"><input type="checkbox" id="bf-environments"> <span>Environnements</span></label>
      <div class="bulk-multi" id="bv-environments-block" style="display:none;">
        <div class="bulk-mode">
          <label><input type="radio" name="bm-environments" value="add" checked> Ajouter aux cas</label>
          <label><input type="radio" name="bm-environments" value="remove"> Retirer des cas</label>
          <label><input type="radio" name="bm-environments" value="replace"> Remplacer entièrement</label>
        </div>
        <div class="check-group">
          ${state.environments.map(e => `
            <label class="check-pill">
              <input type="checkbox" data-bv-env="${e.id}">
              <span>${escapeHtml(e.title)}</span>
            </label>
          `).join('')}
        </div>
      </div>
    </fieldset>

    <fieldset class="bulk-field">
      <label class="bulk-toggle"><input type="checkbox" id="bf-types"> <span>Types de tests</span></label>
      <div class="bulk-multi" id="bv-types-block" style="display:none;">
        <div class="bulk-mode">
          <label><input type="radio" name="bm-types" value="add" checked> Ajouter aux cas</label>
          <label><input type="radio" name="bm-types" value="remove"> Retirer des cas</label>
          <label><input type="radio" name="bm-types" value="replace"> Remplacer entièrement</label>
        </div>
        <div class="check-group">
          ${TEST_TYPES.map(t => `
            <label class="check-pill">
              <input type="checkbox" data-bv-type="${t.id}">
              <span>${escapeHtml(t.label)}</span>
            </label>
          `).join('')}
        </div>
      </div>
    </fieldset>

    ${(state.businessDivisions || []).length > 0 ? `
      <fieldset class="bulk-field">
        <label class="bulk-toggle"><input type="checkbox" id="bf-divisions"> <span>Divisions métier</span></label>
        <div class="bulk-multi" id="bv-divisions-block" style="display:none;">
          <div class="bulk-mode">
            <label><input type="radio" name="bm-divisions" value="add" checked> Ajouter aux cas</label>
            <label><input type="radio" name="bm-divisions" value="remove"> Retirer des cas</label>
            <label><input type="radio" name="bm-divisions" value="replace"> Remplacer entièrement</label>
          </div>
          <div class="check-group">
            ${state.businessDivisions.map(d => `
              <label class="check-pill">
                <input type="checkbox" data-bv-div="${d.id}">
                <span>${escapeHtml(d.name)}</span>
              </label>
            `).join('')}
          </div>
        </div>
      </fieldset>
    ` : ''}
  `, `
    <button class="btn" data-close-modal>Annuler</button>
    <button class="btn btn-primary" id="bulk-apply">Appliquer aux ${targets.length} cas</button>
  `, (body) => {
    // Wire toggles to enable/disable their inputs
    function wireToggle(togId, inputSel, blockId) {
      const tog = body.querySelector('#' + togId);
      tog.addEventListener('change', () => {
        if (inputSel) {
          const el = body.querySelector(inputSel);
          if (el) el.disabled = !tog.checked;
        }
        if (blockId) {
          const blk = body.querySelector('#' + blockId);
          if (blk) blk.style.display = tog.checked ? 'block' : 'none';
        }
      });
    }
    wireToggle('bf-ready', '#bv-ready');
    wireToggle('bf-autoStatus', '#bv-autoStatus');
    wireToggle('bf-crud', '#bv-crud');
    if (body.querySelector('#bf-minLevel')) wireToggle('bf-minLevel', '#bv-minLevel');
    wireToggle('bf-environments', null, 'bv-environments-block');
    wireToggle('bf-types', null, 'bv-types-block');
    if (body.querySelector('#bf-divisions')) wireToggle('bf-divisions', null, 'bv-divisions-block');

    // Wire pills click-to-toggle
    body.querySelectorAll('.bulk-multi .check-pill').forEach(pill => {
      pill.addEventListener('click', (ev) => {
        if (ev.target.tagName === 'INPUT') return;
        ev.preventDefault();
        const cb = pill.querySelector('input');
        cb.checked = !cb.checked;
        pill.classList.toggle('checked', cb.checked);
      });
    });

    document.getElementById('bulk-apply').onclick = () => {
      const changes = [];
      // Collect single-value changes
      if (body.querySelector('#bf-ready').checked) {
        const v = body.querySelector('#bv-ready').value === 'true';
        changes.push(c => { c.ready = v; });
      }
      if (body.querySelector('#bf-autoStatus').checked) {
        const v = body.querySelector('#bv-autoStatus').value;
        changes.push(c => { setAutomationStatus(c, v); });
      }
      if (body.querySelector('#bf-crud').checked) {
        const v = body.querySelector('#bv-crud').value || null;
        changes.push(c => { c.crud = v; });
      }
      if (body.querySelector('#bf-minLevel') && body.querySelector('#bf-minLevel').checked) {
        const v = body.querySelector('#bv-minLevel').value || null;
        changes.push(c => { c.minLevelId = v; });
      }
      // Multi-select with mode
      function applyMulti(toggleId, modeName, selector, fieldKey) {
        const tog = body.querySelector('#' + toggleId);
        if (!tog || !tog.checked) return;
        const mode = body.querySelector(`input[name="${modeName}"]:checked`).value;
        const ids = Array.from(body.querySelectorAll(selector + ':checked')).map(i => i.value || i.dataset.bvEnv || i.dataset.bvType || i.dataset.bvDiv);
        // selector returns inputs with various data attrs, get the value attribute properly
        const realIds = Array.from(body.querySelectorAll(selector + ':checked')).map(i => {
          // input has a data attribute, we need the value of that attribute
          const attrs = i.attributes;
          for (let j = 0; j < attrs.length; j++) {
            if (attrs[j].name.startsWith('data-bv-')) return attrs[j].value;
          }
          return i.value;
        });
        changes.push(c => {
          if (!Array.isArray(c[fieldKey])) c[fieldKey] = [];
          if (mode === 'replace') {
            c[fieldKey] = [...realIds];
          } else if (mode === 'add') {
            const set = new Set(c[fieldKey]);
            realIds.forEach(id => set.add(id));
            c[fieldKey] = Array.from(set);
          } else if (mode === 'remove') {
            c[fieldKey] = c[fieldKey].filter(id => !realIds.includes(id));
          }
        });
      }
      applyMulti('bf-environments', 'bm-environments', '[data-bv-env]', 'environmentIds');
      applyMulti('bf-types', 'bm-types', '[data-bv-type]', 'types');
      if (body.querySelector('#bf-divisions')) {
        applyMulti('bf-divisions', 'bm-divisions', '[data-bv-div]', 'divisionIds');
      }

      if (changes.length === 0) {
        toast('Aucun champ activé');
        return;
      }

      // Apply
      const targets2 = state.testCases.filter(c => ids.includes(c.id));
      targets2.forEach(c => {
        changes.forEach(fn => fn(c));
        // Ensure required arrays exist
        if (!Array.isArray(c.environmentIds)) c.environmentIds = [];
        if (!Array.isArray(c.types)) c.types = [];
        if (!Array.isArray(c.divisionIds)) c.divisionIds = [];
      });

      save();
      closeModal();
      tcSelection.clear();
      renderTestCases(view);
      toast(`${targets2.length} cas modifié${targets2.length > 1 ? 's' : ''}`);
    };
  });
}

function testCaseRow(tc, opts) {
  opts = opts || {};
  // Badges déjà affichés dans l'en-tête du dossier ou de la famille : pas répétés sur chaque ligne
  const hideTypes = opts.hideTypes || [], hideDivs = opts.hideDivs || [];
  const shownTypes = (tc.types || []).filter(id => !hideTypes.includes(id));
  const types = shownTypes.slice(0, 2).map(id => {
    const t = TEST_TYPES.find(x => x.id === id);
    return t ? `<span class="badge">${escapeHtml(t.label)}</span>` : '';
  }).join('');
  const moreTypes = shownTypes.length > 2 ? `<span class="badge">+${shownTypes.length - 2}</span>` : '';
  const crudOp = tc.crud ? CRUD_OPS.find(o => o.id === tc.crud) : null;
  const crudPill = crudOp
    ? `<span class="crud-pill ${tc.crud}" title="${escapeHtml(crudOp.label)}">${crudOp.short}</span>`
    : `<span class="crud-pill none" title="Aucune opération CRUD définie">—</span>`;
  const tcDivisions = (tc.divisionIds || []).filter(did => !hideDivs.includes(did)).map(did => (state.businessDivisions || []).find(d => d.id === did)).filter(Boolean);
  const divisionBadges = tcDivisions.map(d => `<span class="badge badge-accent" title="Division métier" style="font-size:11px;">${escapeHtml(d.name)}</span>`).join('');
  const jiraTickets = (tc.jiraTickets || []).filter(t => t.key);
  const jiraPills = jiraTickets.slice(0, 2).map(t => {
    const tooltip = t.summary || t.key;
    const url = jiraUrlFor(t.key);
    if (url) {
      return `<a class="jira-pill" href="${escapeHtml(url)}" target="_blank" rel="noopener" title="${escapeHtml(tooltip)}" onclick="event.stopPropagation()">${escapeHtml(t.key)}<span class="ext-icon">${ICON.externalLink}</span></a>`;
    }
    return `<span class="jira-pill" title="${escapeHtml(tooltip)}">${escapeHtml(t.key)}</span>`;
  }).join('');
  const moreJira = jiraTickets.length > 2 ? `<span class="jira-pill" title="${escapeHtml(jiraTickets.slice(2).map(t => t.key + (t.summary ? ' — ' + t.summary : '')).join('\n'))}">+${jiraTickets.length - 2}</span>` : '';

  // Effective step count = expanded (block refs resolved) + non-empty
  const expanded = expandSteps(tc.steps).filter(s => (s.action || '').trim() || (s.expected || '').trim());
  const stepCount = expanded.length;
  // Count direct vs from-block steps for tooltip
  const directCount = expanded.filter(s => !s.fromBlock).length;
  const fromBlockCount = stepCount - directCount;
  const stepClass = stepCount === 0 ? 'empty' : (stepCount < 3 ? 'warn' : '');
  const stepTooltip = stepCount === 0
    ? 'Aucune étape — ce cas n\'est pas exécutable'
    : (fromBlockCount > 0
      ? `${stepCount} étape${stepCount > 1 ? 's' : ''} (${directCount} direct${directCount > 1 ? 'es' : 'e'} + ${fromBlockCount} via bloc${fromBlockCount > 1 ? 's' : ''})`
      : `${stepCount} étape${stepCount > 1 ? 's' : ''}`);

  return `
    <div class="testcase-row${tcSelection.has(tc.id) ? ' selected' : ''}" data-tc-row="${tc.id}" title="Cliquer pour voir le cas">
      <input type="checkbox" class="testcase-select" data-tc-select="${tc.id}" ${tcSelection.has(tc.id) ? 'checked' : ''} title="Sélectionner pour l'édition de masse">
      <div class="testcase-status ${tc.ready ? 'ready' : ''}" title="${tc.ready ? 'Prêt' : 'À préparer'}"></div>
      ${crudPill}
      <div class="testcase-title" title="${escapeHtml(tc.title)}">${escapeHtml(opts.titleText || tc.title || '(Sans titre)')}</div>
      <div class="testcase-meta">${casePriorityBadge(tc.id)}${jiraPills}${moreJira}${divisionBadges}${types}${moreTypes}</div>
      <div class="testcase-step-count ${stepClass}" title="${escapeHtml(stepTooltip)}">${ICON.list}<span>${stepCount} étape${stepCount > 1 ? 's' : ''}</span></div>
      <div class="testcase-meta">${tc.estimatedTime ? ICON.clock + ' ' + formatMin(tc.estimatedTime) : ''}</div>
      <div class="testcase-meta">${(tc.automationStatus && tc.automationStatus !== 'manual')
        ? `<span class="badge ${AUTO_STATUS_BADGE[tc.automationStatus]}" title="${escapeHtml(autoStatusMeta(tc.automationStatus).desc)}">${ICON.bot} ${escapeHtml(autoStatusMeta(tc.automationStatus).label)}</span>`
        : ''}</div>
      <div class="testcase-meta">${(tc.screenshots || []).length ? '<span class="badge">' + ICON.image + ' ' + tc.screenshots.length + '</span>' : ''}</div>
      <div class="testcase-actions">
        <button class="btn-icon btn-ghost" data-tc-up="${tc.id}" data-swap="${opts.prevId || ''}" ${opts.prevId ? '' : 'disabled'} title="Monter">↑</button>
        <button class="btn-icon btn-ghost" data-tc-down="${tc.id}" data-swap="${opts.nextId || ''}" ${opts.nextId ? '' : 'disabled'} title="Descendre">↓</button>
        <button class="btn-icon btn-ghost" data-edit-tc="${tc.id}" title="Modifier">${ICON.edit}</button>
        <button class="btn-icon btn-ghost" data-delete-tc="${tc.id}" title="Supprimer">${ICON.trash}</button>
      </div>
    </div>
  `;
}

/* Vue en lecture d'un cas de test : ce qu'il vérifie et comment, sans formulaire.
   ids = les cas affichés dans la liste, pour passer au précédent ou au suivant. */
/* Étapes d'un cas telles qu'on les lit : les blocs sont dépliés et gardent leur nom, la
   numérotation continue. Chaque élément est { blockHead }, { missingBlock } ou
   { step, block, num } ; une étape directe vide est sautée, comme à l'exécution. */
function caseStepList(tc) {
  const out = [];
  (tc.steps || []).forEach(s => {
    if (!s) return;
    if (s.type === 'block') {
      const block = (state.stepBlocks || []).find(b => b.id === s.blockId);
      if (!block) { out.push({ missingBlock: true }); return; }
      out.push({ blockHead: block });
      (block.steps || []).filter(bs => bs && bs.type !== 'block').forEach(bs => out.push({ step: bs, block }));
      return;
    }
    if ((s.action || '').trim() || (s.expected || '').trim()) out.push({ step: s, block: null });
  });
  let n = 0;
  out.forEach(x => { if (x.step) x.num = ++n; });
  return out;
}
/* Tableau des étapes en lecture ('' si aucune). blockNote(block) ajoute une remarque en HTML
   à l'en-tête d'un bloc (facultatif) ; sans remarque, l'en-tête montre le statut
   d'automatisation du bloc s'il n'est pas « Non automatisé ». */
function caseStepsTableHtml(tc, blockNote) {
  const dash = '<span style="color:var(--text-muted);">—</span>';
  const rows = caseStepList(tc).map(x => {
    if (x.missingBlock) return `<tr><td class="tcv-num"></td><td colspan="3" style="color:#8a3a2c;">Bloc supprimé</td></tr>`;
    if (x.blockHead) {
      const note = blockNote ? blockNote(x.blockHead)
        : (blockAutoMeta(x.blockHead).id !== 'manual' ? blockAutoBadgeHtml(x.blockHead) : '');
      return `<tr class="tcv-block-head"><td></td><td colspan="3">${ICON.layers} Bloc « ${escapeHtml(x.blockHead.name)} »${note ? ` <span class="tcv-block-note">${note}</span>` : ''}</td></tr>`;
    }
    const s = x.step;
    return `<tr class="${x.block ? 'tcv-in-block' : ''}">
      <td class="tcv-num">${x.num}</td>
      <td>${renderStepText(s.action) || dash}</td>
      <td>${renderStepText(s.expected) || dash}</td>
      <td class="tcv-shot">${s.requiresScreenshot ? `<span title="Capture d’écran demandée au testeur">${ICON.image}</span>` : ''}</td></tr>`;
  }).join('');
  return rows ? `<table class="tcv-steps"><thead><tr><th>#</th><th>Action</th><th>Résultat attendu</th><th></th></tr></thead><tbody>${rows}</tbody></table>` : '';
}

function openTestCaseView(id, ids) {
  const tc = state.testCases.find(c => c.id === id);
  if (!tc) return;
  const list = (ids || []).filter(x => state.testCases.some(c => c.id === x));
  const pos = list.indexOf(id);
  const label = (arr, xid) => ((arr || []).find(x => x.id === xid) || {});
  const badges = (items, cls) => items.map(t => `<span class="badge ${cls || ''}">${escapeHtml(t)}</span>`).join(' ');
  const envs = (tc.environmentIds || []).map(eid => label(state.environments, eid).title).filter(Boolean);
  const divs = (tc.divisionIds || []).map(did => label(state.businessDivisions, did).name).filter(Boolean);
  const types = (tc.types || []).map(t => label(TEST_TYPES, t).label).filter(Boolean);
  const crud = tc.crud ? label(CRUD_OPS, tc.crud) : null;
  const level = tc.minLevelId ? label(state.testerLevels, tc.minLevelId).name : '';
  const risks = typeof risksForCase === 'function' ? risksForCase(tc.id) : [];
  const auto = autoStatusMeta(tc.automationStatus || 'manual');
  const tickets = (tc.jiraTickets || []).filter(t => t.key).map(t => {
    const url = jiraUrlFor(t.key);
    const txt = escapeHtml(t.key) + (t.summary ? ` <span style="color:var(--text-muted);">${escapeHtml(t.summary)}</span>` : '');
    return url ? `<a class="jira-pill" href="${escapeHtml(url)}" target="_blank" rel="noopener">${txt}<span class="ext-icon">${ICON.externalLink}</span></a>` : `<span class="jira-pill">${txt}</span>`;
  }).join(' ');
  const suites = state.testSuites.filter(s => (s.testCaseIds || []).includes(tc.id));
  const plans = state.testPlans.filter(p => collectPlanCases(migratePlan(p), true).some(c => c.id === tc.id));
  const linked = (tc.linkedCaseIds || []).map(lid => state.testCases.find(c => c.id === lid)).filter(Boolean);
  const field = (name, html) => (html ? `<div class="tcv-field"><div class="tcv-label">${name}</div><div class="tcv-value">${html}</div></div>` : '');
  const stepsHtml = caseStepsTableHtml(tc);

  const body = `
    <div class="tcv-head">
      <div class="tcv-title">${escapeHtml(tc.title || '(Sans titre)')}</div>
      <div class="tcv-badges">
        <span class="badge ${tc.ready ? 'badge-success' : ''}">${tc.ready ? 'Prêt' : 'À préparer'}</span>
        ${casePriorityBadge(tc.id)}
        ${tc.isInterface ? '<span class="badge badge-primary">Interface</span>' : ''}
        ${tc.estimatedTime ? `<span class="badge">${ICON.clock} ${escapeHtml(formatMin(tc.estimatedTime))}</span>` : ''}
      </div>
    </div>
    <div class="tcv-grid">
      ${field('Dossier', escapeHtml(folderOf(tc).name))}
      ${field('Environnements', badges(envs))}
      ${field('Types', badges(types))}
      ${field('Opération', crud ? escapeHtml(crud.label) : '')}
      ${field('Divisions métier', badges(divs, 'badge-accent'))}
      ${field('Niveau requis', escapeHtml(level || ''))}
      ${field('Automatisation', `${escapeHtml(auto.label)} ${autoRefHtml(tc)}`)}
      ${field(escapeHtml(ticketsLabel()), tickets)}
      ${field('Risques', risks.map(r => `<span class="badge ${riskClassMeta(riskClass(r)).badge}" title="${escapeHtml(r.title)}">${escapeHtml(r.code)}</span> ${escapeHtml(r.title)}`).join('<br>'))}
      ${field('Suites', escapeHtml(suites.map(s => s.title).join(' · ')))}
      ${field('Plans', escapeHtml(plans.map(p => p.title).join(' · ')))}
      ${field('Cas liés', linked.map(c => `<a href="#" data-tcv-open="${c.id}">${escapeHtml(c.title)}</a>`).join(' · '))}
    </div>
    <div class="tcv-section">Étapes</div>
    ${stepsHtml || '<p style="color:#8a3a2c;font-size:13px;margin:0;">Aucune étape : ce cas n’est pas encore exécutable.</p>'}
    ${(tc.screenshots || []).length ? `<div class="tcv-section">Captures d’écran</div>
      <div class="tcv-shots">${tc.screenshots.map((s, i) => `<img src="${s.data}" alt="${escapeHtml(s.name || '')}" data-tcv-shot="${i}" title="${escapeHtml(s.name || '')}">`).join('')}</div>` : ''}`;
  const canEdit = !window.QAPerm || QAPerm.can('update', 'testcases');
  openModal(list.length > 1 && pos >= 0 ? `Cas de test · ${pos + 1} sur ${list.length}` : 'Cas de test', body, `
    ${list.length > 1 && pos >= 0 ? `<button class="btn" id="tcv-prev" ${pos > 0 ? '' : 'disabled'}>← Précédent</button><button class="btn" id="tcv-next" ${pos < list.length - 1 ? '' : 'disabled'}>Suivant →</button>` : ''}
    <span style="flex:1;"></span>
    <button class="btn" data-close-modal>Fermer</button>
    ${canEdit ? `<button class="btn btn-primary" id="tcv-edit">${ICON.edit}<span>Modifier</span></button>` : ''}
  `, (b) => {
    document.getElementById('modal').classList.add('modal-wide');
    b.querySelectorAll('[data-tcv-shot]').forEach(img => img.onclick = () => openImageViewer(img.src));
    b.querySelectorAll('[data-tcv-open]').forEach(a => a.onclick = (e) => { e.preventDefault(); openTestCaseView(a.dataset.tcvOpen, list); });
    const prev = document.getElementById('tcv-prev'), next = document.getElementById('tcv-next');
    if (prev) prev.onclick = () => openTestCaseView(list[pos - 1], list);
    if (next) next.onclick = () => openTestCaseView(list[pos + 1], list);
    const edit = document.getElementById('tcv-edit');
    if (edit) edit.onclick = () => openTestCaseModal(tc.id);
  });
}

function openTestCaseModal(id) {
  const tc = id ? JSON.parse(JSON.stringify(state.testCases.find(c => c.id === id))) : {
    id: uid(),
    title: '',
    environmentIds: [],
    isInterface: false,
    steps: [{ type: 'step', action: '', expected: '', requiresScreenshot: false }],
    screenshots: [],
    automated: false,
    toAutomate: false,
    automationStatus: 'manual',
    automationRef: '',
    maintenanceLog: [],
    estimatedTime: '',
    ready: false,
    types: [],
    crud: null,
    minLevelId: null,
    divisionIds: [],
    jiraTickets: [],
    linkedCaseIds: [],
  };
  if (!Array.isArray(tc.linkedCaseIds)) tc.linkedCaseIds = [];

  openModal(id ? 'Modifier le cas de test' : 'Nouveau cas de test', `
    <div class="form-group">
      <label class="field-label">Titre <span class="required">*</span></label>
      <input type="text" id="tc-title" value="${escapeHtml(tc.title)}" placeholder="Ex. Connexion utilisateur valide">
    </div>

    <div class="form-row form-row-3">
      <div class="form-group">
        <label class="field-label">Temps estimé <span class="hint">en minutes (optionnel)</span></label>
        <input type="number" id="tc-time" min="0" value="${tc.estimatedTime || ''}" placeholder="30">
      </div>
      <div class="form-group">
        <label class="field-label">Opération CRUD <span class="hint">classification métier (optionnel)</span></label>
        <select id="tc-crud">
          <option value="">— Aucune —</option>
          ${CRUD_OPS.map(op => `<option value="${op.id}" ${tc.crud === op.id ? 'selected' : ''} title="${escapeHtml(op.desc)}">${op.short} — ${escapeHtml(op.label)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="field-label">Niveau requis <span class="hint">${(state.testerLevels || []).length === 0 ? 'pas de niveau défini' : 'aucun = tous niveaux'}</span></label>
        <select id="tc-minlevel" ${(state.testerLevels || []).length === 0 ? 'disabled' : ''}>
          <option value="">— Aucun —</option>
          ${sortedLevels().map(l => `<option value="${l.id}" ${tc.minLevelId === l.id ? 'selected' : ''}>${escapeHtml(l.name)}</option>`).join('')}
        </select>
      </div>
    </div>

    <div class="form-group">
      <label class="field-label">Divisions métier <span class="hint">${(state.businessDivisions || []).length === 0 ? 'pas de division définie' : 'multi-sélection · domaines concernés'}</span></label>
      ${(state.businessDivisions || []).length === 0
        ? '<p style="font-size:12.5px;color:var(--text-muted);margin:0;">Aucune division définie. Allez dans l\'onglet Testeurs pour en créer.</p>'
        : `<div class="check-group" id="tc-divisions">
            ${(state.businessDivisions || []).map(d => `
              <label class="check-pill ${(tc.divisionIds || []).includes(d.id) ? 'checked' : ''}">
                <input type="checkbox" value="${d.id}" ${(tc.divisionIds || []).includes(d.id) ? 'checked' : ''}>
                <span>${escapeHtml(d.name)}</span>
              </label>
            `).join('')}
          </div>`}
    </div>

    <div class="form-group">
      <label class="field-label">${escapeHtml(ticketsLabel())} <span class="hint">tickets liés (user story, bug, change). Le lien vient de l'outil des exigences (Outils reliés).</span></label>
      <div class="jira-list" id="tc-jira-list"></div>
      <button type="button" class="btn btn-sm" id="tc-add-jira" style="margin-top:8px;align-self:flex-start;">${ICON.plus}<span>Ajouter un ticket</span></button>
    </div>

    <div class="form-group">
      <label class="field-label">Cas liés <span class="hint">cas équivalents pour d'autres groupes — dédupliqués en plan, signalés « Coopératif »</span></label>
      ${state.testCases.filter(c => c.id !== tc.id).length === 0
        ? '<p style="font-size:12.5px;color:var(--text-muted);margin:0;">Aucun autre cas disponible pour lier.</p>'
        : `<div class="picker-filter">
            <input type="text" id="tc-linked-search" placeholder="Rechercher un cas à lier…">
            <select id="tc-linked-only">
              <option value="">Tous les cas</option>
              <option value="linked">Uniquement liés</option>
              <option value="unlinked">Non liés</option>
            </select>
            <button type="button" class="btn btn-sm" id="tc-linked-clear" title="Effacer">${ICON.close}</button>
          </div>
          <div class="picker" id="tc-linked" style="max-height:200px;">
            ${state.testCases.filter(c => c.id !== tc.id).map(c => {
              const f = folderOf(c);
              const divs = (c.divisionIds || []).map(did => (state.businessDivisions || []).find(d => d.id === did)).filter(Boolean).map(d => d.name).join(', ');
              const meta = [f.name, divs].filter(Boolean).join(' · ');
              return `
                <label class="picker-item" data-linked-id="${c.id}" data-title="${escapeHtml((c.title || '').toLowerCase())}">
                  <input type="checkbox" value="${c.id}" ${(tc.linkedCaseIds || []).includes(c.id) ? 'checked' : ''}>
                  <span>${escapeHtml(c.title || '(sans titre)')}</span>
                  <span class="meta">${escapeHtml(meta)}</span>
                </label>
              `;
            }).join('')}
          </div>
          <div class="picker-count" id="tc-linked-count"></div>`}
    </div>

    <div class="form-group">
      <label class="field-label">État</label>
      <div style="display:flex;gap:24px;align-items:center;flex-wrap:wrap;">
        <label class="switch">
          <input type="checkbox" id="tc-ready" ${tc.ready ? 'checked' : ''}>
          <span class="switch-track"></span>
          <span style="font-size:13px;">Prêt</span>
        </label>
        <label style="display:flex;gap:8px;align-items:center;font-size:13px;">Automatisation
          <select id="tc-auto-status">${AUTOMATION_STATUSES.map(st => `<option value="${st.id}" ${(tc.automationStatus || 'manual') === st.id ? 'selected' : ''}>${escapeHtml(st.label)}</option>`).join('')}</select>
        </label>
        <input type="text" id="tc-auto-ref" value="${escapeHtml(tc.automationRef || '')}" placeholder="Référence dans ${escapeHtml(toolName('automation') || 'l’outil d’automatisation')}" style="flex:1;min-width:180px;">
      </div>
      <div id="tc-auto-hint" style="font-size:11.5px;color:var(--text-muted);margin-top:6px;min-height:14px;"></div>
    </div>

    <div class="form-group">
      <label class="field-label">Environnements <span class="required">*</span> <span class="hint">2+ → Transverse</span></label>
      ${state.environments.length === 0 ?
        '<p style="font-size:12.5px;color:var(--text-muted);margin:0;">Aucun environnement défini. Allez dans l\'onglet Environnements pour en créer.</p>' :
        `<div class="check-group" id="tc-envs">
          ${state.environments.map(e => `
            <label class="check-pill ${tc.environmentIds.includes(e.id) ? 'checked' : ''}">
              <input type="checkbox" value="${e.id}" ${tc.environmentIds.includes(e.id) ? 'checked' : ''}>
              <span>${escapeHtml(e.title)}</span>
            </label>
          `).join('')}
        </div>`}
      <label class="switch" style="margin-top:8px;">
        <input type="checkbox" id="tc-interface" ${tc.isInterface ? 'checked' : ''}>
        <span class="switch-track"></span>
        <span style="font-size:13px;">Test d'interface (communication entre systèmes) → dossier Interfaces</span>
      </label>
      <label class="switch" style="margin-top:6px;" data-tip="Crée un cas distinct pour chaque environnement sélectionné, au lieu d'un seul cas transverse. Chaque copie hérite des étapes, captures, types et temps estimé. Le titre est suffixé du nom de l'environnement.">
        <input type="checkbox" id="tc-duplicate">
        <span class="switch-track"></span>
        <span style="font-size:13px;">Dupliquer en cas séparés <span class="hint">1 cas par environnement, au lieu de transverse</span></span>
      </label>
      <div id="tc-duplicate-hint" style="font-size:12px;color:var(--text-muted);margin-top:6px;min-height:16px;"></div>
    </div>

    <div class="form-group">
      <label class="field-label">Type de test <span class="hint">multi-sélection · survol pour la définition</span></label>
      <div class="check-group" id="tc-types">
        ${TEST_TYPES.map(t => `
          <label class="check-pill ${(tc.types || []).includes(t.id) ? 'checked' : ''}" data-tip="${escapeHtml(t.desc)}">
            <input type="checkbox" value="${t.id}" ${(tc.types || []).includes(t.id) ? 'checked' : ''}>
            <span>${t.label}</span>
          </label>
        `).join('')}
      </div>
    </div>

    <div class="form-group">
      <label class="field-label">Étapes</label>
      <div id="tc-var-toolbox"></div>
      <div class="steps-editor" id="tc-steps"></div>
      <div style="display:flex;gap:6px;margin-top:8px;">
        <button type="button" class="btn btn-sm" id="tc-add-step">${ICON.plus}<span>Ajouter une étape</span></button>
        <button type="button" class="btn btn-sm" id="tc-add-block">${ICON.layers}<span>Insérer un bloc</span></button>
      </div>
    </div>

    <div class="form-group">
      <label class="field-label">Captures d'écran <span class="hint">stockées localement, redimensionnées</span></label>
      <input type="file" id="tc-shot-input" accept="image/*" multiple style="display:none;">
      <div class="screenshots-grid" id="tc-shots"></div>
    </div>
  `, `
    <button class="btn" data-close-modal>Annuler</button>
    <button class="btn btn-primary" id="tc-save">Enregistrer</button>
  `, (body) => {
    // Variable toolbox + steps with contenteditable rich editing
    let lastFocusedEditable = null;

    function refreshVarToolbox() {
      const tb = body.querySelector('#tc-var-toolbox');
      tb.innerHTML = renderVarToolboxHtml();
      tb.querySelectorAll('[data-insert-var]').forEach(btn => {
        btn.onclick = () => {
          if (!lastFocusedEditable) {
            toast('Cliquez d\'abord dans une étape pour positionner le curseur');
            return;
          }
          const ref = btn.dataset.insertVar;
          const [tableId, columnId] = ref.split('.');
          insertVarPill(lastFocusedEditable, tableId, columnId);
        };
      });
    }
    refreshVarToolbox();

    // Steps
    function renderSteps() {
      const c = body.querySelector('#tc-steps');
      const total = tc.steps.length;
      c.innerHTML = tc.steps.map((s, i) => {
        const upDisabled = i === 0 ? 'disabled' : '';
        const downDisabled = i === total - 1 ? 'disabled' : '';
        const reorderBtns = `
          <button type="button" class="btn-icon btn-ghost" data-step-up="${i}" ${upDisabled} title="Monter">↑</button>
          <button type="button" class="btn-icon btn-ghost" data-step-down="${i}" ${downDisabled} title="Descendre">↓</button>
        `;
        if (s.type === 'block') {
          const block = (state.stepBlocks || []).find(b => b.id === s.blockId);
          const stepCount = block ? (block.steps || []).length : 0;
          const label = block ? block.name : '(bloc supprimé)';
          const auto = block ? blockAutoMeta(block) : null;
          const subtitle = (block && stepCount > 0
            ? stepCount + ' étape' + (stepCount > 1 ? 's' : '') + ' · expansée' + (stepCount > 1 ? 's' : '') + ' à l\'exécution'
            : (block ? 'Aucune étape dans ce bloc' : 'Ce bloc n\'existe plus'))
            + (auto && auto.id !== 'manual' ? ' · bloc ' + auto.label.toLowerCase() : '');
          return `
            <div class="step-row block-ref-row${block ? '' : ' missing'}">
              <div class="step-num">${i + 1}</div>
              <div class="block-ref-body">
                <div class="block-ref-name">${ICON.layers}<span>${escapeHtml(label)}</span></div>
                <div class="block-ref-sub">${escapeHtml(subtitle)}</div>
              </div>
              <div class="step-actions">
                ${reorderBtns}
                <button type="button" class="btn-icon btn-ghost" data-step-remove="${i}" title="Retirer">${ICON.close}</button>
              </div>
            </div>
          `;
        }
        return `
          <div class="step-row">
            <div class="step-num">${i + 1}</div>
            <div class="step-rich" contenteditable="true" data-step-action="${i}" data-placeholder="Action">${renderEditableContent(s.action || '')}</div>
            <div class="step-rich" contenteditable="true" data-step-expected="${i}" data-placeholder="Résultat attendu">${renderEditableContent(s.expected || '')}</div>
            <div class="step-actions">
              <button type="button" class="step-shot-toggle ${s.requiresScreenshot ? 'active' : ''}" data-step-shot="${i}" data-tip="Demander une capture d'écran au testeur sur cette étape lors de l'exécution" title="Capture requise">${ICON.image}</button>
              ${reorderBtns}
              <button type="button" class="btn-icon btn-ghost" data-step-remove="${i}" title="Retirer">${ICON.close}</button>
            </div>
          </div>
        `;
      }).join('');

      // Bind contenteditable inputs (action and expected)
      c.querySelectorAll('[data-step-action], [data-step-expected]').forEach(el => {
        const isAction = 'stepAction' in el.dataset;
        const idx = +(isAction ? el.dataset.stepAction : el.dataset.stepExpected);
        const key = isAction ? 'action' : 'expected';
        el.addEventListener('focus', () => { lastFocusedEditable = el; });
        el.addEventListener('mouseup', () => { lastFocusedEditable = el; });
        el.addEventListener('keyup', () => { lastFocusedEditable = el; });
        el.addEventListener('input', () => {
          tc.steps[idx][key] = serializeEditable(el);
        });
        el.addEventListener('paste', (e) => {
          e.preventDefault();
          const text = (e.clipboardData || window.clipboardData).getData('text/plain');
          document.execCommand('insertText', false, text);
        });
      });

      c.querySelectorAll('[data-step-shot]').forEach(b => b.onclick = () => {
        const i = +b.dataset.stepShot;
        tc.steps[i].requiresScreenshot = !tc.steps[i].requiresScreenshot;
        b.classList.toggle('active', tc.steps[i].requiresScreenshot);
      });
      c.querySelectorAll('[data-step-up]').forEach(b => b.onclick = () => {
        const i = +b.dataset.stepUp;
        if (i > 0) {
          [tc.steps[i - 1], tc.steps[i]] = [tc.steps[i], tc.steps[i - 1]];
          lastFocusedEditable = null;
          renderSteps();
        }
      });
      c.querySelectorAll('[data-step-down]').forEach(b => b.onclick = () => {
        const i = +b.dataset.stepDown;
        if (i < tc.steps.length - 1) {
          [tc.steps[i + 1], tc.steps[i]] = [tc.steps[i], tc.steps[i + 1]];
          lastFocusedEditable = null;
          renderSteps();
        }
      });
      c.querySelectorAll('[data-step-remove]').forEach(b => b.onclick = () => {
        tc.steps.splice(+b.dataset.stepRemove, 1);
        if (tc.steps.length === 0) tc.steps.push({ type: 'step', action: '', expected: '', requiresScreenshot: false });
        lastFocusedEditable = null;
        renderSteps();
      });
    }
    renderSteps();
    body.querySelector('#tc-add-step').onclick = () => {
      tc.steps.push({ type: 'step', action: '', expected: '', requiresScreenshot: false });
      renderSteps();
    };
    body.querySelector('#tc-add-block').onclick = (e) => {
      e.stopPropagation();
      showBlockPicker(e.currentTarget, (blockId) => {
        tc.steps.push({ type: 'block', blockId });
        renderSteps();
      });
    };

    // Pills toggle (envs + types) + live duplicate hint
    function updateDuplicateHint() {
      const dup = body.querySelector('#tc-duplicate').checked;
      const selectedEnvs = Array.from(body.querySelectorAll('#tc-envs input:checked'));
      const hint = body.querySelector('#tc-duplicate-hint');
      if (!dup) { hint.textContent = ''; return; }
      if (selectedEnvs.length < 2) {
        hint.textContent = 'Sélectionne au moins 2 environnements pour activer la duplication.';
        hint.style.color = 'var(--text-muted)';
        return;
      }
      const names = selectedEnvs.map(i => {
        const e = state.environments.find(x => x.id === i.value);
        return e ? e.title : '';
      }).filter(Boolean);
      hint.textContent = `→ Créera ${names.length} cas indépendants : ${names.map(n => '« ' + n + ' »').join(', ')}`;
      hint.style.color = 'var(--accent)';
    }
    body.querySelectorAll('.check-pill').forEach(pill => {
      pill.addEventListener('click', (ev) => {
        ev.preventDefault();
        const cb = pill.querySelector('input');
        cb.checked = !cb.checked;
        pill.classList.toggle('checked', cb.checked);
        updateDuplicateHint();
      });
    });
    body.querySelector('#tc-duplicate').addEventListener('change', updateDuplicateHint);
    updateDuplicateHint();

    // Statut d'automatisation (S7) : sa signification s'affiche sous le choix
    const autoStatusEl = body.querySelector('#tc-auto-status');
    const autoHint = body.querySelector('#tc-auto-hint');
    const updateAutoHint = () => { autoHint.textContent = autoStatusMeta(autoStatusEl.value).desc; };
    autoStatusEl.addEventListener('change', updateAutoHint);
    updateAutoHint();

    // Jira tickets (with reorder)
    if (!Array.isArray(tc.jiraTickets)) tc.jiraTickets = [];
    function renderJira() {
      const c = body.querySelector('#tc-jira-list');
      const total = tc.jiraTickets.length;
      if (total === 0) {
        c.innerHTML = '<div style="font-size:12.5px;color:var(--text-muted);font-style:italic;padding:6px 0;">Aucun ticket lié. Cliquez sur « Ajouter un ticket » pour en lier un.</div>';
        return;
      }
      c.innerHTML = tc.jiraTickets.map((t, i) => `
        <div class="jira-row">
          <div class="jira-num">${i + 1}</div>
          <input type="text" class="jira-key" data-jira-key="${i}" value="${escapeHtml(t.key || '')}" placeholder="ABC-1234">
          <input type="text" data-jira-summary="${i}" value="${escapeHtml(t.summary || '')}" placeholder="Description courte">
          <div class="jira-actions">
            <button type="button" class="btn-icon btn-ghost" data-jira-up="${i}" ${i === 0 ? 'disabled' : ''} title="Monter">↑</button>
            <button type="button" class="btn-icon btn-ghost" data-jira-down="${i}" ${i === total - 1 ? 'disabled' : ''} title="Descendre">↓</button>
            <button type="button" class="btn-icon btn-ghost" data-jira-remove="${i}" title="Retirer">${ICON.close}</button>
          </div>
        </div>
      `).join('');

      c.querySelectorAll('[data-jira-key]').forEach(el => {
        el.addEventListener('input', e => {
          tc.jiraTickets[+el.dataset.jiraKey].key = e.target.value;
        });
      });
      c.querySelectorAll('[data-jira-summary]').forEach(el => {
        el.addEventListener('input', e => {
          tc.jiraTickets[+el.dataset.jiraSummary].summary = e.target.value;
        });
      });
      c.querySelectorAll('[data-jira-up]').forEach(b => b.onclick = () => {
        const i = +b.dataset.jiraUp;
        if (i > 0) {
          [tc.jiraTickets[i - 1], tc.jiraTickets[i]] = [tc.jiraTickets[i], tc.jiraTickets[i - 1]];
          renderJira();
        }
      });
      c.querySelectorAll('[data-jira-down]').forEach(b => b.onclick = () => {
        const i = +b.dataset.jiraDown;
        if (i < tc.jiraTickets.length - 1) {
          [tc.jiraTickets[i + 1], tc.jiraTickets[i]] = [tc.jiraTickets[i], tc.jiraTickets[i + 1]];
          renderJira();
        }
      });
      c.querySelectorAll('[data-jira-remove]').forEach(b => b.onclick = () => {
        tc.jiraTickets.splice(+b.dataset.jiraRemove, 1);
        renderJira();
      });
    }
    renderJira();
    body.querySelector('#tc-add-jira').onclick = () => {
      tc.jiraTickets.push({ key: '', summary: '', url: '' });
      renderJira();
      // Focus the new row's key input
      setTimeout(() => {
        const rows = body.querySelectorAll('[data-jira-key]');
        if (rows.length > 0) rows[rows.length - 1].focus();
      }, 0);
    };

    // Linked cases picker
    const linkedPicker = body.querySelector('#tc-linked');
    if (linkedPicker) {
      const lSearch = body.querySelector('#tc-linked-search');
      const lOnly = body.querySelector('#tc-linked-only');
      const lClear = body.querySelector('#tc-linked-clear');
      const lCount = body.querySelector('#tc-linked-count');
      const applyLinkedFilter = () => {
        const term = (lSearch?.value || '').toLowerCase().trim();
        const only = lOnly?.value || '';
        let visible = 0;
        linkedPicker.querySelectorAll('.picker-item').forEach(item => {
          const title = item.dataset.title || '';
          const checked = item.querySelector('input').checked;
          let show = true;
          if (term && !title.includes(term)) show = false;
          if (only === 'linked' && !checked) show = false;
          if (only === 'unlinked' && checked) show = false;
          item.style.display = show ? '' : 'none';
          if (show) visible++;
        });
        const totalChecked = linkedPicker.querySelectorAll('input:checked').length;
        if (lCount) lCount.innerHTML = `<span>${totalChecked} cas lié${totalChecked > 1 ? 's' : ''}</span><span>${visible} affiché${visible > 1 ? 's' : ''}</span>`;
      };
      if (lSearch) lSearch.addEventListener('input', applyLinkedFilter);
      if (lOnly) lOnly.addEventListener('change', applyLinkedFilter);
      if (lClear) lClear.onclick = () => {
        if (lSearch) lSearch.value = '';
        if (lOnly) lOnly.value = '';
        applyLinkedFilter();
      };
      linkedPicker.querySelectorAll('input[type="checkbox"]').forEach(cb => cb.addEventListener('change', applyLinkedFilter));
      applyLinkedFilter();
    }

    // Screenshots
    function renderShots() {
      const c = body.querySelector('#tc-shots');
      c.innerHTML = tc.screenshots.map((s, i) => `
        <div class="screenshot-thumb">
          <img src="${s.data}" alt="" data-shot-view="${i}">
          <button class="screenshot-remove" data-shot-remove="${i}" title="Retirer">${ICON.close}</button>
        </div>
      `).join('') + `
        <button type="button" class="screenshot-add" id="tc-shot-add">
          ${ICON.image}
          <span>Ajouter</span>
        </button>
      `;
      c.querySelectorAll('[data-shot-view]').forEach(img => img.onclick = () => openImageViewer(tc.screenshots[+img.dataset.shotView].data));
      c.querySelectorAll('[data-shot-remove]').forEach(b => b.onclick = (e) => { e.stopPropagation(); tc.screenshots.splice(+b.dataset.shotRemove, 1); renderShots(); });
      c.querySelector('#tc-shot-add').onclick = () => body.querySelector('#tc-shot-input').click();
    }
    renderShots();
    body.querySelector('#tc-shot-input').onchange = async (e) => {
      const files = Array.from(e.target.files);
      for (const file of files) {
        try {
          const data = await compressImage(file);
          tc.screenshots.push({ name: file.name, data });
        } catch (err) { toast('Image illisible: ' + file.name); }
      }
      renderShots();
      e.target.value = '';
    };

    // Save
    body.parentElement.querySelector('#tc-save').onclick = () => {
      tc.title = body.querySelector('#tc-title').value.trim();
      if (!tc.title) { toast('Le titre est requis'); return; }
      tc.estimatedTime = body.querySelector('#tc-time').value ? Number(body.querySelector('#tc-time').value) : '';
      tc.ready = body.querySelector('#tc-ready').checked;
      setAutomationStatus(tc, body.querySelector('#tc-auto-status').value);
      tc.automationRef = body.querySelector('#tc-auto-ref').value.trim();
      tc.isInterface = body.querySelector('#tc-interface').checked;
      tc.environmentIds = Array.from(body.querySelectorAll('#tc-envs input:checked')).map(i => i.value);
      tc.types = Array.from(body.querySelectorAll('#tc-types input:checked')).map(i => i.value);
      tc.crud = body.querySelector('#tc-crud').value || null;
      tc.minLevelId = body.querySelector('#tc-minlevel').value || null;
      tc.divisionIds = Array.from(body.querySelectorAll('#tc-divisions input:checked')).map(i => i.value);
      tc.jiraTickets = (tc.jiraTickets || [])
        .map(t => ({
          key: (t.key || '').trim().toUpperCase(),
          summary: (t.summary || '').trim()
        }))
        .filter(t => t.key || t.summary);
      const linkedPickerEl = body.querySelector('#tc-linked');
      tc.linkedCaseIds = linkedPickerEl
        ? Array.from(linkedPickerEl.querySelectorAll('input:checked')).map(i => i.value).filter(v => v !== tc.id)
        : (tc.linkedCaseIds || []).filter(v => v !== tc.id);
      tc.steps = tc.steps.filter(s => s.type === 'block' || (s.action || '').trim() || (s.expected || '').trim());
      tc.steps.forEach(s => { if (!s.type) s.type = 'step'; });
      if (tc.steps.length === 0) tc.steps = [{ action: '', expected: '' }];

      // Sync reciprocal links: every linked case must list this case too,
      // and any case previously linked but now unchecked must drop this id.
      const newLinks = new Set(tc.linkedCaseIds || []);
      state.testCases.forEach(other => {
        if (other.id === tc.id) return;
        if (!Array.isArray(other.linkedCaseIds)) other.linkedCaseIds = [];
        const has = other.linkedCaseIds.includes(tc.id);
        if (newLinks.has(other.id) && !has) other.linkedCaseIds.push(tc.id);
        else if (!newLinks.has(other.id) && has) other.linkedCaseIds = other.linkedCaseIds.filter(x => x !== tc.id);
      });

      const duplicate = body.querySelector('#tc-duplicate').checked;
      const maxOrder = state.testCases.reduce((m, c) => Math.max(m, c.sortOrder || 0), 0);

      if (duplicate && tc.environmentIds.length >= 2) {
        // Build N independent cases, one per environment
        const baseTitle = tc.title;
        const envIds = tc.environmentIds.slice();
        const copies = envIds.map((envId, i) => {
          const env = state.environments.find(e => e.id === envId);
          const copy = JSON.parse(JSON.stringify(tc));
          copy.environmentIds = [envId];
          copy.title = `${baseTitle} — ${env ? env.title : 'Env'}`;
          // Reuse original id for the first copy when editing, so suites/plans linkage stays intact
          copy.id = (i === 0 && id) ? id : uid();
          if (i > 0 || typeof copy.sortOrder !== 'number') copy.sortOrder = maxOrder + i + 1;
          return copy;
        });
        if (id) {
          const idx = state.testCases.findIndex(c => c.id === id);
          state.testCases[idx] = copies[0];
          state.testCases.push(...copies.slice(1));
        } else {
          state.testCases.push(...copies);
        }
        save();
        closeModal();
        switchTab('testcases');
        toast(`${copies.length} cas créés (un par environnement)`);
      } else {
        if (id) {
          const idx = state.testCases.findIndex(c => c.id === id);
          state.testCases[idx] = tc;
        } else {
          if (typeof tc.sortOrder !== 'number') tc.sortOrder = maxOrder + 1;
          state.testCases.push(tc);
        }
        save();
        closeModal();
        switchTab('testcases');
        toast(id ? 'Cas modifié' : 'Cas créé');
      }
    };
  });
}

/* ===== Image compression ===== */
function compressImage(file, maxW = 1200, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();
    reader.onload = (ev) => { img.src = ev.target.result; };
    reader.onerror = () => reject();
    img.onload = () => {
      const ratio = Math.min(1, maxW / img.width);
      const w = Math.round(img.width * ratio);
      const h = Math.round(img.height * ratio);
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => reject();
    reader.readAsDataURL(file);
  });
}

/* =====================================================================
   SUITES DE TESTS
   ===================================================================== */
function renderTestSuites(view) {
  const suites = state.testSuites;

  // Group by derived folder
  const groups = {};
  suites.forEach(s => {
    const meta = suiteMetadata(s);
    const fId = meta.folder.id;
    if (!groups[fId]) groups[fId] = { folder: meta.folder, items: [] };
    groups[fId].items.push({ suite: s, meta });
  });
  const sortedGroups = Object.values(groups).sort((a, b) => {
    // Empty last, transverse before envs, envs alpha
    if (a.folder.id === '__empty' && b.folder.id !== '__empty') return 1;
    if (b.folder.id === '__empty' && a.folder.id !== '__empty') return -1;
    if (a.folder.kind === 'transverse' && b.folder.kind === 'env') return -1;
    if (b.folder.kind === 'transverse' && a.folder.kind === 'env') return 1;
    return a.folder.name.localeCompare(b.folder.name);
  });

  view.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Suites de tests</h1>
        <div class="subtitle">Catégorisation et environnement dérivés des cas. Glisser pour ordonner l'exécution.</div>
      </div>
      <div class="actions">
        <button class="btn" id="ai-suites" title="Faire créer ou modifier les suites par une IA, qui reçoit tous les cas de test">Assistance IA</button>
        <button class="btn btn-primary" id="add-suite" data-perm="testsuites:create">${ICON.plus}<span>Nouvelle suite</span></button>
      </div>
    </div>

    ${suites.length === 0 ? emptyState('Aucune suite', 'Créez votre première suite en sélectionnant un ensemble de cas de tests, dans l\'ordre d\'exécution souhaité.') :
      sortedGroups.map(g => `
        <div class="folder-section">
          <div class="folder-header ${g.folder.kind}">
            ${ICON.folder}
            <span>${escapeHtml(g.folder.name)}</span>
            <span class="count">${g.items.length}</span>
          </div>
          <div class="card-grid">
            ${g.items.map(({ suite, meta }) => `
              <div class="card">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                  <h3 style="font-size:15px;flex:1;">${escapeHtml(suiteDisplayTitle(suite))}</h3>
                  <div style="display:flex;gap:2px;flex-shrink:0;">
                    <button class="btn-icon btn-ghost" data-checklist-suite="${suite.id}" title="Générer une checklist testeur">${ICON.checklist}</button>
                    <button class="btn-icon btn-ghost" data-edit-suite="${suite.id}" title="Modifier">${ICON.edit}</button>
                    <button class="btn-icon btn-ghost" data-delete-suite="${suite.id}" title="Supprimer">${ICON.trash}</button>
                  </div>
                </div>
                <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap;">
                  <span class="badge">${meta.cases.length} cas</span>
                  <span class="badge badge-success">${meta.ready} prêts</span>
                  ${meta.automated ? `<span class="badge badge-accent">${meta.automated} auto</span>` : ''}
                  ${meta.time ? `<span class="badge">${formatMin(meta.time)}</span>` : ''}
                  ${(() => {
                    const divs = (suite.divisionIds || []).map(did => (state.businessDivisions || []).find(d => d.id === did)).filter(Boolean);
                    return divs.map(d => `<span class="badge badge-accent">${ICON.briefcase} ${escapeHtml(d.name)}</span>`).join('');
                  })()}
                  ${meta.types.slice(0, 3).map(t => {
                    const lbl = (TEST_TYPES.find(x => x.id === t) || {}).label || t;
                    return `<span class="badge">${escapeHtml(lbl)}</span>`;
                  }).join('')}
                  ${meta.types.length > 3 ? `<span class="badge">+${meta.types.length - 3}</span>` : ''}
                </div>
                ${meta.cases.length > 0 ? `
                  <ol style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);font-size:12.5px;color:var(--text-soft);">
                    ${meta.cases.slice(0, 5).map((c, i) => `<li style="padding:3px 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><span style="color:var(--text-muted);margin-right:6px;">${i + 1}.</span>${escapeHtml(c.title)}</li>`).join('')}
                    ${meta.cases.length > 5 ? `<li style="padding:3px 0;color:var(--text-muted);">+ ${meta.cases.length - 5} autres</li>` : ''}
                  </ol>` : ''}
                ${renderLevelBreakdown(meta.cases)}
                ${renderDataTablesUsed(meta.cases)}
              </div>
            `).join('')}
          </div>
        </div>
      `).join('')
    }
  `;

  document.getElementById('add-suite').onclick = () => openTestSuiteModal();
  document.getElementById('ai-suites').onclick = () => openAiExchangeModal('suites');
  view.querySelectorAll('[data-checklist-suite]').forEach(b => b.onclick = () => openChecklistModal('suite', b.dataset.checklistSuite));
  view.querySelectorAll('[data-edit-suite]').forEach(b => b.onclick = () => openTestSuiteModal(b.dataset.editSuite));
  view.querySelectorAll('[data-delete-suite]').forEach(b => b.onclick = () => {
    const id = b.dataset.deleteSuite;
    confirmDialog('Supprimer cette suite ?', () => {
      try {
        const before = state.testSuites.length;
        state.testSuites = state.testSuites.filter(s => s.id !== id);
        state.testPlans.forEach(p => {
          p.items = (p.items || []).filter(it => !(it.type === 'suite' && it.id === id));
        });
        if (state.testSuites.length === before) {
          console.warn('Suite delete: no suite matched id', id);
          toast('Suite introuvable');
          return;
        }
        // Re-render BEFORE save so the user sees the change immediately even if save is slow.
        renderTestSuites(view);
        toast('Suite supprimée');
        save().catch(e => {
          console.error('Save after suite delete failed', e);
          toast('Erreur de sauvegarde — rechargez la page');
        });
      } catch (e) {
        console.error('Suite delete failed', e);
        toast('Erreur : ' + (e.message || 'suppression échouée'));
      }
    });
  });
}

function openTestSuiteModal(id) {
  const suite = id ? JSON.parse(JSON.stringify(state.testSuites.find(s => s.id === id))) : { id: uid(), title: '', testCaseIds: [] };
  let selectedIds = [...(suite.testCaseIds || [])];
  let dragId = null;

  function renderLists(body) {
    const selectedList = body.querySelector('#suite-selected');
    const availableList = body.querySelector('#suite-available');

    // Selected (in order)
    const selectedCases = selectedIds
      .map(cid => state.testCases.find(c => c.id === cid))
      .filter(Boolean);
    if (selectedCases.length === 0) {
      selectedList.innerHTML = '<li class="ordered-empty">Aucun cas sélectionné. Choisissez-en dans la liste ci-dessous.</li>';
    } else {
      selectedList.innerHTML = selectedCases.map((c, i) => {
        const f = folderOf(c);
        return `
          <li class="ordered-item" draggable="true" data-id="${c.id}">
            <span class="drag-handle" title="Glisser pour réordonner">⋮⋮</span>
            <span class="order-num">${i + 1}</span>
            <span class="item-title" title="${escapeHtml(c.title)}">${escapeHtml(c.title)}</span>
            <span class="item-meta">${escapeHtml(f.name)}</span>
            <div class="item-actions">
              <button data-move-up="${c.id}" ${i === 0 ? 'disabled' : ''} title="Monter">↑</button>
              <button data-move-down="${c.id}" ${i === selectedCases.length - 1 ? 'disabled' : ''} title="Descendre">↓</button>
              <button data-remove="${c.id}" title="Retirer">×</button>
            </div>
          </li>
        `;
      }).join('');
    }

    // Available (unselected, with optional filtering)
    const pfSearch = (body.querySelector('#suite-pf-search') || {}).value || '';
    const pfEnv = (body.querySelector('#suite-pf-env') || {}).value || '';
    const pfDivisionEl = body.querySelector('#suite-pf-division');
    const pfDivision = pfDivisionEl ? pfDivisionEl.value : '';
    const searchLower = pfSearch.toLowerCase();
    let availableCases = state.testCases.filter(c => !selectedIds.includes(c.id));
    const totalAvailable = availableCases.length;
    if (pfSearch) availableCases = availableCases.filter(c => (c.title || '').toLowerCase().includes(searchLower));
    if (pfEnv === '__transverse') availableCases = availableCases.filter(c => c.environmentIds.length >= 2 && !c.isInterface);
    else if (pfEnv === '__interfaces') availableCases = availableCases.filter(c => c.isInterface);
    else if (pfEnv) availableCases = availableCases.filter(c => c.environmentIds.includes(pfEnv));
    if (pfDivision === '__none') availableCases = availableCases.filter(c => (c.divisionIds || []).length === 0);
    else if (pfDivision) availableCases = availableCases.filter(c => (c.divisionIds || []).includes(pfDivision));

    if (state.testCases.length === 0) {
      availableList.innerHTML = '<div class="picker-empty">Aucun cas de test. Créez-en d\'abord dans l\'onglet Cas de tests.</div>';
    } else if (totalAvailable === 0) {
      availableList.innerHTML = '<div class="picker-empty">Tous les cas existants sont déjà inclus.</div>';
    } else if (availableCases.length === 0) {
      availableList.innerHTML = '<div class="picker-empty">Aucun cas ne correspond aux filtres.</div>';
    } else {
      availableList.innerHTML = availableCases.map(c => {
        const f = folderOf(c);
        return `
          <label class="picker-item">
            <input type="checkbox" data-add="${c.id}">
            <span>${escapeHtml(c.title)}</span>
            <span class="meta">${escapeHtml(f.name)}${c.ready ? ' · prêt' : ''}</span>
          </label>
        `;
      }).join('');
    }
    // Update counter
    const cntEl = body.querySelector('#suite-pf-count');
    if (cntEl) {
      const isFiltered = pfSearch || pfEnv || pfDivision;
      cntEl.textContent = isFiltered
        ? `${availableCases.length} / ${totalAvailable} cas affichés`
        : (totalAvailable > 0 ? `${totalAvailable} cas disponibles` : '');
    }

    // Wire actions
    body.querySelectorAll('[data-add]').forEach(cb => cb.onchange = (e) => {
      const cid = e.target.dataset.add;
      if (e.target.checked && !selectedIds.includes(cid)) selectedIds.push(cid);
      else selectedIds = selectedIds.filter(x => x !== cid);
      renderLists(body);
    });
    body.querySelectorAll('[data-remove]').forEach(b => b.onclick = () => {
      selectedIds = selectedIds.filter(x => x !== b.dataset.remove);
      renderLists(body);
    });
    body.querySelectorAll('[data-move-up]').forEach(b => b.onclick = () => {
      const i = selectedIds.indexOf(b.dataset.moveUp);
      if (i > 0) {
        [selectedIds[i - 1], selectedIds[i]] = [selectedIds[i], selectedIds[i - 1]];
        renderLists(body);
      }
    });
    body.querySelectorAll('[data-move-down]').forEach(b => b.onclick = () => {
      const i = selectedIds.indexOf(b.dataset.moveDown);
      if (i >= 0 && i < selectedIds.length - 1) {
        [selectedIds[i + 1], selectedIds[i]] = [selectedIds[i], selectedIds[i + 1]];
        renderLists(body);
      }
    });

    // Drag and drop on selected list
    selectedList.querySelectorAll('[draggable]').forEach(item => {
      item.ondragstart = (e) => {
        dragId = item.dataset.id;
        item.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
      };
      item.ondragend = () => {
        item.classList.remove('dragging');
        selectedList.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
        dragId = null;
      };
      item.ondragover = (e) => {
        e.preventDefault();
        if (dragId && dragId !== item.dataset.id) item.classList.add('drag-over');
      };
      item.ondragleave = () => item.classList.remove('drag-over');
      item.ondrop = (e) => {
        e.preventDefault();
        if (!dragId || dragId === item.dataset.id) return;
        const fromIdx = selectedIds.indexOf(dragId);
        if (fromIdx < 0) return;
        const [moved] = selectedIds.splice(fromIdx, 1);
        const toIdx = selectedIds.indexOf(item.dataset.id);
        selectedIds.splice(toIdx, 0, moved);
        renderLists(body);
      };
    });

    // Live derived metadata preview
    const previewEl = body.querySelector('#suite-preview');
    if (previewEl) {
      const previewSuite = { ...suite, testCaseIds: selectedIds };
      const meta = suiteMetadata(previewSuite);
      const titleInput = body.querySelector('#suite-title');
      const baseTitle = (titleInput && titleInput.value.trim()) || suite.title || '(sans titre)';
      const displayed = meta.envIds.length === 1 ? `${baseTitle} — ${meta.folder.name}` : baseTitle;
      previewEl.innerHTML = selectedIds.length === 0 ? '<span style="color:var(--text-muted);font-size:12.5px;">Ajoutez des cas pour voir les métadonnées dérivées.</span>' : `
        <div style="font-size:12px;color:var(--text-muted);width:100%;">Affiché comme :</div>
        <div style="font-weight:500;font-size:13px;width:100%;margin-bottom:6px;">${escapeHtml(displayed)}</div>
        <span class="badge ${meta.folder.kind === 'transverse' ? 'badge-accent' : 'badge-primary'}">${escapeHtml(meta.folder.name)}</span>
        <span class="badge">${selectedIds.length} cas</span>
        <span class="badge badge-success">${meta.ready} prêts</span>
        ${meta.automated ? `<span class="badge badge-accent">${meta.automated} auto</span>` : ''}
        ${meta.time ? `<span class="badge">${formatMin(meta.time)}</span>` : ''}
        ${meta.types.map(t => {
          const lbl = (TEST_TYPES.find(x => x.id === t) || {}).label || t;
          return `<span class="badge">${escapeHtml(lbl)}</span>`;
        }).join('')}
      `;
    }
  }

  openModal(id ? 'Modifier la suite' : 'Nouvelle suite', `
    <div class="form-group">
      <label class="field-label">Titre <span class="required">*</span></label>
      <input type="text" id="suite-title" value="${escapeHtml(suite.title)}" placeholder="Ex. Smoke Tests">
      <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">Le nom de l'environnement est ajouté en suffixe automatiquement à l'affichage si tous les cas partagent le même.</div>
    </div>

    <div class="form-group">
      <label class="field-label">Divisions métier <span class="hint">${(state.businessDivisions || []).length === 0 ? 'pas de division définie' : 'multi-sélection · optionnel'}</span></label>
      ${(state.businessDivisions || []).length === 0
        ? '<p style="font-size:12.5px;color:var(--text-muted);margin:0;">Aucune division définie. Allez dans l\'onglet Testeurs pour en créer.</p>'
        : `<div class="check-group" id="suite-divisions">
            ${(state.businessDivisions || []).map(d => `
              <label class="check-pill ${(suite.divisionIds || []).includes(d.id) ? 'checked' : ''}">
                <input type="checkbox" value="${d.id}" ${(suite.divisionIds || []).includes(d.id) ? 'checked' : ''}>
                <span>${escapeHtml(d.name)}</span>
              </label>
            `).join('')}
          </div>`}
    </div>

    <div class="form-group">
      <label class="field-label">Métadonnées dérivées <span class="hint">recalculées en direct</span></label>
      <div id="suite-preview" style="display:flex;gap:6px;flex-wrap:wrap;padding:10px 12px;background:var(--surface-soft);border:1px solid var(--border);border-radius:var(--radius-sm);min-height:36px;align-items:center;"></div>
    </div>

    <div class="form-group">
      <label class="field-label">Cas inclus <span class="hint">glisser ⋮⋮ ou utiliser ↑↓ pour réordonner</span></label>
      <ul class="ordered-list" id="suite-selected"></ul>
    </div>

    <div class="form-group">
      <label class="field-label">Ajouter des cas</label>
      <div class="picker-filter">
        <input type="text" id="suite-pf-search" placeholder="Rechercher par titre…">
        <select id="suite-pf-env">
          <option value="">Tous les dossiers</option>
          <option value="__transverse">Transverse</option>
          <option value="__interfaces">Interfaces</option>
          ${state.environments.map(e => `<option value="${e.id}">${escapeHtml(e.title)}</option>`).join('')}
        </select>
        ${(state.businessDivisions || []).length > 0 ? `
          <select id="suite-pf-division">
            <option value="">Toutes divisions</option>
            ${(state.businessDivisions || []).map(d => `<option value="${d.id}">${escapeHtml(d.name)}</option>`).join('')}
            <option value="__none">Sans division</option>
          </select>
        ` : ''}
        <button type="button" class="btn btn-sm" id="suite-pf-clear" title="Effacer les filtres">${ICON.close}</button>
      </div>
      <div class="picker" id="suite-available"></div>
      <div class="picker-count" id="suite-pf-count"></div>
    </div>
  `, `
    <button class="btn" data-close-modal>Annuler</button>
    <button class="btn btn-primary" id="suite-save">Enregistrer</button>
  `, (body) => {
    renderLists(body);
    // Live preview update on title change
    body.querySelector('#suite-title').addEventListener('input', () => renderLists(body));

    // Picker filters
    const pfSearch = body.querySelector('#suite-pf-search');
    const pfEnv = body.querySelector('#suite-pf-env');
    const pfDiv = body.querySelector('#suite-pf-division');
    const pfClear = body.querySelector('#suite-pf-clear');
    if (pfSearch) pfSearch.addEventListener('input', () => renderLists(body));
    if (pfEnv) pfEnv.addEventListener('change', () => renderLists(body));
    if (pfDiv) pfDiv.addEventListener('change', () => renderLists(body));
    if (pfClear) pfClear.onclick = () => {
      if (pfSearch) pfSearch.value = '';
      if (pfEnv) pfEnv.value = '';
      if (pfDiv) pfDiv.value = '';
      renderLists(body);
    };

    // Wire division pills
    body.querySelectorAll('#suite-divisions .check-pill').forEach(pill => {
      pill.addEventListener('click', (ev) => {
        ev.preventDefault();
        const cb = pill.querySelector('input');
        cb.checked = !cb.checked;
        pill.classList.toggle('checked', cb.checked);
      });
    });

    document.getElementById('suite-save').onclick = () => {
      const title = body.querySelector('#suite-title').value.trim();
      if (!title) { toast('Le titre est requis'); return; }
      suite.title = title;
      suite.divisionIds = Array.from(body.querySelectorAll('#suite-divisions input:checked')).map(i => i.value);
      suite.testCaseIds = selectedIds;
      if (id) {
        const idx = state.testSuites.findIndex(s => s.id === id);
        state.testSuites[idx] = suite;
      } else {
        state.testSuites.push(suite);
      }
      save();
      closeModal();
      switchTab('testsuites');
      toast(id ? 'Suite modifiée' : 'Suite créée');
    };
  });
}

/* =====================================================================
   PLANS DE TESTS
   ===================================================================== */
function renderTestPlans(view) {
  const plans = state.testPlans;

  // Group by derived folder
  const groups = {};
  plans.forEach(p => {
    const meta = planMetadata(p);
    const fId = meta.folder.id;
    if (!groups[fId]) groups[fId] = { folder: meta.folder, items: [] };
    groups[fId].items.push({ plan: p, meta });
  });
  const sortedGroups = Object.values(groups).sort((a, b) => {
    if (a.folder.id === '__empty' && b.folder.id !== '__empty') return 1;
    if (b.folder.id === '__empty' && a.folder.id !== '__empty') return -1;
    if (a.folder.kind === 'transverse' && b.folder.kind === 'env') return -1;
    if (b.folder.kind === 'transverse' && a.folder.kind === 'env') return 1;
    return a.folder.name.localeCompare(b.folder.name);
  });

  view.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Plans de tests</h1>
        <div class="subtitle">Composez et ordonnez des plans à partir de suites et/ou cas de tests. Catégorisation dérivée du contenu.</div>
      </div>
      <div class="actions">
        <button class="btn" id="export-plan-csv" ${plans.length === 0 ? 'disabled' : ''}>${ICON.export}<span>Export CSV</span></button>
        <button class="btn" id="export-plan" ${plans.length === 0 ? 'disabled' : ''}>${ICON.print}<span>Spec imprimable</span></button>
        <button class="btn" id="ai-plans" title="Faire créer ou modifier les plans par une IA, qui reçoit tous les cas de test et les suites">Assistance IA</button>
        <button class="btn btn-primary" id="add-plan" data-perm="testplans:create">${ICON.plus}<span>Nouveau plan</span></button>
      </div>
    </div>

    ${plans.length === 0 ? emptyState('Aucun plan', 'Créez un plan de tests qui regroupe vos suites et/ou des cas spécifiques.') :
      sortedGroups.map(g => `
        <div class="folder-section">
          <div class="folder-header ${g.folder.kind}">
            ${ICON.folder}
            <span>${escapeHtml(g.folder.name)}</span>
            <span class="count">${g.items.length}</span>
          </div>
          <div class="card-grid">
            ${g.items.map(({ plan, meta }) => {
              const usedInProjects = (state.projects || []).filter(p => (p.planIds || []).includes(plan.id));
              return `
              <div class="card">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                  <div style="flex:1;min-width:0;">
                    <h3 style="font-size:15px;margin:0;line-height:1.35;">${escapeHtml(planDisplayTitle(plan))}</h3>
                    ${usedInProjects.length > 0 ? `
                      <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin-top:4px;">
                        <span style="font-size:11px;color:var(--text-muted);">Utilisé dans :</span>
                        ${usedInProjects.map(p => {
                          const s = projectStats(p);
                          return `<span class="badge ${projectStatusBadgeClass(s)}" style="font-size:10.5px;padding:1px 6px;">${escapeHtml(p.name)} · ${escapeHtml(projectStatusLabel(s))}</span>`;
                        }).join('')}
                      </div>
                    ` : `
                      <div style="font-size:11px;color:var(--text-muted);font-style:italic;margin-top:4px;">Pas encore rattaché à un projet</div>
                    `}
                  </div>
                  <div style="display:flex;gap:2px;flex-shrink:0;">
                    <button class="btn-icon btn-ghost" data-plan-change="${plan.id}" title="Changement, livraisons (entry criteria), exit criteria et test completion report">${ICON.ticket}</button>
                    <button class="btn-icon btn-ghost" data-checklist-plan="${plan.id}" title="Générer une checklist testeur">${ICON.checklist}</button>
                    <button class="btn-icon btn-ghost" data-csv-plan="${plan.id}" title="Exporter en CSV (outil de tickets / Excel)">${ICON.export}</button>
                    <button class="btn-icon btn-ghost" data-print-plan="${plan.id}" title="Spec imprimable">${ICON.print}</button>
                    <button class="btn-icon btn-ghost" data-edit-plan="${plan.id}" title="Modifier">${ICON.edit}</button>
                    <button class="btn-icon btn-ghost" data-delete-plan="${plan.id}" title="Supprimer">${ICON.trash}</button>
                  </div>
                </div>
                ${plan.changeNumber || plan.riskLevel || (plan.kind && plan.kind !== 'change') ? `
                  <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;">
                    ${plan.changeNumber ? `<span class="badge badge-primary">${escapeHtml(plan.changeNumber)}</span>` : ''}
                    ${plan.riskLevel ? `<span class="badge ${plan.riskLevel === 'high' ? 'badge-danger' : plan.riskLevel === 'medium' ? 'badge-warning' : ''}">Risque ${escapeHtml(crLabel(CR_RISK_LEVELS, plan.riskLevel).toLowerCase())}</span>` : ''}
                    ${plan.kind && plan.kind !== 'change' ? `<span class="badge badge-accent">${escapeHtml(crLabel(CR_PLAN_KINDS, plan.kind))}</span>` : ''}
                  </div>` : ''}
                <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap;">
                  <span class="badge">${meta.suiteCount} suites</span>
                  <span class="badge">${meta.directCount} cas directs</span>
                  <span class="badge badge-primary">${meta.cases.length} cas uniques</span>
                  <span class="badge badge-success">${meta.ready} prêts</span>
                  ${meta.automated ? `<span class="badge badge-accent">${meta.automated} auto</span>` : ''}
                  ${meta.time ? `<span class="badge">${formatMin(meta.time)}</span>` : ''}
                  ${(() => {
                    const divs = (plan.divisionIds || []).map(did => (state.businessDivisions || []).find(d => d.id === did)).filter(Boolean);
                    return divs.map(d => `<span class="badge badge-accent">${ICON.briefcase} ${escapeHtml(d.name)}</span>`).join('');
                  })()}
                  ${meta.types.slice(0, 3).map(t => {
                    const lbl = (TEST_TYPES.find(x => x.id === t) || {}).label || t;
                    return `<span class="badge">${escapeHtml(lbl)}</span>`;
                  }).join('')}
                  ${meta.types.length > 3 ? `<span class="badge">+${meta.types.length - 3}</span>` : ''}
                </div>
                ${(() => {
                  const runs = runsForSource('plan', plan.id);
                  if (runs.length === 0) return '';
                  const last = runs[0];
                  return `
                    <div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin-top:8px;font-size:11.5px;color:var(--text-soft);">
                      <span>Dernière exécution${runs.length > 1 ? ` (${runs.length} au total)` : ''} : ${escapeHtml(runDateLabel(last))} · ${escapeHtml(last.tester || '—')}</span>
                      ${runCountsBadges(last)}
                    </div>`;
                })()}
                ${(plan.items || []).length > 0 ? `
                  <ol style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);font-size:12.5px;color:var(--text-soft);">
                    ${(plan.items || []).slice(0, 5).map((item, i) => {
                      let label = '', kindBadge = '';
                      if (item.type === 'suite') {
                        const s = state.testSuites.find(x => x.id === item.id);
                        label = s ? suiteDisplayTitle(s) : '(suite supprimée)';
                        kindBadge = '<span style="font-size:10px;background:var(--primary-soft);color:var(--primary);padding:0 5px;border-radius:8px;margin-right:4px;">SUITE</span>';
                      } else {
                        const c = state.testCases.find(x => x.id === item.id);
                        label = c ? c.title : '(cas supprimé)';
                        kindBadge = '<span style="font-size:10px;background:var(--surface-soft);color:var(--text-soft);padding:0 5px;border-radius:8px;margin-right:4px;">CAS</span>';
                      }
                      return `<li style="padding:3px 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><span style="color:var(--text-muted);margin-right:6px;">${i + 1}.</span>${kindBadge}${escapeHtml(label)}</li>`;
                    }).join('')}
                    ${(plan.items || []).length > 5 ? `<li style="padding:3px 0;color:var(--text-muted);">+ ${plan.items.length - 5} autres</li>` : ''}
                  </ol>
                ` : ''}
                ${renderLevelBreakdown(meta.cases)}
                ${renderDataTablesUsed(meta.cases)}
              </div>
            `;}).join('')}
          </div>
        </div>
      `).join('')
    }
  `;

  document.getElementById('add-plan').onclick = () => openTestPlanModal();
  document.getElementById('ai-plans').onclick = () => openAiExchangeModal('plans');
  if (plans.length > 0) document.getElementById('export-plan').onclick = () => exportSpecChooser();
  if (plans.length > 0) document.getElementById('export-plan-csv').onclick = () => exportPlanCsvChooser();
  view.querySelectorAll('[data-plan-change]').forEach(b => b.onclick = () => openPlanCriteriaModal(b.dataset.planChange));
  view.querySelectorAll('[data-checklist-plan]').forEach(b => b.onclick = () => openChecklistModal('plan', b.dataset.checklistPlan));
  view.querySelectorAll('[data-edit-plan]').forEach(b => b.onclick = () => openTestPlanModal(b.dataset.editPlan));
  view.querySelectorAll('[data-print-plan]').forEach(b => b.onclick = () => exportSpec(b.dataset.printPlan));
  view.querySelectorAll('[data-csv-plan]').forEach(b => b.onclick = () => exportPlanCsv(b.dataset.csvPlan));
  view.querySelectorAll('[data-delete-plan]').forEach(b => b.onclick = () => {
    confirmDialog('Supprimer ce plan ?', () => {
      const id = b.dataset.deletePlan;
      state.testPlans = state.testPlans.filter(p => p.id !== id);
      // Remove this plan from any project's planIds
      (state.projects || []).forEach(proj => {
        proj.planIds = (proj.planIds || []).filter(pid => pid !== id);
      });
      save();
      renderTestPlans(view);
      toast('Plan supprimé');
    });
  });
}

function openTestPlanModal(id) {
  const plan = id
    ? migratePlan(JSON.parse(JSON.stringify(state.testPlans.find(p => p.id === id))))
    : { id: uid(), title: '', items: [] };
  let items = [...(plan.items || [])];
  let dragKey = null;
  const expandedKeys = new Set();

  // Helper to make a stable key for an item (type + id)
  const keyOf = (item) => `${item.type}:${item.id}`;

  // Summarize the data row picker state for an item: how many selected vs valid rows
  // across all of its cases × tables. Returns { tables: N, valid: M, selected: S }
  function summarizeItemData(item) {
    let tables = 0, valid = 0, selected = 0;
    const cases = casesOfPlanItem(item);
    cases.forEach(c => {
      const eff = effectiveSelectionForCase(item, c);
      eff.forEach((indices, tableId) => {
        const table = (state.dataTables || []).find(t => t.id === tableId);
        if (!table) return;
        const req = requiredColumnsForCase(c).get(tableId) || new Set();
        const v = validRowIndices(table, req).length;
        if (v > 0) tables++;
        valid += v;
        selected += indices.length;
      });
    });
    return { tables, valid, selected };
  }

  // Build inline HTML for the row selection panel of one item
  function renderItemDataPanel(item) {
    const cases = casesOfPlanItem(item);
    let html = '<div class="row-data-panel">';
    html += '<div class="rdp-header">';
    html += '<span class="rdp-title">Sélection des lignes de données</span>';
    html += '<span class="rdp-actions">';
    html += `<button type="button" data-rdp-all="${keyOf(item)}" title="Sélectionner toutes les lignes valides">Tout cocher</button>`;
    html += `<button type="button" data-rdp-none="${keyOf(item)}" title="Désélectionner toutes les lignes">Tout décocher</button>`;
    html += `<button type="button" data-rdp-reset="${keyOf(item)}" title="Réinitialiser au défaut (toutes les lignes valides)">Défaut</button>`;
    html += '</span>';
    html += '</div>';

    let anyTable = false;
    cases.forEach(c => {
      const required = requiredColumnsForCase(c);
      if (required.size === 0) return;
      anyTable = true;
      const caseTitle = c.title || '(sans titre)';
      const showCaseTitle = cases.length > 1;
      let caseHtml = showCaseTitle ? `<div class="rdp-case-title">${escapeHtml(caseTitle)}</div>` : '';
      let tablesHtml = '';
      required.forEach((cols, tableId) => {
        const table = (state.dataTables || []).find(t => t.id === tableId);
        if (!table) {
          tablesHtml += `<div class="rdp-table"><div class="rdp-table-name">(table supprimée)</div></div>`;
          return;
        }
        const valid = validRowIndices(table, cols);
        const userSel = item.dataSelections && item.dataSelections[c.id] && item.dataSelections[c.id][tableId];
        const selectedSet = Array.isArray(userSel) ? new Set(userSel) : new Set(valid);
        const colNames = Array.from(cols).map(cid => {
          const col = (table.columns || []).find(x => x.id === cid);
          return col ? col.name : '?';
        });
        tablesHtml += `<div class="rdp-table">`;
        tablesHtml += `<div class="rdp-table-name">${escapeHtml(table.name)} <span style="color:var(--text-muted);font-weight:400;font-size:10.5px;text-transform:none;letter-spacing:0;">— colonnes requises : ${escapeHtml(colNames.join(', '))}</span></div>`;
        if (valid.length === 0) {
          tablesHtml += `<div class="rdp-empty">Aucune ligne ne renseigne toutes les colonnes requises (${escapeHtml(colNames.join(', '))}).</div>`;
        } else {
          valid.forEach(idx => {
            const row = table.rows[idx];
            const cells = (table.columns || []).map(col => {
              const isRequired = cols.has(col.id);
              const v = row[col.id] || '';
              return `${isRequired ? '<b>' : ''}${escapeHtml(col.name)}: ${escapeHtml(v)}${isRequired ? '</b>' : ''}`;
            }).join(' · ');
            const checked = selectedSet.has(idx) ? 'checked' : '';
            tablesHtml += `<label class="rdp-row"><input type="checkbox" ${checked} data-rdp-row="${keyOf(item)}|${c.id}|${tableId}|${idx}"><span class="rdp-row-content">L${idx + 1} — ${cells}</span></label>`;
          });
          const skipped = (table.rows || []).length - valid.length;
          if (skipped > 0) {
            tablesHtml += `<div class="rdp-skipped">${skipped} ligne${skipped > 1 ? 's' : ''} ignorée${skipped > 1 ? 's' : ''} (valeur manquante dans une colonne requise).</div>`;
          }
        }
        tablesHtml += `</div>`;
      });
      caseHtml += tablesHtml;
      html += `<div class="rdp-case">${caseHtml}</div>`;
    });

    if (!anyTable) {
      html += '<div class="rdp-empty">Ce ' + (item.type === 'suite' ? 'groupe ne contient aucun cas utilisant une' : 'cas n\'utilise aucune') + ' table de données.</div>';
    }
    html += '</div>';
    return html;
  }

  // Apply a row selection update to an item, normalising the structure
  function setRowSelection(item, caseId, tableId, idx, checked) {
    if (!item.dataSelections) item.dataSelections = {};
    if (!item.dataSelections[caseId]) {
      // Initialize from current effective (defaults to all valid)
      const eff = effectiveSelectionForCase(item, state.testCases.find(c => c.id === caseId));
      item.dataSelections[caseId] = {};
      eff.forEach((indices, tid) => { item.dataSelections[caseId][tid] = indices.slice(); });
    }
    const sel = item.dataSelections[caseId][tableId] || [];
    const set = new Set(sel);
    if (checked) set.add(idx); else set.delete(idx);
    item.dataSelections[caseId][tableId] = Array.from(set).sort((a, b) => a - b);
  }

  // Replace selection with "all valid" / "none" / clear (back to default)
  function bulkApply(item, mode) {
    const cases = casesOfPlanItem(item);
    if (mode === 'reset') {
      delete item.dataSelections;
      return;
    }
    item.dataSelections = item.dataSelections || {};
    cases.forEach(c => {
      const required = requiredColumnsForCase(c);
      if (required.size === 0) return;
      item.dataSelections[c.id] = item.dataSelections[c.id] || {};
      required.forEach((cols, tableId) => {
        const table = (state.dataTables || []).find(t => t.id === tableId);
        if (!table) { item.dataSelections[c.id][tableId] = []; return; }
        if (mode === 'all') item.dataSelections[c.id][tableId] = validRowIndices(table, cols);
        else if (mode === 'none') item.dataSelections[c.id][tableId] = [];
      });
    });
  }

  function renderLists(body) {
    const selectedList = body.querySelector('#plan-selected');
    const suitesPicker = body.querySelector('#plan-suites');
    const casesPicker = body.querySelector('#plan-cases');
    const coopMap = planCooperativeMap({ ...plan, items });

    // Selected items in order
    if (items.length === 0) {
      selectedList.innerHTML = '<li class="ordered-empty">Aucun élément. Ajoutez des suites ou des cas ci-dessous, ils apparaîtront ici dans l\'ordre.</li>';
    } else {
      selectedList.innerHTML = items.map((item, i) => {
        let label = '', kindBadge = '', metaText = '', bugCount = 0, coopBadge = '';
        if (item.type === 'suite') {
          const s = state.testSuites.find(x => x.id === item.id);
          label = s ? suiteDisplayTitle(s) : '(suite supprimée)';
          kindBadge = '<span class="badge badge-primary" style="font-size:9.5px;padding:1px 5px;">SUITE</span>';
          metaText = s ? `${s.testCaseIds.length} cas` : '';
          if (s) bugCount = anomalyCountForSuite(s.id);
        } else {
          const c = state.testCases.find(x => x.id === item.id);
          label = c ? c.title : '(cas supprimé)';
          kindBadge = '<span class="badge" style="font-size:9.5px;padding:1px 5px;">CAS</span>';
          metaText = c ? folderOf(c).name : '';
          if (c) {
            bugCount = anomalyCountForCase(c.id);
            if (coopMap.has(c.id) && coopMap.get(c.id).size > 0) {
              const linkedTitles = Array.from(coopMap.get(c.id)).map(lid => {
                const lc = state.testCases.find(x => x.id === lid);
                return lc ? lc.title : lid;
              });
              coopBadge = `<span class="badge badge-accent" style="font-size:9.5px;padding:1px 5px;" title="${escapeHtml('Cas coopératif — équivalents fusionnés : ' + linkedTitles.join(', '))}">COOP</span>`;
            }
          }
        }
        const bugBadge = bugCount > 0
          ? `<span class="badge badge-danger" style="font-size:9.5px;padding:1px 5px;" title="${bugCount} anomalie${bugCount > 1 ? 's' : ''} liée${bugCount > 1 ? 's' : ''}">${ICON.bug} ${bugCount}</span>`
          : '';
        const sum = summarizeItemData(item);
        const hasData = sum.tables > 0 || sum.valid > 0;
        let dataBtn = '';
        if (hasData) {
          const isPartial = sum.selected > 0 && sum.selected < sum.valid;
          const isAllOff = sum.selected === 0;
          const isExpanded = expandedKeys.has(keyOf(item));
          const cls = isExpanded ? 'data-btn active' : (isPartial || isAllOff ? 'data-btn partial' : 'data-btn');
          dataBtn = `<button class="${cls}" data-toggle-data="${keyOf(item)}" title="Sélection des lignes de données utilisées">Données ${sum.selected}/${sum.valid}</button>`;
        }
        const isExpanded = expandedKeys.has(keyOf(item));
        const panelHtml = isExpanded ? renderItemDataPanel(item) : '';
        const liCls = 'ordered-item' + (isExpanded ? ' has-data-panel' : '');
        return `
          <li class="${liCls}" draggable="true" data-key="${keyOf(item)}">
            <span class="drag-handle" title="Glisser pour réordonner">⋮⋮</span>
            <span class="order-num">${i + 1}</span>
            ${kindBadge}
            ${coopBadge}
            <span class="item-title" title="${escapeHtml(label)}">${escapeHtml(label)}</span>
            <span class="item-meta">${escapeHtml(metaText)}</span>
            ${bugBadge}
            <div class="item-actions">
              ${dataBtn}
              <button data-move-up="${keyOf(item)}" ${i === 0 ? 'disabled' : ''} title="Monter">↑</button>
              <button data-move-down="${keyOf(item)}" ${i === items.length - 1 ? 'disabled' : ''} title="Descendre">↓</button>
              <button data-remove="${keyOf(item)}" title="Retirer">×</button>
            </div>
            ${panelHtml}
          </li>
        `;
      }).join('');
    }

    // Available suites (with filtering)
    const pfsSearch = ((body.querySelector('#plan-pfs-search') || {}).value || '').toLowerCase();
    const pfsDivEl = body.querySelector('#plan-pfs-division');
    const pfsDiv = pfsDivEl ? pfsDivEl.value : '';
    const usedSuiteIds = new Set(items.filter(i => i.type === 'suite').map(i => i.id));
    let availableSuites = state.testSuites.filter(s => !usedSuiteIds.has(s.id));
    const totalSuites = availableSuites.length;
    if (pfsSearch) availableSuites = availableSuites.filter(s => (s.title || '').toLowerCase().includes(pfsSearch) || (suiteDisplayTitle(s) || '').toLowerCase().includes(pfsSearch));
    if (pfsDiv === '__none') availableSuites = availableSuites.filter(s => (s.divisionIds || []).length === 0);
    else if (pfsDiv) availableSuites = availableSuites.filter(s => (s.divisionIds || []).includes(pfsDiv));

    if (state.testSuites.length === 0) {
      suitesPicker.innerHTML = '<div class="picker-empty">Aucune suite. Créez-en dans l\'onglet Suites.</div>';
    } else if (totalSuites === 0) {
      suitesPicker.innerHTML = '<div class="picker-empty">Toutes les suites sont déjà incluses.</div>';
    } else if (availableSuites.length === 0) {
      suitesPicker.innerHTML = '<div class="picker-empty">Aucune suite ne correspond aux filtres.</div>';
    } else {
      suitesPicker.innerHTML = availableSuites.map(s => {
        const bugs = anomalyCountForSuite(s.id);
        const bugMeta = bugs > 0 ? `<span class="badge badge-danger" style="font-size:10px;padding:1px 5px;" title="${bugs} anomalie${bugs > 1 ? 's' : ''} liée${bugs > 1 ? 's' : ''}">${ICON.bug} ${bugs}</span>` : '';
        return `
          <label class="picker-item">
            <input type="checkbox" data-add-suite="${s.id}">
            <span>${escapeHtml(suiteDisplayTitle(s))}</span>
            <span class="meta">${s.testCaseIds.length} cas ${bugMeta}</span>
          </label>
        `;
      }).join('');
    }
    const pfsCnt = body.querySelector('#plan-pfs-count');
    if (pfsCnt) {
      const isFiltered = pfsSearch || pfsDiv;
      pfsCnt.textContent = isFiltered
        ? `${availableSuites.length} / ${totalSuites} suites affichées`
        : (totalSuites > 0 ? `${totalSuites} suites disponibles` : '');
    }

    // Available cases (with filtering)
    const pfcSearch = ((body.querySelector('#plan-pfc-search') || {}).value || '').toLowerCase();
    const pfcEnv = (body.querySelector('#plan-pfc-env') || {}).value || '';
    const pfcDivEl = body.querySelector('#plan-pfc-division');
    const pfcDiv = pfcDivEl ? pfcDivEl.value : '';
    const usedCaseIds = new Set(items.filter(i => i.type === 'case').map(i => i.id));
    let availableCases = state.testCases.filter(c => !usedCaseIds.has(c.id));
    const totalCases = availableCases.length;
    if (pfcSearch) availableCases = availableCases.filter(c => (c.title || '').toLowerCase().includes(pfcSearch));
    if (pfcEnv === '__transverse') availableCases = availableCases.filter(c => c.environmentIds.length >= 2 && !c.isInterface);
    else if (pfcEnv === '__interfaces') availableCases = availableCases.filter(c => c.isInterface);
    else if (pfcEnv) availableCases = availableCases.filter(c => c.environmentIds.includes(pfcEnv));
    if (pfcDiv === '__none') availableCases = availableCases.filter(c => (c.divisionIds || []).length === 0);
    else if (pfcDiv) availableCases = availableCases.filter(c => (c.divisionIds || []).includes(pfcDiv));

    if (state.testCases.length === 0) {
      casesPicker.innerHTML = '<div class="picker-empty">Aucun cas.</div>';
    } else if (totalCases === 0) {
      casesPicker.innerHTML = '<div class="picker-empty">Tous les cas individuels sont déjà inclus.</div>';
    } else if (availableCases.length === 0) {
      casesPicker.innerHTML = '<div class="picker-empty">Aucun cas ne correspond aux filtres.</div>';
    } else {
      casesPicker.innerHTML = availableCases.map(c => {
        const f = folderOf(c);
        const bugs = anomalyCountForCase(c.id);
        const bugMeta = bugs > 0 ? `<span class="badge badge-danger" style="font-size:10px;padding:1px 5px;" title="${bugs} anomalie${bugs > 1 ? 's' : ''} liée${bugs > 1 ? 's' : ''}">${ICON.bug} ${bugs}</span>` : '';
        return `
          <label class="picker-item">
            <input type="checkbox" data-add-case="${c.id}">
            <span>${escapeHtml(c.title)}</span>
            <span class="meta">${escapeHtml(f.name)}${c.ready ? ' · prêt' : ''} ${bugMeta}</span>
          </label>
        `;
      }).join('');
    }
    const pfcCnt = body.querySelector('#plan-pfc-count');
    if (pfcCnt) {
      const isFiltered = pfcSearch || pfcEnv || pfcDiv;
      pfcCnt.textContent = isFiltered
        ? `${availableCases.length} / ${totalCases} cas affichés`
        : (totalCases > 0 ? `${totalCases} cas disponibles` : '');
    }

    // Wire add
    body.querySelectorAll('[data-add-suite]').forEach(cb => cb.onchange = (e) => {
      if (e.target.checked) {
        items.push({ type: 'suite', id: e.target.dataset.addSuite });
        renderLists(body);
      }
    });
    body.querySelectorAll('[data-add-case]').forEach(cb => cb.onchange = (e) => {
      if (e.target.checked) {
        items.push({ type: 'case', id: e.target.dataset.addCase });
        renderLists(body);
      }
    });

    // Wire selected actions
    body.querySelectorAll('[data-remove]').forEach(b => b.onclick = () => {
      items = items.filter(it => keyOf(it) !== b.dataset.remove);
      renderLists(body);
    });
    body.querySelectorAll('[data-move-up]').forEach(b => b.onclick = () => {
      const i = items.findIndex(it => keyOf(it) === b.dataset.moveUp);
      if (i > 0) { [items[i - 1], items[i]] = [items[i], items[i - 1]]; renderLists(body); }
    });
    body.querySelectorAll('[data-move-down]').forEach(b => b.onclick = () => {
      const i = items.findIndex(it => keyOf(it) === b.dataset.moveDown);
      if (i >= 0 && i < items.length - 1) { [items[i + 1], items[i]] = [items[i], items[i + 1]]; renderLists(body); }
    });

    // Toggle the inline data-row panel
    body.querySelectorAll('[data-toggle-data]').forEach(b => b.onclick = (ev) => {
      ev.stopPropagation();
      const k = b.dataset.toggleData;
      if (expandedKeys.has(k)) expandedKeys.delete(k); else expandedKeys.add(k);
      renderLists(body);
    });

    // Row checkbox: per-item, per-case, per-table, per-row-index
    body.querySelectorAll('[data-rdp-row]').forEach(cb => cb.onchange = (ev) => {
      const [k, caseId, tableId, idxStr] = cb.dataset.rdpRow.split('|');
      const item = items.find(it => keyOf(it) === k);
      if (!item) return;
      setRowSelection(item, caseId, tableId, Number(idxStr), cb.checked);
      renderLists(body);
    });

    // Bulk buttons inside the panel
    body.querySelectorAll('[data-rdp-all]').forEach(b => b.onclick = (ev) => {
      ev.stopPropagation();
      const item = items.find(it => keyOf(it) === b.dataset.rdpAll);
      if (!item) return;
      bulkApply(item, 'all');
      renderLists(body);
    });
    body.querySelectorAll('[data-rdp-none]').forEach(b => b.onclick = (ev) => {
      ev.stopPropagation();
      const item = items.find(it => keyOf(it) === b.dataset.rdpNone);
      if (!item) return;
      bulkApply(item, 'none');
      renderLists(body);
    });
    body.querySelectorAll('[data-rdp-reset]').forEach(b => b.onclick = (ev) => {
      ev.stopPropagation();
      const item = items.find(it => keyOf(it) === b.dataset.rdpReset);
      if (!item) return;
      bulkApply(item, 'reset');
      renderLists(body);
    });

    // Stop drag from initiating inside the data panel
    body.querySelectorAll('.row-data-panel').forEach(panel => {
      panel.addEventListener('mousedown', (e) => e.stopPropagation());
      panel.addEventListener('dragstart', (e) => { e.preventDefault(); e.stopPropagation(); });
    });

    // Drag and drop
    selectedList.querySelectorAll('[draggable]').forEach(el => {
      el.ondragstart = (e) => {
        if (e.target && e.target.closest && e.target.closest('.row-data-panel')) { e.preventDefault(); return; }
        dragKey = el.dataset.key;
        el.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
      };
      el.ondragend = () => {
        el.classList.remove('dragging');
        selectedList.querySelectorAll('.drag-over').forEach(x => x.classList.remove('drag-over'));
        dragKey = null;
      };
      el.ondragover = (e) => {
        e.preventDefault();
        if (dragKey && dragKey !== el.dataset.key) el.classList.add('drag-over');
      };
      el.ondragleave = () => el.classList.remove('drag-over');
      el.ondrop = (e) => {
        e.preventDefault();
        if (!dragKey || dragKey === el.dataset.key) return;
        const fromIdx = items.findIndex(it => keyOf(it) === dragKey);
        if (fromIdx < 0) return;
        const [moved] = items.splice(fromIdx, 1);
        const toIdx = items.findIndex(it => keyOf(it) === el.dataset.key);
        items.splice(toIdx, 0, moved);
        renderLists(body);
      };
    });

    // Live derived metadata preview
    const previewEl = body.querySelector('#plan-preview');
    if (previewEl) {
      const previewPlan = { ...plan, items };
      const meta = planMetadata(previewPlan);
      const titleInput = body.querySelector('#plan-title');
      const baseTitle = (titleInput && titleInput.value.trim()) || plan.title || '(sans titre)';
      const displayed = meta.envIds.length === 1 ? `${baseTitle} — ${meta.folder.name}` : baseTitle;
      previewEl.innerHTML = items.length === 0 ? '<span style="color:var(--text-muted);font-size:12.5px;">Ajoutez des éléments pour voir les métadonnées dérivées.</span>' : `
        <div style="font-size:12px;color:var(--text-muted);width:100%;">Affiché comme :</div>
        <div style="font-weight:500;font-size:13px;width:100%;margin-bottom:6px;">${escapeHtml(displayed)}</div>
        <span class="badge ${meta.folder.kind === 'transverse' ? 'badge-accent' : 'badge-primary'}">${escapeHtml(meta.folder.name)}</span>
        <span class="badge">${meta.suiteCount} suites</span>
        <span class="badge">${meta.directCount} cas directs</span>
        <span class="badge badge-primary">${meta.cases.length} cas uniques</span>
        <span class="badge badge-success">${meta.ready} prêts</span>
        ${meta.automated ? `<span class="badge badge-accent">${meta.automated} auto</span>` : ''}
        ${meta.time ? `<span class="badge">${formatMin(meta.time)}</span>` : ''}
        ${meta.types.map(t => {
          const lbl = (TEST_TYPES.find(x => x.id === t) || {}).label || t;
          return `<span class="badge">${escapeHtml(lbl)}</span>`;
        }).join('')}
      `;
    }
  }

  openModal(id ? 'Modifier le plan' : 'Nouveau plan', `
    <div class="form-group">
      <label class="field-label">Titre <span class="required">*</span></label>
      <input type="text" id="plan-title" value="${escapeHtml(plan.title)}" placeholder="Ex. Plan Recette T1 — Sprint 12">
      <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">Le nom de l'environnement est ajouté en suffixe automatiquement à l'affichage si tous les éléments partagent le même. Ce plan reste dans le catalogue et peut être rattaché à un ou plusieurs projets depuis l'onglet Projets.</div>
    </div>

    <div class="form-group">
      <label class="field-label">Divisions métier <span class="hint">${(state.businessDivisions || []).length === 0 ? 'pas de division définie' : 'multi-sélection · optionnel'}</span></label>
      ${(state.businessDivisions || []).length === 0
        ? '<p style="font-size:12.5px;color:var(--text-muted);margin:0;">Aucune division définie. Allez dans l\'onglet Testeurs pour en créer.</p>'
        : `<div class="check-group" id="plan-divisions">
            ${(state.businessDivisions || []).map(d => `
              <label class="check-pill ${(plan.divisionIds || []).includes(d.id) ? 'checked' : ''}">
                <input type="checkbox" value="${d.id}" ${(plan.divisionIds || []).includes(d.id) ? 'checked' : ''}>
                <span>${escapeHtml(d.name)}</span>
              </label>
            `).join('')}
          </div>`}
    </div>

    <div class="form-group">
      <label class="field-label">Changement <span class="hint">entry et exit criteria, test completion report : bouton « Changement et criteria » du plan</span></label>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        <div style="flex:2;min-width:180px;">
          <div style="font-size:11.5px;color:var(--text-soft);margin-bottom:3px;">${escapeHtml(changeRefLabel())}</div>
          <input type="text" id="plan-change" value="${escapeHtml(plan.changeNumber || '')}" placeholder="Ex. CHG0012345, RFC-42">
        </div>
        <div style="flex:1;min-width:130px;">
          <div style="font-size:11.5px;color:var(--text-soft);margin-bottom:3px;">Risk level</div>
          <select id="plan-risk"><option value="">—</option>${CR_RISK_LEVELS.map(r => `<option value="${r.id}"${plan.riskLevel === r.id ? ' selected' : ''}>${r.label}</option>`).join('')}</select>
        </div>
        <div style="flex:1;min-width:170px;">
          <div style="font-size:11.5px;color:var(--text-soft);margin-bottom:3px;">Nature du plan (Test strategy)</div>
          <select id="plan-kind">${CR_PLAN_KINDS.map(k => `<option value="${k.id}"${(plan.kind || 'change') === k.id ? ' selected' : ''}>${k.label}</option>`).join('')}</select>
        </div>
      </div>
    </div>

    <div class="form-group">
      <label class="field-label">Métadonnées dérivées <span class="hint">recalculées en direct</span></label>
      <div id="plan-preview" style="display:flex;gap:6px;flex-wrap:wrap;padding:10px 12px;background:var(--surface-soft);border:1px solid var(--border);border-radius:var(--radius-sm);min-height:36px;align-items:center;"></div>
    </div>

    <div class="form-group">
      <label class="field-label">Éléments du plan <span class="hint">glisser ⋮⋮ ou utiliser ↑↓ pour réordonner. L'ordre définit l'exécution.</span></label>
      <ul class="ordered-list" id="plan-selected"></ul>
    </div>

    <div class="form-row">
      <div class="form-group">
        <label class="field-label">Ajouter des suites</label>
        <div class="picker-filter">
          <input type="text" id="plan-pfs-search" placeholder="Rechercher une suite…">
          ${(state.businessDivisions || []).length > 0 ? `
            <select id="plan-pfs-division">
              <option value="">Toutes divisions</option>
              ${(state.businessDivisions || []).map(d => `<option value="${d.id}">${escapeHtml(d.name)}</option>`).join('')}
              <option value="__none">Sans division</option>
            </select>
          ` : ''}
          <button type="button" class="btn btn-sm" id="plan-pfs-clear" title="Effacer">${ICON.close}</button>
        </div>
        <div class="picker" id="plan-suites" style="max-height:240px;"></div>
        <div class="picker-count" id="plan-pfs-count"></div>
      </div>
      <div class="form-group">
        <label class="field-label">Ajouter des cas individuels</label>
        <div class="picker-filter">
          <input type="text" id="plan-pfc-search" placeholder="Rechercher un cas…">
          <select id="plan-pfc-env">
            <option value="">Tous les dossiers</option>
            <option value="__transverse">Transverse</option>
            <option value="__interfaces">Interfaces</option>
            ${state.environments.map(e => `<option value="${e.id}">${escapeHtml(e.title)}</option>`).join('')}
          </select>
          ${(state.businessDivisions || []).length > 0 ? `
            <select id="plan-pfc-division">
              <option value="">Toutes divisions</option>
              ${(state.businessDivisions || []).map(d => `<option value="${d.id}">${escapeHtml(d.name)}</option>`).join('')}
              <option value="__none">Sans division</option>
            </select>
          ` : ''}
          <button type="button" class="btn btn-sm" id="plan-pfc-clear" title="Effacer">${ICON.close}</button>
        </div>
        <div class="picker" id="plan-cases" style="max-height:240px;"></div>
        <div class="picker-count" id="plan-pfc-count"></div>
      </div>
    </div>
  `, `
    <button class="btn" data-close-modal>Annuler</button>
    <button class="btn btn-primary" id="plan-save">Enregistrer</button>
  `, (body) => {
    renderLists(body);
    body.querySelector('#plan-title').addEventListener('input', () => renderLists(body));

    // Picker filters — suites
    const pfsSearch = body.querySelector('#plan-pfs-search');
    const pfsDiv = body.querySelector('#plan-pfs-division');
    const pfsClear = body.querySelector('#plan-pfs-clear');
    if (pfsSearch) pfsSearch.addEventListener('input', () => renderLists(body));
    if (pfsDiv) pfsDiv.addEventListener('change', () => renderLists(body));
    if (pfsClear) pfsClear.onclick = () => {
      if (pfsSearch) pfsSearch.value = '';
      if (pfsDiv) pfsDiv.value = '';
      renderLists(body);
    };
    // Picker filters — cases
    const pfcSearch = body.querySelector('#plan-pfc-search');
    const pfcEnv = body.querySelector('#plan-pfc-env');
    const pfcDiv = body.querySelector('#plan-pfc-division');
    const pfcClear = body.querySelector('#plan-pfc-clear');
    if (pfcSearch) pfcSearch.addEventListener('input', () => renderLists(body));
    if (pfcEnv) pfcEnv.addEventListener('change', () => renderLists(body));
    if (pfcDiv) pfcDiv.addEventListener('change', () => renderLists(body));
    if (pfcClear) pfcClear.onclick = () => {
      if (pfcSearch) pfcSearch.value = '';
      if (pfcEnv) pfcEnv.value = '';
      if (pfcDiv) pfcDiv.value = '';
      renderLists(body);
    };

    // Wire division pills
    body.querySelectorAll('#plan-divisions .check-pill').forEach(pill => {
      pill.addEventListener('click', (ev) => {
        ev.preventDefault();
        const cb = pill.querySelector('input');
        cb.checked = !cb.checked;
        pill.classList.toggle('checked', cb.checked);
      });
    });

    document.getElementById('plan-save').onclick = () => {
      const title = body.querySelector('#plan-title').value.trim();
      if (!title) { toast('Le titre est requis'); return; }
      plan.title = title;
      plan.divisionIds = Array.from(body.querySelectorAll('#plan-divisions input:checked')).map(i => i.value);
      plan.changeNumber = body.querySelector('#plan-change').value.trim();
      plan.riskLevel = body.querySelector('#plan-risk').value;
      plan.kind = body.querySelector('#plan-kind').value;
      plan.items = items;
      // Strip legacy fields
      delete plan.suiteIds;
      delete plan.testCaseIds;
      if (id) {
        const idx = state.testPlans.findIndex(p => p.id === id);
        state.testPlans[idx] = plan;
      } else {
        state.testPlans.push(plan);
      }
      save();
      closeModal();
      switchTab('testplans');
      toast(id ? 'Plan modifié' : 'Plan créé');
    };
  });
}


/* =====================================================================
   PROJECTS — campagnes de tests avec dates effectives et plans liés
   ===================================================================== */
function projectStats(p) {
  const planSet = new Set(p.planIds || []);
  const linkedPlans = state.testPlans.filter(pl => planSet.has(pl.id));
  const allCaseIds = new Set();
  linkedPlans.forEach(pl => collectPlanCases(pl, true).forEach(c => allCaseIds.add(c.id)));
  const allCases = Array.from(allCaseIds).map(id => state.testCases.find(c => c.id === id)).filter(Boolean);
  const ready = allCases.filter(c => c.ready).length;
  const automated = allCases.filter(c => c.automated).length;
  const totalTime = allCases.reduce((acc, c) => acc + (Number(c.estimatedTime) || 0), 0);
  const pct = allCases.length > 0 ? Math.round((ready / allCases.length) * 100) : 0;

  // Anomalies linked through any of the project's cases
  const caseIdSet = new Set(allCases.map(c => c.id));
  const linkedAnomalies = (state.anomalies || []).filter(a =>
    (a.testCaseIds || []).some(id => caseIdSet.has(id))
  );
  const openAnomalies = linkedAnomalies.filter(anomalyIsOpen);
  const criticalOpenAnomalies = openAnomalies.filter(a => a.severity === 'critical');

  // Phase + urgency
  const base = { linkedPlans, allCases, ready, automated, totalTime, pct, linkedAnomalies, openAnomalies, criticalOpenAnomalies };
  if (!p.startDate || !p.endDate) {
    return { ...base, phase: 'undated', urgency: 'none' };
  }
  const todayStr = today();
  const totalDays = Math.max(1, daysBetween(p.startDate, p.endDate));
  const daysToStart = daysBetween(todayStr, p.startDate);   // positive = future
  const daysToEnd   = daysBetween(todayStr, p.endDate);
  const elapsedDays = -daysToStart;                          // positive once started
  const remainingDays = daysToEnd;

  let phase, urgency;
  if (daysToStart > 0) {
    phase = 'upcoming';
    if (daysToStart <= 7 && pct < 100) urgency = 'high';
    else if (daysToStart <= 14 && pct < 80) urgency = 'high';
    else if (daysToStart <= 30 && pct < 80) urgency = 'medium';
    else urgency = 'low';
  } else if (daysToEnd >= 0) {
    phase = 'active';
    if (remainingDays <= 3) urgency = 'high';
    else if (remainingDays <= 14) urgency = 'medium';
    else urgency = 'low';
  } else {
    phase = 'past';
    urgency = 'none';
  }
  const timePct = totalDays > 0 ? Math.max(0, Math.min(100, Math.round((elapsedDays / totalDays) * 100))) : 0;
  return {
    ...base, phase, urgency, totalDays, elapsedDays, remainingDays, daysToStart, daysToEnd, timePct,
  };
}

function projectStatusLabel(stats) {
  switch (stats.phase) {
    case 'undated':  return 'Sans dates';
    case 'upcoming': {
      const d = stats.daysToStart;
      if (d === 0) return 'Démarre aujourd\'hui';
      if (d === 1) return 'Démarre demain';
      return `Démarre dans ${d} jours`;
    }
    case 'active': {
      const d = stats.remainingDays;
      if (d === 0) return 'Termine aujourd\'hui';
      if (d === 1) return 'Termine demain';
      return `En cours · ${d} jours restants`;
    }
    case 'past': {
      const d = -stats.daysToEnd;
      if (d === 0) return 'Terminée aujourd\'hui';
      if (d === 1) return 'Terminée hier';
      return `Terminée il y a ${d} jours`;
    }
  }
}

function projectStatusBadgeClass(stats) {
  if (stats.urgency === 'high') return 'badge-danger';
  if (stats.urgency === 'medium') return 'badge-accent';
  if (stats.phase === 'active') return 'badge-success';
  if (stats.phase === 'upcoming') return 'badge-primary';
  return 'badge-muted';
}

function projectGap(stats) {
  // Preparation gap: how far behind/ahead readiness is vs time elapsed.
  // Only meaningful for active projects (campaign already started).
  if (stats.phase !== 'active') return null;
  return stats.pct - stats.timePct;
}

function renderProjects(view) {
  const projects = state.projects || [];
  const decorated = projects.map(p => ({ p, s: projectStats(p) }));
  // Sort: upcoming first by days asc, then active by remaining asc, then past
  const PHASE_ORDER = { upcoming: 0, active: 1, undated: 2, past: 3 };
  decorated.sort((a, b) => {
    const pa = PHASE_ORDER[a.s.phase], pb = PHASE_ORDER[b.s.phase];
    if (pa !== pb) return pa - pb;
    if (a.s.phase === 'upcoming') return a.s.daysToStart - b.s.daysToStart;
    if (a.s.phase === 'active')   return a.s.remainingDays - b.s.remainingDays;
    if (a.s.phase === 'past')     return a.s.daysToEnd - b.s.daysToEnd;
    return a.p.name.localeCompare(b.p.name);
  });

  view.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Projets</h1>
        <div class="subtitle">Campagnes de tests. La date de début marque le démarrage des tests effectifs, la date de fin marque la clôture.</div>
      </div>
      <div class="actions">
        <button class="btn btn-primary" id="add-project" data-perm="projects:create">${ICON.plus}<span>Nouveau projet</span></button>
      </div>
    </div>

    ${projects.length === 0 ? emptyState('Aucun projet', 'Créez un projet pour planifier une campagne de tests avec un début, une fin et les plans à exécuter.') : `
      <div class="card-grid">
        ${decorated.map(({ p, s }) => renderProjectCard(p, s)).join('')}
      </div>
    `}
  `;

  document.getElementById('add-project').onclick = () => openProjectModal();
  view.querySelectorAll('[data-edit-project]').forEach(b => b.onclick = () => openProjectModal(b.dataset.editProject));
  view.querySelectorAll('[data-weekly-project]').forEach(b => b.onclick = () => openWeeklyReportModal(b.dataset.weeklyProject));  view.querySelectorAll('[data-delete-project]').forEach(b => b.onclick = () => {
    const pid = b.dataset.deleteProject;
    confirmDialog('Supprimer ce projet ? Les plans rattachés ne sont pas touchés (ils restent dans le catalogue).', () => {
      state.projects = state.projects.filter(p => p.id !== pid);
      save();
      renderProjects(view);
      toast('Projet supprimé');
    });
  });
}

function renderProjectCard(p, s) {
  const status = projectStatusLabel(s);
  const badgeClass = projectStatusBadgeClass(s);
  const gap = projectGap(s);

  return `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
        <div style="flex:1;min-width:0;">
          <h3 style="font-size:15px;line-height:1.35;margin:0;">${escapeHtml(p.name || '(sans nom)')}</h3>
          ${p.startDate || p.endDate ? `
            <div style="font-size:12px;color:var(--text-muted);margin-top:4px;">
              ${escapeHtml(p.startDate || '?')} → ${escapeHtml(p.endDate || '?')}
            </div>
          ` : ''}
        </div>
        <div style="display:flex;gap:2px;flex-shrink:0;">
          <button class="btn-icon btn-ghost" data-weekly-project="${p.id}" title="Weekly test progress report">${ICON.calendar}</button>
          <button class="btn-icon btn-ghost" data-edit-project="${p.id}" title="Modifier">${ICON.edit}</button>
          <button class="btn-icon btn-ghost" data-delete-project="${p.id}" title="Supprimer">${ICON.trash}</button>
        </div>
      </div>

      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:10px 0;">
        <span class="badge ${badgeClass}">${escapeHtml(status)}</span>
        ${s.criticalOpenAnomalies.length > 0 ? `<span class="badge badge-danger">${s.criticalOpenAnomalies.length} Blocker ouvert${s.criticalOpenAnomalies.length > 1 ? 's' : ''}</span>` : ''}
      </div>

      ${s.allCases.length > 0 ? `
        <div style="margin:12px 0;">
          <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-soft);margin-bottom:4px;">
            <span>Préparation</span>
            <span><strong style="color:var(--text);">${s.pct}%</strong> · ${s.ready}/${s.allCases.length} cas prêts</span>
          </div>
          <div class="progress-bar" style="height:6px;"><div style="width:${s.pct}%;background:${s.pct >= 80 ? 'var(--success)' : s.pct >= 50 ? 'var(--accent)' : 'var(--danger)'};"></div></div>
          ${gap !== null ? `
            <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">
              Écart vs avancement temporel : <strong style="color:${gap >= 0 ? 'var(--success)' : 'var(--danger)'};">${gap >= 0 ? '+' : ''}${gap} pts</strong>
            </div>
          ` : ''}
        </div>
      ` : ''}

      ${s.phase === 'active' || s.phase === 'past' ? `
        <div style="margin:12px 0;">
          <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-soft);margin-bottom:4px;">
            <span>Avancement temporel</span>
            <span><strong style="color:var(--text);">${s.timePct}%</strong> · ${s.elapsedDays}/${s.totalDays} jours</span>
          </div>
          <div class="progress-bar" style="height:6px;"><div style="width:${s.timePct}%;background:var(--primary);"></div></div>
        </div>
      ` : ''}

      <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:11.5px;color:var(--text-muted);padding-top:10px;border-top:1px solid var(--border);">
        <span>${s.linkedPlans.length} plan${s.linkedPlans.length !== 1 ? 's' : ''} lié${s.linkedPlans.length !== 1 ? 's' : ''}</span>
        <span>${s.allCases.length} cas uniques</span>
        ${s.automated > 0 ? `<span>${s.automated} auto</span>` : ''}
        ${s.totalTime > 0 ? `<span>${formatMin(s.totalTime)} d'effort</span>` : ''}
        ${s.openAnomalies.length > 0 ? `<span style="margin-left:auto;color:var(--accent);">${s.openAnomalies.length} anomalie${s.openAnomalies.length > 1 ? 's' : ''} ouverte${s.openAnomalies.length > 1 ? 's' : ''}</span>` : ''}
      </div>
    </div>
  `;
}

function openProjectModal(id) {
  const isNew = !id;
  const project = isNew
    ? { id: uid(), name: '', startDate: '', endDate: '', planIds: [] }
    : JSON.parse(JSON.stringify(state.projects.find(p => p.id === id)));
  if (!Array.isArray(project.planIds)) project.planIds = [];

  // Show planned plans grouped by their derived folder
  const plans = state.testPlans;

  openModal(isNew ? 'Nouveau projet' : 'Modifier le projet', `
    <div class="form-group">
      <label class="field-label">Nom du projet <span class="required">*</span></label>
      <input type="text" id="proj-name" value="${escapeHtml(project.name)}" placeholder="Ex. Migration SAP S/4 — Sprint 12">
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="field-label">Début des tests effectifs</label>
        <input type="date" id="proj-start" value="${escapeHtml(project.startDate)}">
        <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">Date à laquelle l'exécution des tests démarre.</div>
      </div>
      <div class="form-group">
        <label class="field-label">Fin de campagne</label>
        <input type="date" id="proj-end" value="${escapeHtml(project.endDate)}">
        <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">Date butoir de clôture.</div>
      </div>
    </div>

    <div class="form-group">
      <label class="field-label">Plans de tests rattachés <span class="hint">piochés dans le catalogue, réutilisables sur d'autres projets</span></label>
      ${plans.length === 0 ?
        '<p style="font-size:12.5px;color:var(--text-muted);">Aucun plan disponible. Créez-en dans l’onglet Plans.</p>' :
        `<div class="picker" id="proj-plans" style="max-height:280px;">
          ${plans.map(pl => {
            const meta = planMetadata(pl);
            const inOtherProjects = (state.projects || []).filter(other => other.id !== project.id && (other.planIds || []).includes(pl.id));
            return `
              <label class="picker-item">
                <input type="checkbox" value="${pl.id}" ${project.planIds.includes(pl.id) ? 'checked' : ''}>
                <span>${escapeHtml(planDisplayTitle(pl))}</span>
                <span class="meta">${meta.cases.length} cas${inOtherProjects.length > 0 ? ` · aussi dans ${inOtherProjects.length} projet${inOtherProjects.length > 1 ? 's' : ''}` : ''}</span>
              </label>
            `;
          }).join('')}
        </div>`}
    </div>
  `, `
    <button class="btn" data-close-modal>Annuler</button>
    <button class="btn btn-primary" id="proj-save">${isNew ? 'Créer' : 'Enregistrer'}</button>
  `, (body) => {
    body.querySelector('#proj-name').focus();
    document.getElementById('proj-save').onclick = () => {
      const name = body.querySelector('#proj-name').value.trim();
      if (!name) { toast('Le nom est requis'); return; }
      const startDate = body.querySelector('#proj-start').value;
      const endDate = body.querySelector('#proj-end').value;
      if (startDate && endDate && startDate > endDate) {
        toast('La date de fin doit être postérieure au début');
        return;
      }
      project.name = name;
      project.startDate = startDate;
      project.endDate = endDate;
      project.planIds = Array.from(body.querySelectorAll('#proj-plans input:checked')).map(i => i.value);
      if (isNew) {
        state.projects.push(project);
      } else {
        const idx = state.projects.findIndex(p => p.id === id);
        state.projects[idx] = project;
      }
      save();
      closeModal();
      switchTab('projects');
      toast(isNew ? 'Projet créé' : 'Projet modifié');
    };
  });
}

/* =====================================================================
   TESTERS — niveaux d'expertise et testeurs disponibles
   ===================================================================== */
function levelById(id) {
  return (state.testerLevels || []).find(l => l.id === id) || null;
}

function levelOrder(id) {
  const l = levelById(id);
  return l ? l.order : 0;
}

function sortedLevels() {
  return [...(state.testerLevels || [])].sort((a, b) => a.order - b.order);
}

/* Cases that a tester at the given level can execute.
   Rule: case without minLevel = anyone; otherwise the tester's level must be in the
   SAME division as the case's required level and its order must be >= the required order. */
function casesAccessibleTo(tester, cases) {
  const myLvl = levelById(tester.levelId);
  return (cases || []).filter(c => {
    if (!c.minLevelId) return true;
    if (!myLvl) return false;
    const reqLvl = levelById(c.minLevelId);
    if (!reqLvl) return false;
    if (reqLvl.divisionId && myLvl.divisionId && reqLvl.divisionId !== myLvl.divisionId) return false;
    return myLvl.order >= reqLvl.order;
  });
}

/* Required-level breakdown for a list of cases — for resource planning.
   Returns: [{ level: levelObj|null, count, time, cases: [] }] sorted by order asc. */
function levelBreakdown(cases) {
  const groups = new Map(); // key = levelId or '__none'
  cases.forEach(c => {
    const key = c.minLevelId || '__none';
    if (!groups.has(key)) groups.set(key, { count: 0, time: 0, cases: [] });
    const g = groups.get(key);
    g.count++;
    g.time += Number(c.estimatedTime) || 0;
    g.cases.push(c);
  });
  const result = [];
  if (groups.has('__none')) {
    result.push({ level: null, ...groups.get('__none') });
  }
  sortedLevels().forEach(lvl => {
    if (groups.has(lvl.id)) {
      result.push({ level: lvl, ...groups.get(lvl.id) });
    }
  });
  return result;
}

function renderTesters(view) {
  const levels = sortedLevels();
  const testers = state.testers || [];
  const divisions = state.businessDivisions || [];
  // Sous-onglets (people.js) : testeurs, acteurs et liens, compétences par projet, divisions, niveaux
  const sub = testersSubTab();

  // Counters per level
  const testerCountByLevel = {};
  testers.forEach(t => {
    const k = t.levelId || '__none';
    testerCountByLevel[k] = (testerCountByLevel[k] || 0) + 1;
  });
  const caseCountByMinLevel = {};
  state.testCases.forEach(c => {
    const k = c.minLevelId || '__none';
    caseCountByMinLevel[k] = (caseCountByMinLevel[k] || 0) + 1;
  });
  // Counters per division (multi: a tester/case may count toward multiple divisions)
  const testerCountByDivision = {};
  testers.forEach(t => {
    const ids = (t.divisionIds || []);
    if (ids.length === 0) {
      testerCountByDivision['__none'] = (testerCountByDivision['__none'] || 0) + 1;
    } else {
      ids.forEach(did => { testerCountByDivision[did] = (testerCountByDivision[did] || 0) + 1; });
    }
  });
  const caseCountByDivision = {};
  state.testCases.forEach(c => {
    const ids = (c.divisionIds || []);
    if (ids.length === 0) {
      caseCountByDivision['__none'] = (caseCountByDivision['__none'] || 0) + 1;
    } else {
      ids.forEach(did => { caseCountByDivision[did] = (caseCountByDivision[did] || 0) + 1; });
    }
  });

  // Group testers by level (for display)
  const grouped = new Map();
  levels.forEach(l => grouped.set(l.id, { level: l, items: [] }));
  grouped.set('__none', { level: null, items: [] });
  testers.forEach(t => {
    const k = t.levelId && grouped.has(t.levelId) ? t.levelId : '__none';
    grouped.get(k).items.push(t);
  });

  view.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Testeurs</h1>
        <div class="subtitle">L'équipe de test et ses compétences, les acteurs qui comptent pour la qualité et leurs liens, les divisions métier et les niveaux d'expertise.</div>
      </div>
      <div class="actions">
        ${sub === 'levels' ? `<button class="btn btn-primary" id="add-level" data-perm="testers:create">${ICON.plus}<span>Nouveau niveau</span></button>` : ''}
        ${sub === 'divisions' ? `<button class="btn btn-primary" id="add-division" data-perm="testers:create">${ICON.plus}<span>Nouvelle division</span></button>` : ''}
        ${sub === 'testers' ? `<button class="btn btn-primary" id="add-tester" data-perm="testers:create">${ICON.plus}<span>Nouveau testeur</span></button>` : ''}
      </div>
    </div>
    <div class="subtabs">${TESTERS_TABS.map(t => `<button class="subtab ${sub === t.id ? 'active' : ''}" data-testers-tab="${t.id}">${escapeHtml(t.label)}</button>`).join('')}</div>

    ${sub === 'divisions' ? `
    <div style="display:flex;align-items:center;gap:8px;margin:8px 0 12px;">
      <h2 style="margin:0;font-size:16px;letter-spacing:-0.01em;">Divisions métier</h2>
      <span style="font-size:12px;color:var(--text-muted);">${divisions.length} définie${divisions.length > 1 ? 's' : ''}</span>
    </div>
    ${divisions.length === 0 ? `
      <div style="padding:18px;text-align:center;background:var(--surface);border:1px dashed var(--border-strong);border-radius:var(--radius);margin-bottom:24px;">
        <div style="font-size:13px;color:var(--text-soft);margin-bottom:10px;">Aucune division définie. Par exemple : « Finance », « Call center », « RH ». Permet de filtrer les cas, suites, plans et testeurs par domaine métier.</div>
        <button class="btn btn-primary" id="add-division-empty" data-perm="testers:create">${ICON.plus}<span>Créer une division</span></button>
      </div>
    ` : `
      <div style="background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);overflow:hidden;margin-bottom:24px;">
        ${(() => {
          const tops = divisions.filter(d => !d.parentId);
          const rows = [];
          let i = 0;
          tops.forEach(top => {
            const subs = divisions.filter(d => d.parentId === top.id);
            const tCount = testerCountByDivision[top.id] || 0;
            const cCount = caseCountByDivision[top.id] || 0;
            const lvlCount = (state.testerLevels || []).filter(l => l.divisionId === top.id).length;
            rows.push(`
              <div style="display:grid;grid-template-columns:20px 1fr auto auto auto auto;gap:12px;padding:12px 14px;align-items:center;${i > 0 ? 'border-top:1px solid var(--border);' : ''}">
                <span style="color:var(--accent);">${ICON.briefcase}</span>
                <div style="font-weight:500;">${escapeHtml(top.name)}</div>
                <span class="badge badge-muted">${lvlCount} niveau${lvlCount > 1 ? 'x' : ''}</span>
                <span class="badge">${tCount} testeur${tCount > 1 ? 's' : ''}</span>
                <span class="badge ${cCount > 0 ? 'badge-primary' : 'badge-muted'}">${cCount} cas</span>
                <div style="display:flex;gap:2px;">
                  <button class="btn-icon btn-ghost" data-division-edit="${top.id}" title="Modifier">${ICON.edit}</button>
                  <button class="btn-icon btn-ghost" data-division-delete="${top.id}" title="Supprimer">${ICON.trash}</button>
                </div>
              </div>
            `);
            i++;
            subs.forEach(sub => {
              const stCount = testerCountByDivision[sub.id] || 0;
              const scCount = caseCountByDivision[sub.id] || 0;
              const slvlCount = (state.testerLevels || []).filter(l => l.divisionId === sub.id).length;
              rows.push(`
                <div style="display:grid;grid-template-columns:20px 1fr auto auto auto auto;gap:12px;padding:10px 14px 10px 36px;align-items:center;border-top:1px solid var(--border);background:var(--surface-soft, transparent);">
                  <span style="color:var(--text-muted);">↳</span>
                  <div style="font-weight:500;font-size:13.5px;">${escapeHtml(sub.name)}</div>
                  <span class="badge badge-muted">${slvlCount} niveau${slvlCount > 1 ? 'x' : ''}</span>
                  <span class="badge">${stCount} testeur${stCount > 1 ? 's' : ''}</span>
                  <span class="badge ${scCount > 0 ? 'badge-primary' : 'badge-muted'}">${scCount} cas</span>
                  <div style="display:flex;gap:2px;">
                    <button class="btn-icon btn-ghost" data-division-edit="${sub.id}" title="Modifier">${ICON.edit}</button>
                    <button class="btn-icon btn-ghost" data-division-delete="${sub.id}" title="Supprimer">${ICON.trash}</button>
                  </div>
                </div>
              `);
              i++;
            });
          });
          // Orphan sub-divisions whose parent no longer exists
          const orphans = divisions.filter(d => d.parentId && !divisions.find(x => x.id === d.parentId));
          orphans.forEach(o => {
            rows.push(`
              <div style="display:grid;grid-template-columns:20px 1fr auto auto auto auto;gap:12px;padding:12px 14px;align-items:center;border-top:1px solid var(--border);">
                <span style="color:var(--danger,#c0392b);">!</span>
                <div style="font-weight:500;">${escapeHtml(o.name)} <span style="font-size:11px;color:var(--text-muted);">(parent introuvable)</span></div>
                <span class="badge badge-muted">—</span>
                <span class="badge">—</span>
                <span class="badge badge-muted">—</span>
                <div style="display:flex;gap:2px;">
                  <button class="btn-icon btn-ghost" data-division-edit="${o.id}" title="Modifier">${ICON.edit}</button>
                  <button class="btn-icon btn-ghost" data-division-delete="${o.id}" title="Supprimer">${ICON.trash}</button>
                </div>
              </div>
            `);
          });
          return rows.join('');
        })()}
      </div>
    `}

    ` : ''}
    ${sub === 'levels' ? `
    <div style="display:flex;align-items:center;gap:8px;margin:8px 0 12px;">
      <h2 style="margin:0;font-size:16px;letter-spacing:-0.01em;">Niveaux d'expertise</h2>
      <span style="font-size:12px;color:var(--text-muted);">${levels.length} défini${levels.length > 1 ? 's' : ''}</span>
    </div>
    ${levels.length === 0 ? `
      <div style="padding:18px;text-align:center;background:var(--surface);border:1px dashed var(--border-strong);border-radius:var(--radius);margin-bottom:24px;">
        <div style="font-size:13px;color:var(--text-soft);margin-bottom:10px;">Aucun niveau défini. ${divisions.length === 0 ? 'Créez d\'abord une division, puis ses niveaux (par ex. « Niveau 1 — Manuel »).' : 'Créez des niveaux propres à chaque division (par ex. « Niveau 1 — Manuel »).'}</div>
        <button class="btn btn-primary" id="add-level-empty" data-perm="testers:create" ${divisions.length === 0 ? 'disabled' : ''}>${ICON.plus}<span>Créer un niveau</span></button>
      </div>
    ` : `
      ${(() => {
        // Group levels by division id. Levels with no/missing division go to a special bucket.
        const byDiv = new Map();
        const unassigned = [];
        levels.forEach(lvl => {
          const div = lvl.divisionId ? divisions.find(d => d.id === lvl.divisionId) : null;
          if (!div) { unassigned.push(lvl); return; }
          if (!byDiv.has(div.id)) byDiv.set(div.id, { div, items: [] });
          byDiv.get(div.id).items.push(lvl);
        });
        const renderLevelRow = (lvl, i, total) => {
          const tCount = testerCountByLevel[lvl.id] || 0;
          const cCount = caseCountByMinLevel[lvl.id] || 0;
          return `
            <div style="display:grid;grid-template-columns:60px 1fr auto auto auto;gap:12px;padding:10px 14px;align-items:center;${i > 0 ? 'border-top:1px solid var(--border);' : ''}">
              <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.04em;font-weight:600;">N° ${lvl.order}</div>
              <div style="font-weight:500;">${escapeHtml(lvl.name)}</div>
              <span class="badge">${tCount} testeur${tCount > 1 ? 's' : ''}</span>
              <span class="badge ${cCount > 0 ? 'badge-primary' : 'badge-muted'}">${cCount} cas requ${cCount > 1 ? 'ièrent' : 'iert'} ce niveau min.</span>
              <div style="display:flex;gap:2px;">
                <button class="btn-icon btn-ghost" data-level-up="${lvl.id}" ${i === 0 ? 'disabled' : ''} title="Monter">↑</button>
                <button class="btn-icon btn-ghost" data-level-down="${lvl.id}" ${i === total - 1 ? 'disabled' : ''} title="Descendre">↓</button>
                <button class="btn-icon btn-ghost" data-level-edit="${lvl.id}" title="Modifier">${ICON.edit}</button>
                <button class="btn-icon btn-ghost" data-level-delete="${lvl.id}" title="Supprimer">${ICON.trash}</button>
              </div>
            </div>
          `;
        };
        const groupBlocks = [];
        // Render groups by division tree order (top-level then subs).
        const tops = divisions.filter(d => !d.parentId);
        tops.forEach(top => {
          const visit = (div) => {
            if (byDiv.has(div.id)) {
              const { items } = byDiv.get(div.id);
              const sorted = items.sort((a, b) => a.order - b.order);
              const parent = div.parentId ? divisions.find(d => d.id === div.parentId) : null;
              const heading = parent ? `${escapeHtml(parent.name)} / ${escapeHtml(div.name)}` : escapeHtml(div.name);
              groupBlocks.push(`
                <div style="margin-bottom:14px;">
                  <div style="font-size:12px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.04em;font-weight:600;margin:0 0 6px 2px;">${ICON.briefcase} ${heading}</div>
                  <div style="background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);overflow:hidden;">
                    ${sorted.map((l, i) => renderLevelRow(l, i, sorted.length)).join('')}
                  </div>
                </div>
              `);
            }
          };
          visit(top);
          divisions.filter(d => d.parentId === top.id).forEach(visit);
        });
        if (unassigned.length > 0) {
          const sorted = unassigned.sort((a, b) => a.order - b.order);
          groupBlocks.push(`
            <div style="margin-bottom:14px;">
              <div style="font-size:12px;color:var(--danger,#c0392b);text-transform:uppercase;letter-spacing:0.04em;font-weight:600;margin:0 0 6px 2px;">Niveaux sans division — à réassigner</div>
              <div style="background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);overflow:hidden;">
                ${sorted.map((l, i) => renderLevelRow(l, i, sorted.length)).join('')}
              </div>
            </div>
          `);
        }
        return groupBlocks.join('') || '<div style="font-size:12.5px;color:var(--text-muted);margin-bottom:24px;">Aucun niveau affecté à une division.</div>';
      })()}
    `}

    ` : ''}
    ${sub === 'testers' ? `
    <div style="display:flex;align-items:center;gap:8px;margin:8px 0 12px;">
      <h2 style="margin:0;font-size:16px;letter-spacing:-0.01em;">Testeurs</h2>
      <span style="font-size:12px;color:var(--text-muted);">${testers.length} défini${testers.length > 1 ? 's' : ''}</span>
    </div>
    ${testers.length === 0 ? emptyState('Aucun testeur', 'Ajoutez les testeurs de votre équipe et associez-les à un niveau d\'expertise.') : `
      ${[...grouped.values()].filter(g => g.items.length > 0).map(g => `
        <div class="folder-section">
          <div class="folder-header">
            ${ICON.users}
            <span>${g.level ? escapeHtml(g.level.name) : 'Sans niveau'}</span>
            <span class="count">${g.items.length}</span>
          </div>
          <div class="card-grid">
            ${g.items.map(t => `
              <div class="card ppl-card" data-tester-card="${t.id}" title="Ouvrir la fiche">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                  <h3 style="font-size:15px;flex:1;line-height:1.35;margin:0;">${escapeHtml(t.name || '(sans nom)')}</h3>
                  <div style="display:flex;gap:2px;flex-shrink:0;">
                    <button class="btn-icon btn-ghost" data-tester-edit="${t.id}" title="Modifier">${ICON.edit}</button>
                    <button class="btn-icon btn-ghost" data-tester-delete="${t.id}" title="Supprimer">${ICON.trash}</button>
                  </div>
                </div>
                <div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:4px;">
                  <span class="badge ${testerKind(t) ? (isInternalTester(t) ? 'badge-primary' : 'badge-accent') : 'badge-warning'}" style="font-size:11px;">${escapeHtml(testerKind(t) ? testerKind(t).label : 'Type à préciser')}</span>
                  ${t.role ? `<span class="badge" style="font-size:11px;">${escapeHtml(t.role)}</span>` : ''}
                  ${t.company ? `<span class="badge" style="font-size:11px;">${escapeHtml(t.company)}</span>` : ''}
                  ${relationsOf('t:' + t.id).length ? `<span class="badge badge-muted" style="font-size:11px;">${relationsOf('t:' + t.id).length} lien${relationsOf('t:' + t.id).length > 1 ? 's' : ''}</span>` : ''}
                </div>
                ${isInternalTester(t) && hasSkills(t) ? `<div class="ppl-mini">${skillsRadarSvg([{ values: t.skills, color: RADAR_COLORS.tester }], { size: 92, labels: false })}
                  <div style="font-size:12px;color:var(--text-soft);">${(() => { const s = ISTQB_SKILLS.filter(x => skillVal(t, x.id) >= 3).map(x => x.short); return s.length ? 'Forces : ' + escapeHtml(s.join(', ')) : 'Compétences évaluées'; })()}</div></div>` : ''}
                ${(() => {
                  const divs = (t.divisionIds || []).map(did => (state.businessDivisions || []).find(d => d.id === did)).filter(Boolean);
                  if (divs.length === 0) return '';
                  return `<div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:4px;">${divs.map(d => `<span class="badge badge-accent" style="font-size:11px;">${ICON.briefcase} ${escapeHtml(d.name)}</span>`).join('')}</div>`;
                })()}
                ${t.notes ? `<p style="font-size:12.5px;color:var(--text-soft);margin:8px 0 0;line-height:1.5;">${escapeHtml(t.notes)}</p>` : ''}
                ${(() => {
                  const accessible = t.levelId ? casesAccessibleTo(t, state.testCases) : [];
                  return t.levelId ? `
                    <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border);font-size:12px;color:var(--text-muted);">
                      Peut exécuter <strong style="color:var(--text);">${accessible.length}</strong> / ${state.testCases.length} cas du catalogue
                    </div>
                  ` : '';
                })()}
              </div>
            `).join('')}
          </div>
        </div>
      `).join('')}
    `}
    ` : ''}
    ${sub === 'actors' || sub === 'skills' ? '<div id="people-sub"></div>' : ''}
  `;

  view.querySelectorAll('[data-testers-tab]').forEach(b => b.onclick = () => { setTestersSubTab(b.dataset.testersTab); renderTesters(view); });
  const peopleSub = view.querySelector('#people-sub');
  if (peopleSub) { if (sub === 'actors') renderActors(peopleSub); else renderProjectSkills(peopleSub); }

  // Wire level handlers
  const addLevelHandler = () => {
    if ((state.businessDivisions || []).length === 0) {
      toast('Créez d\'abord une division métier');
      return;
    }
    openLevelModal();
  };
  if (document.getElementById('add-level')) document.getElementById('add-level').onclick = addLevelHandler;
  if (document.getElementById('add-level-empty')) document.getElementById('add-level-empty').onclick = addLevelHandler;
  if (document.getElementById('add-tester')) document.getElementById('add-tester').onclick = () => openTesterModal();
  view.querySelectorAll('[data-level-edit]').forEach(b => b.onclick = () => openLevelModal(b.dataset.levelEdit));
  view.querySelectorAll('[data-level-delete]').forEach(b => b.onclick = () => {
    const lid = b.dataset.levelDelete;
    const tCount = testerCountByLevel[lid] || 0;
    const cCount = caseCountByMinLevel[lid] || 0;
    let msg = 'Supprimer ce niveau ?';
    if (tCount > 0 || cCount > 0) {
      msg += ` ${tCount} testeur${tCount > 1 ? 's seront' : ' sera'} sans niveau et ${cCount} cas perdr${cCount > 1 ? 'ont' : 'a'} leur exigence.`;
    }
    confirmDialog(msg, () => {
      state.testerLevels = state.testerLevels.filter(l => l.id !== lid);
      state.testers.forEach(t => { if (t.levelId === lid) t.levelId = null; });
      state.testCases.forEach(c => { if (c.minLevelId === lid) c.minLevelId = null; });
      save();
      renderTesters(view);
      toast('Niveau supprimé');
    });
  });
  view.querySelectorAll('[data-level-up]').forEach(b => b.onclick = () => moveLevel(b.dataset.levelUp, -1, view));
  view.querySelectorAll('[data-level-down]').forEach(b => b.onclick = () => moveLevel(b.dataset.levelDown, 1, view));

  // Wire division handlers
  const addDivisionHandler = () => openDivisionModal();
  if (document.getElementById('add-division')) document.getElementById('add-division').onclick = addDivisionHandler;
  if (document.getElementById('add-division-empty')) document.getElementById('add-division-empty').onclick = addDivisionHandler;
  view.querySelectorAll('[data-division-edit]').forEach(b => b.onclick = () => openDivisionModal(b.dataset.divisionEdit));
  view.querySelectorAll('[data-division-delete]').forEach(b => b.onclick = () => {
    const did = b.dataset.divisionDelete;
    const subIds = (state.businessDivisions || []).filter(d => d.parentId === did).map(d => d.id);
    const allIds = [did, ...subIds];
    const tCount = allIds.reduce((s, i) => s + (testerCountByDivision[i] || 0), 0);
    const cCount = allIds.reduce((s, i) => s + (caseCountByDivision[i] || 0), 0);
    const lCount = (state.testerLevels || []).filter(l => allIds.includes(l.divisionId)).length;
    let msg = subIds.length > 0
      ? `Supprimer cette division ainsi que ses ${subIds.length} sous-division${subIds.length > 1 ? 's' : ''} ?`
      : 'Supprimer cette division ?';
    const bits = [];
    if (lCount > 0) bits.push(`${lCount} niveau${lCount > 1 ? 'x seront supprimés' : ' sera supprimé'}`);
    if (tCount > 0) bits.push(`${tCount} testeur${tCount > 1 ? 's perdront' : ' perdra'} leur spécialité`);
    if (cCount > 0) bits.push(`${cCount} cas perdr${cCount > 1 ? 'ont' : 'a'} leur catégorie métier`);
    if (bits.length) msg += ' ' + bits.join(', ') + '.';
    confirmDialog(msg, () => {
      try {
        const removeSet = new Set(allIds);
        state.businessDivisions = state.businessDivisions.filter(d => !removeSet.has(d.id));
        // Cascade: remove levels of those divisions, and clear any tester/case that referenced those levels.
        const removedLevelIds = new Set((state.testerLevels || []).filter(l => removeSet.has(l.divisionId)).map(l => l.id));
        state.testerLevels = (state.testerLevels || []).filter(l => !removeSet.has(l.divisionId));
        state.testers.forEach(t => { if (removedLevelIds.has(t.levelId)) t.levelId = null; });
        state.testCases.forEach(c => { if (removedLevelIds.has(c.minLevelId)) c.minLevelId = null; });
        // Strip the division ids from all collections.
        const stripFromArray = (arr) => arr.filter(x => !removeSet.has(x));
        state.testers.forEach(t => { t.divisionIds = stripFromArray(t.divisionIds || []); });
        state.testCases.forEach(c => { c.divisionIds = stripFromArray(c.divisionIds || []); });
        state.testSuites.forEach(s => { s.divisionIds = stripFromArray(s.divisionIds || []); });
        state.testPlans.forEach(p => { p.divisionIds = stripFromArray(p.divisionIds || []); });
        renderTesters(view);
        toast(subIds.length > 0 ? 'Divisions supprimées' : 'Division supprimée');
        save().catch(e => { console.error('Save after division delete failed', e); toast('Erreur de sauvegarde'); });
      } catch (e) {
        console.error('Division delete failed', e);
        toast('Erreur : ' + (e.message || 'suppression échouée'));
      }
    });
  });

  // Wire tester handlers
  view.querySelectorAll('[data-tester-edit]').forEach(b => b.onclick = () => openTesterModal(b.dataset.testerEdit));
  view.querySelectorAll('[data-tester-card]').forEach(card => card.onclick = (e) => {
    if (e.target.closest('button, a, input')) return;
    openTesterSheet(card.dataset.testerCard);
  });
  view.querySelectorAll('[data-tester-delete]').forEach(b => b.onclick = () => {
    confirmDialog('Supprimer ce testeur ? Ses liens avec d’autres personnes et sa place dans les équipes de projet seront retirés.', () => {
      state.testers = state.testers.filter(t => t.id !== b.dataset.testerDelete);
      peopleCleanup('t:' + b.dataset.testerDelete);
      save();
      renderTesters(view);
      toast('Testeur supprimé');
    });
  });
}

function moveLevel(id, dir, view) {
  const me = (state.testerLevels || []).find(l => l.id === id);
  if (!me) return;
  // Move within the same division scope so reordering matches the grouped display.
  const scope = sortedLevels().filter(l => l.divisionId === me.divisionId);
  const idx = scope.findIndex(l => l.id === id);
  const swapWith = idx + dir;
  if (idx < 0 || swapWith < 0 || swapWith >= scope.length) return;
  const a = scope[idx], b = scope[swapWith];
  const tmp = a.order; a.order = b.order; b.order = tmp;
  save();
  renderTesters(view);
}

function openLevelModal(id) {
  const isNew = !id;
  const level = isNew
    ? { id: uid(), name: '', divisionId: null, order: ((state.testerLevels || []).reduce((m, l) => Math.max(m, l.order || 0), 0) + 1) }
    : JSON.parse(JSON.stringify(state.testerLevels.find(l => l.id === id)));
  if (typeof level.divisionId === 'undefined') level.divisionId = null;

  const divisions = (state.businessDivisions || []);
  if (divisions.length === 0) {
    toast('Créez d\'abord une division métier');
    return;
  }

  openModal(isNew ? 'Nouveau niveau' : 'Modifier le niveau', `
    <div class="form-group">
      <label class="field-label">Division métier <span class="required">*</span></label>
      <select id="lvl-division">
        <option value="">— Choisir une division —</option>
        ${divisionOptionsForLevel(level.divisionId)}
      </select>
      <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">Le niveau ne s'appliquera qu'aux testeurs de cette division (ou de ses sous-divisions).</div>
    </div>
    <div class="form-group">
      <label class="field-label">Libellé du niveau <span class="required">*</span></label>
      <input type="text" id="lvl-name" value="${escapeHtml(level.name)}" placeholder="Ex. Niveau 2 — Automaticien">
      <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">Le numéro d'ordre est géré séparément (boutons ↑↓ dans la liste). Un testeur d'un niveau supérieur peut exécuter les cas exigeant un niveau inférieur.</div>
    </div>
  `, `
    <button class="btn" data-close-modal>Annuler</button>
    <button class="btn btn-primary" id="lvl-save">${isNew ? 'Créer' : 'Enregistrer'}</button>
  `, (body) => {
    body.querySelector('#lvl-name').focus();
    document.getElementById('lvl-save').onclick = () => {
      const name = body.querySelector('#lvl-name').value.trim();
      if (!name) { toast('Le libellé est requis'); return; }
      const divisionId = body.querySelector('#lvl-division').value;
      if (!divisionId) { toast('Sélectionnez une division'); return; }
      level.name = name;
      level.divisionId = divisionId;
      if (isNew) {
        state.testerLevels.push(level);
      } else {
        const idx = state.testerLevels.findIndex(l => l.id === id);
        state.testerLevels[idx] = level;
      }
      save();
      closeModal();
      switchTab('testers');
      toast(isNew ? 'Niveau créé' : 'Niveau modifié');
    };
  });
}

/* Build <option> tags for selecting a division when creating a level.
   Top-level divisions appear as group headers; sub-divisions appear indented. */
function divisionOptionsForLevel(selectedId) {
  const divs = state.businessDivisions || [];
  const tops = divs.filter(d => !d.parentId);
  return tops.map(top => {
    const subs = divs.filter(d => d.parentId === top.id);
    const topOpt = `<option value="${top.id}" ${selectedId === top.id ? 'selected' : ''}>${escapeHtml(top.name)}</option>`;
    const subOpts = subs.map(s => `<option value="${s.id}" ${selectedId === s.id ? 'selected' : ''}>&nbsp;&nbsp;↳ ${escapeHtml(top.name)} / ${escapeHtml(s.name)}</option>`).join('');
    return topOpt + subOpts;
  }).join('');
}

function openDivisionModal(id) {
  const isNew = !id;
  const division = isNew
    ? { id: uid(), name: '', parentId: null }
    : JSON.parse(JSON.stringify(state.businessDivisions.find(d => d.id === id)));
  if (typeof division.parentId === 'undefined') division.parentId = null;

  // Eligible parents = top-level divisions, excluding self and any division that already has children
  // (because we enforce 1-level depth).
  const allDivs = state.businessDivisions || [];
  const hasChildren = (did) => allDivs.some(d => d.parentId === did);
  const eligibleParents = allDivs.filter(d => !d.parentId && d.id !== division.id);
  // If editing a division that already has children, it must remain top-level.
  const mustBeTopLevel = !isNew && hasChildren(division.id);

  openModal(isNew ? 'Nouvelle division métier' : 'Modifier la division', `
    <div class="form-group">
      <label class="field-label">Libellé <span class="required">*</span></label>
      <input type="text" id="div-name" value="${escapeHtml(division.name)}" placeholder="Ex. Finance, Call center, Logistique">
    </div>
    <div class="form-group">
      <label class="field-label">Division parente <span class="hint">${mustBeTopLevel ? 'cette division a des sous-divisions, elle doit rester de haut niveau' : 'optionnel — laisser vide pour une division de haut niveau'}</span></label>
      <select id="div-parent" ${mustBeTopLevel ? 'disabled' : ''}>
        <option value="">— Aucune (division de haut niveau) —</option>
        ${eligibleParents.map(p => `<option value="${p.id}" ${division.parentId === p.id ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('')}
      </select>
      <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">Une sous-division est limitée à un seul niveau de profondeur.</div>
    </div>
  `, `
    <button class="btn" data-close-modal>Annuler</button>
    <button class="btn btn-primary" id="div-save">${isNew ? 'Créer' : 'Enregistrer'}</button>
  `, (body) => {
    body.querySelector('#div-name').focus();
    document.getElementById('div-save').onclick = () => {
      const name = body.querySelector('#div-name').value.trim();
      if (!name) { toast('Le libellé est requis'); return; }
      const parentSel = body.querySelector('#div-parent');
      const parentId = (parentSel && !parentSel.disabled) ? (parentSel.value || null) : (division.parentId || null);
      division.name = name;
      division.parentId = parentId;
      if (isNew) {
        state.businessDivisions.push(division);
      } else {
        const idx = state.businessDivisions.findIndex(d => d.id === id);
        state.businessDivisions[idx] = division;
      }
      save();
      closeModal();
      switchTab('testers');
      toast(isNew ? 'Division créée' : 'Division modifiée');
    };
  });
}

function openTesterModal(id) {
  const isNew = !id;
  const tester = isNew
    ? { id: uid(), name: '', levelId: '', divisionIds: [], notes: '' }
    : JSON.parse(JSON.stringify(state.testers.find(t => t.id === id)));
  if (!Array.isArray(tester.divisionIds)) {
    tester.divisionIds = tester.divisionId ? [tester.divisionId] : [];
    delete tester.divisionId;
  }

  const allDivs = state.businessDivisions || [];
  const topDivs = allDivs.filter(d => !d.parentId);

  openModal(isNew ? 'Nouveau testeur' : 'Modifier le testeur', `
    <div class="form-group">
      <label class="field-label">Nom <span class="required">*</span></label>
      <input type="text" id="tst-name" value="${escapeHtml(tester.name)}" placeholder="Ex. Jean Dupont">
    </div>
    ${testerExtraFieldsHtml(tester)}
    <div class="form-group">
      <label class="field-label">Divisions métier <span class="hint">${allDivs.length === 0 ? 'pas de division définie' : 'multi-sélection · spécialités (divisions et sous-divisions)'}</span></label>
      ${allDivs.length === 0
        ? '<p style="font-size:12.5px;color:var(--text-muted);margin:0;">Pas de division définie. Le testeur sera considéré comme polyvalent.</p>'
        : `<div id="tst-divisions" style="display:flex;flex-direction:column;gap:8px;">
            ${topDivs.map(top => {
              const subs = allDivs.filter(d => d.parentId === top.id);
              return `
                <div style="border:1px solid var(--border);border-radius:var(--radius);padding:8px 10px;">
                  <label class="check-pill ${(tester.divisionIds || []).includes(top.id) ? 'checked' : ''}" style="margin-bottom:${subs.length ? '6px' : '0'};">
                    <input type="checkbox" value="${top.id}" ${(tester.divisionIds || []).includes(top.id) ? 'checked' : ''}>
                    <span><strong>${escapeHtml(top.name)}</strong></span>
                  </label>
                  ${subs.length ? `
                    <div style="display:flex;flex-wrap:wrap;gap:6px;padding-left:14px;">
                      ${subs.map(s => `
                        <label class="check-pill ${(tester.divisionIds || []).includes(s.id) ? 'checked' : ''}" style="font-size:12px;">
                          <input type="checkbox" value="${s.id}" ${(tester.divisionIds || []).includes(s.id) ? 'checked' : ''}>
                          <span>↳ ${escapeHtml(s.name)}</span>
                        </label>
                      `).join('')}
                    </div>` : ''}
                </div>
              `;
            }).join('')}
          </div>
          <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">Aucune sélection = polyvalent (toutes divisions)</div>`}
    </div>
    <div class="form-group">
      <label class="field-label">Niveau <span class="hint" id="tst-level-hint">optionnel · dépend des divisions sélectionnées</span></label>
      <select id="tst-level"></select>
    </div>
    <div class="form-group">
      <label class="field-label">Notes <span class="hint">disponibilités, contraintes, etc.</span></label>
      <textarea id="tst-notes" rows="3" placeholder="Ex. Disponible mardi-jeudi. Spécialiste API REST.">${escapeHtml(tester.notes)}</textarea>
    </div>
  `, `
    <button class="btn" data-close-modal>Annuler</button>
    <button class="btn btn-primary" id="tst-save">${isNew ? 'Créer' : 'Enregistrer'}</button>
  `, (body) => {
    document.getElementById('modal').classList.add('modal-wide');
    body.querySelector('#tst-name').focus();
    const readExtra = wireTesterExtraFields(body, tester); // type, fonction, société, compétences (people.js)

    // Compute the level options available for a given set of selected division ids.
    // Eligible = levels whose divisionId is in the selected set or is the PARENT of a selected sub-division.
    const refreshLevels = () => {
      const selected = Array.from(body.querySelectorAll('#tst-divisions input:checked')).map(i => i.value);
      const eligibleDivIds = new Set(selected);
      selected.forEach(did => {
        const d = allDivs.find(x => x.id === did);
        if (d && d.parentId) eligibleDivIds.add(d.parentId);
      });
      const sel = body.querySelector('#tst-level');
      const hint = body.querySelector('#tst-level-hint');
      const eligibleLevels = sortedLevels().filter(l => l.divisionId && eligibleDivIds.has(l.divisionId));
      // Keep current level if still eligible.
      const keep = eligibleLevels.some(l => l.id === tester.levelId) ? tester.levelId : '';
      tester.levelId = keep || tester.levelId; // don't clobber until save
      if (eligibleLevels.length === 0) {
        sel.innerHTML = '<option value="">— Aucun niveau disponible —</option>';
        sel.disabled = true;
        hint.textContent = selected.length === 0
          ? 'sélectionnez une division pour voir les niveaux disponibles'
          : 'aucun niveau défini pour les divisions sélectionnées';
      } else {
        sel.disabled = false;
        // Group eligible levels by their division for readability.
        const groups = new Map();
        eligibleLevels.forEach(l => {
          if (!groups.has(l.divisionId)) groups.set(l.divisionId, []);
          groups.get(l.divisionId).push(l);
        });
        const optGroups = [...groups.entries()].map(([divId, lvls]) => {
          const d = allDivs.find(x => x.id === divId);
          const label = d ? d.name : '—';
          return `<optgroup label="${escapeHtml(label)}">${lvls.map(l => `<option value="${l.id}" ${keep === l.id ? 'selected' : ''}>${escapeHtml(l.name)}</option>`).join('')}</optgroup>`;
        }).join('');
        sel.innerHTML = `<option value="">— Sans niveau —</option>${optGroups}`;
        hint.textContent = 'optionnel · laissez vide pour un testeur sans niveau';
      }
    };

    // Wire division pills (any input toggle should refresh levels)
    body.querySelectorAll('#tst-divisions .check-pill').forEach(pill => {
      pill.addEventListener('click', (ev) => {
        ev.preventDefault();
        const cb = pill.querySelector('input');
        cb.checked = !cb.checked;
        pill.classList.toggle('checked', cb.checked);
        refreshLevels();
      });
    });
    refreshLevels();

    document.getElementById('tst-save').onclick = () => {
      const name = body.querySelector('#tst-name').value.trim();
      if (!name) { toast('Le nom est requis'); return; }
      tester.name = name;
      tester.levelId = body.querySelector('#tst-level').value || null;
      tester.divisionIds = Array.from(body.querySelectorAll('#tst-divisions input:checked')).map(i => i.value);
      tester.notes = body.querySelector('#tst-notes').value.trim();
      readExtra();
      if (isNew) {
        state.testers.push(tester);
      } else {
        const idx = state.testers.findIndex(t => t.id === id);
        state.testers[idx] = tester;
      }
      save();
      closeModal();
      switchTab('testers');
      toast(isNew ? 'Testeur créé' : 'Testeur modifié');
    };
  });
}

function renderDataTablesUsed(cases) {
  // Walk all expanded steps (block refs resolved), group referenced columnIds by tableId
  const refsByTable = new Map();
  (cases || []).forEach(c => {
    expandSteps(c.steps).forEach(s => {
      const refs = [
        ...extractVariables(s.action || ''),
        ...extractVariables(s.expected || '')
      ];
      refs.forEach(r => {
        if (!refsByTable.has(r.tableId)) refsByTable.set(r.tableId, new Set());
        refsByTable.get(r.tableId).add(r.columnId);
      });
    });
  });
  if (refsByTable.size === 0) return '';

  return `
    <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border);">
      <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.04em;font-weight:600;margin-bottom:6px;">${ICON.table} Données nécessaires</div>
      <div style="display:flex;flex-direction:column;gap:6px;">
        ${[...refsByTable].map(([tid, colIds]) => {
          const t = (state.dataTables || []).find(x => x.id === tid);
          if (!t) {
            return `<div style="font-size:12px;color:#8a3a2c;">
              <strong>Table supprimée</strong> · ${colIds.size} variable${colIds.size > 1 ? 's' : ''} référencée${colIds.size > 1 ? 's' : ''}
            </div>`;
          }
          // Resolve each used column id → name; mark unresolved as missing
          const usedCols = [...colIds].map(cid => {
            const col = (t.columns || []).find(c => c.id === cid);
            return col ? { name: col.name, missing: false } : { name: '?', missing: true };
          });
          const rowCount = (t.rows || []).length;
          return `
            <div style="font-size:12px;line-height:1.6;">
              <strong style="color:var(--text);">${escapeHtml(t.name)}</strong>
              <span style="color:var(--text-muted);"> · ${rowCount} ligne${rowCount > 1 ? 's' : ''}</span>
              <div style="margin-top:3px;display:flex;flex-wrap:wrap;gap:3px;">
                ${usedCols.map(c => `<span class="var-pill ${c.missing ? 'missing' : ''}" style="font-size:11px;padding:0 6px;">${escapeHtml(c.name)}</span>`).join('')}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderLevelBreakdown(cases) {  if ((state.testerLevels || []).length === 0) return '';
  const breakdown = levelBreakdown(cases);
  if (breakdown.length === 0) return '';
  const hasAnyLevel = breakdown.some(b => b.level !== null);
  if (!hasAnyLevel) return ''; // nothing to show if no case has a min level
  return `
    <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border);">
      <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.04em;font-weight:600;margin-bottom:6px;">${ICON.users} Ressources testeurs requises</div>
      <div style="display:flex;flex-direction:column;gap:4px;">
        ${breakdown.map(b => {
          const label = b.level ? b.level.name : 'Tous niveaux (sans exigence)';
          const timeStr = b.time ? ` · ${formatMin(b.time)}` : '';
          const cls = b.level ? 'badge-primary' : 'badge-muted';
          return `<div style="display:flex;align-items:center;gap:8px;font-size:12px;">
            <span class="badge ${cls}" style="font-size:10.5px;">≥ ${escapeHtml(label)}</span>
            <span style="color:var(--text-soft);">${b.count} cas${timeStr}</span>
          </div>`;
        }).join('')}
      </div>
    </div>
  `;
}

/* =====================================================================
   DATA TABLES — variables réutilisables dans les étapes des cas de tests
   ===================================================================== */
function findColumn(tableId, columnId) {
  const table = (state.dataTables || []).find(t => t.id === tableId);
  if (!table) return null;
  const column = (table.columns || []).find(c => c.id === columnId);
  return column ? { table, column } : null;
}

/* Parse {{tableId.columnId}} placeholders from text */
function extractVariables(text) {
  const refs = [];
  if (!text) return refs;
  const re = /\{\{([^}.]+)\.([^}]+)\}\}/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    refs.push({ tableId: m[1], columnId: m[2] });
  }
  return refs;
}

/* Returns deduped Set of table IDs referenced by all given cases (across action+expected) */
function tablesUsedByCases(cases) {
  const ids = new Set();
  (cases || []).forEach(c => {
    expandSteps(c.steps).forEach(s => {
      extractVariables(s.action || '').forEach(v => ids.add(v.tableId));
      extractVariables(s.expected || '').forEach(v => ids.add(v.tableId));
    });
  });
  return ids;
}

/* Returns Map<tableId, Set<columnId>> of all variables referenced by a single case
   (across all expanded steps, action + expected). Empty map if none. */
function requiredColumnsForCase(c) {
  const map = new Map();
  if (!c) return map;
  expandSteps(c.steps).forEach(s => {
    [s.action || '', s.expected || ''].forEach(text => {
      extractVariables(text).forEach(v => {
        if (!map.has(v.tableId)) map.set(v.tableId, new Set());
        map.get(v.tableId).add(v.columnId);
      });
    });
  });
  return map;
}

/* Returns the list of cases attached to a plan-item (case or suite). */
function casesOfPlanItem(item) {
  if (!item) return [];
  if (item.type === 'case') {
    const c = state.testCases.find(x => x.id === item.id);
    return c ? [c] : [];
  }
  if (item.type === 'suite') {
    const s = state.testSuites.find(x => x.id === item.id);
    if (!s) return [];
    return (s.testCaseIds || []).map(cid => state.testCases.find(x => x.id === cid)).filter(Boolean);
  }
  return [];
}

/* For a given table and a Set of required column ids, returns the indices
   of rows where every required column has a non-empty value (!= ""). */
function validRowIndices(table, requiredColumnIds) {
  if (!table || !Array.isArray(table.rows)) return [];
  const cols = Array.from(requiredColumnIds || []);
  const out = [];
  table.rows.forEach((r, i) => {
    const ok = cols.every(cid => {
      const v = r[cid];
      return typeof v === 'string' ? v.trim() !== '' : (v !== undefined && v !== null && v !== '');
    });
    if (ok) out.push(i);
  });
  return out;
}

/* Resolves the effective row selection for one case under a plan-item.
   Returns Map<tableId, number[]> with row indices to use.
   - Looks up item.dataSelections[caseId][tableId] if set
   - Otherwise defaults to all valid rows (rows where required columns are non-empty)
*/
function effectiveSelectionForCase(item, c) {
  const result = new Map();
  if (!c) return result;
  const required = requiredColumnsForCase(c);
  required.forEach((cols, tableId) => {
    const table = (state.dataTables || []).find(t => t.id === tableId);
    if (!table) { result.set(tableId, []); return; }
    const valid = validRowIndices(table, cols);
    const sel = item && item.dataSelections && item.dataSelections[c.id] && item.dataSelections[c.id][tableId];
    if (Array.isArray(sel)) {
      // Keep only indices that are still valid
      const validSet = new Set(valid);
      result.set(tableId, sel.filter(i => validSet.has(i)));
    } else {
      result.set(tableId, valid.slice());
    }
  });
  return result;
}

/* For a given plan, return a map caseId → Map<tableId, number[]> of effective
   row indices selected for that case. First plan-item containing the case wins
   (matches the dedupe=true semantics used by the checklist). */
function planEffectiveSelections(plan) {
  const out = new Map();
  (plan.items || []).forEach(item => {
    casesOfPlanItem(item).forEach(c => {
      if (out.has(c.id)) return;
      out.set(c.id, effectiveSelectionForCase(item, c));
    });
  });
  return out;
}

/* Render text as HTML with var pills — used for read-only display (checklist, spec) */
function renderStepText(text) {
  if (!text) return '';
  const escaped = escapeHtml(text);
  return escaped.replace(/\{\{([^}.]+)\.([^}]+)\}\}/g, (m, tid, cid) => {
    const found = findColumn(tid, cid);
    if (!found) return `<span class="var-pill missing" title="Variable supprimée">?</span>`;
    return `<span class="var-pill" title="${escapeHtml(found.table.name + ' → ' + found.column.name)}">${escapeHtml(found.column.name)}</span>`;
  });
}

/* Render text as HTML for contenteditable (pills are atomic, contenteditable=false) */
function renderEditableContent(text) {
  if (!text) return '';
  const escaped = escapeHtml(text);
  return escaped
    .replace(/\{\{([^}.]+)\.([^}]+)\}\}/g, (m, tid, cid) => {
      const found = findColumn(tid, cid);
      const label = found ? found.column.name : '?';
      const tooltip = found ? `${found.table.name} → ${found.column.name}` : 'Variable supprimée';
      const cls = found ? 'var-pill' : 'var-pill missing';
      return `<span class="${cls}" contenteditable="false" data-ref="${escapeHtml(tid + '.' + cid)}" title="${escapeHtml(tooltip)}">${escapeHtml(label)}</span>`;
    })
    .replace(/\n/g, '<br>');
}

/* Walk contenteditable div nodes, building plain text with {{...}} placeholders */
function serializeEditable(node) {
  let result = '';
  node.childNodes.forEach(child => {
    if (child.nodeType === Node.TEXT_NODE) {
      // Replace non-breaking space with regular space, normalize
      result += (child.textContent || '').replace(/\u00A0/g, ' ');
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      if (child.classList && child.classList.contains('var-pill')) {
        const ref = child.dataset.ref || '';
        if (ref) result += `{{${ref}}}`;
      } else if (child.tagName === 'BR') {
        result += '\n';
      } else if (child.tagName === 'DIV' || child.tagName === 'P') {
        // Browsers wrap line breaks in divs in contenteditable
        if (result && !result.endsWith('\n')) result += '\n';
        result += serializeEditable(child);
      } else {
        result += serializeEditable(child);
      }
    }
  });
  return result;
}

/* Insert a variable pill at the current cursor position inside a target editable */
function insertVarPill(targetDiv, tableId, columnId) {
  const found = findColumn(tableId, columnId);
  if (!found || !targetDiv) return;
  const span = document.createElement('span');
  span.className = 'var-pill';
  span.contentEditable = 'false';
  span.dataset.ref = `${tableId}.${columnId}`;
  span.title = `${found.table.name} → ${found.column.name}`;
  span.textContent = found.column.name;
  // Trailing space (regular, gets normalized) for natural typing after the pill
  const trailing = document.createTextNode(' ');

  targetDiv.focus();
  const sel = window.getSelection();
  let inserted = false;
  if (sel && sel.rangeCount > 0) {
    const range = sel.getRangeAt(0);
    if (targetDiv.contains(range.commonAncestorContainer) || range.commonAncestorContainer === targetDiv) {
      range.deleteContents();
      range.insertNode(trailing);
      range.insertNode(span);
      // Move cursor after the trailing space
      range.setStartAfter(trailing);
      range.setEndAfter(trailing);
      sel.removeAllRanges();
      sel.addRange(range);
      inserted = true;
    }
  }
  if (!inserted) {
    targetDiv.appendChild(span);
    targetDiv.appendChild(trailing);
    // Place cursor at end
    const range = document.createRange();
    range.selectNodeContents(targetDiv);
    range.collapse(false);
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(range);
    }
  }
  // Trigger input event so models update via the bound listener
  targetDiv.dispatchEvent(new Event('input', { bubbles: true }));
}

/* Toolbox UI: list of available tables/columns with click-to-insert buttons.
   targetGetter() returns the currently focused step editable div (or null). */
function renderVarToolboxHtml() {
  const tables = state.dataTables || [];
  if (tables.length === 0) {
    return `
      <div class="var-toolbox">
        <div class="var-toolbox-header">${ICON.table}<span>Variables</span></div>
        <div class="var-toolbox-empty">Aucune table de données. Créez-en dans l'onglet Données pour insérer des variables dans les étapes.</div>
      </div>
    `;
  }
  return `
    <div class="var-toolbox">
      <div class="var-toolbox-header">${ICON.table}<span>Variables · cliquez pour insérer dans la dernière étape active</span></div>
      ${tables.map(t => `
        <div class="var-toolbox-table">
          <div class="var-toolbox-table-name">${escapeHtml(t.name || '(sans nom)')}</div>
          <div class="var-toolbox-cols">
            ${(t.columns || []).length === 0
              ? '<span style="font-size:12px;color:var(--text-muted);font-style:italic;">aucune colonne</span>'
              : (t.columns || []).map(c => `<button type="button" class="var-toolbox-btn" data-insert-var="${escapeHtml(t.id + '.' + c.id)}">${escapeHtml(c.name || '?')}</button>`).join('')}
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function renderDataTables(view) {
  const tables = state.dataTables || [];

  view.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Données de tests</h1>
        <div class="subtitle">Définissez des tables réutilisables (clients, montants, comptes, etc.). Leurs colonnes deviennent des variables insérables dans les étapes des cas de tests, et leurs lignes alimentent la checklist du testeur.</div>
      </div>
      <div class="actions">
        <button class="btn btn-primary" id="add-table" data-perm="dataTables:create">${ICON.plus}<span>Nouvelle table</span></button>
      </div>
    </div>
    <div id="td-circuit"></div>

    ${tables.length === 0 ? emptyState('Aucune table', 'Créez votre première table. Par exemple « Clients » avec les colonnes Nom, Prénom, Email, ou « Montants » avec une seule colonne Valeur.') : `
      <div class="card-grid">
        ${tables.map(t => {
          const usingCases = state.testCases.filter(c => {
            return (c.steps || []).some(s => {
              return extractVariables(s.action || '').some(v => v.tableId === t.id) ||
                     extractVariables(s.expected || '').some(v => v.tableId === t.id);
            });
          });
          return `
            <div class="card">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                <h3 style="font-size:15px;line-height:1.35;margin:0;flex:1;">${escapeHtml(t.name || '(sans nom)')}</h3>
                <div style="display:flex;gap:2px;flex-shrink:0;">
                  <button class="btn-icon btn-ghost" data-edit-table="${t.id}" title="Éditer">${ICON.edit}</button>
                  <button class="btn-icon btn-ghost" data-delete-table="${t.id}" title="Supprimer">${ICON.trash}</button>
                </div>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;">
                <span class="badge">${(t.columns || []).length} colonne${(t.columns || []).length !== 1 ? 's' : ''}</span>
                <span class="badge badge-primary">${(t.rows || []).length} ligne${(t.rows || []).length !== 1 ? 's' : ''}</span>
                ${usingCases.length > 0 ? `<span class="badge badge-success">${usingCases.length} cas l'utilise${usingCases.length !== 1 ? 'nt' : ''}</span>` : '<span class="badge badge-muted">non utilisée</span>'}
              </div>
              ${(t.columns || []).length > 0 ? `
                <div style="margin-top:10px;font-size:11.5px;color:var(--text-muted);">
                  <span style="text-transform:uppercase;letter-spacing:0.04em;font-weight:600;">Colonnes :</span>
                  ${(t.columns || []).map(c => `<span class="var-pill" style="font-size:11px;padding:0 6px;">${escapeHtml(c.name)}</span>`).join(' ')}
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `}
  `;

  document.getElementById('add-table').onclick = () => openDataTableModal();
  // Circuit des test data requests et catalogue des data sets (S6)
  renderTestDataCircuit(view.querySelector('#td-circuit'));
  view.querySelectorAll('[data-edit-table]').forEach(b => b.onclick = () => openDataTableModal(b.dataset.editTable));
  view.querySelectorAll('[data-delete-table]').forEach(b => b.onclick = () => {
    const tid = b.dataset.deleteTable;
    const usingCases = state.testCases.filter(c => {
      return (c.steps || []).some(s => {
        return extractVariables(s.action || '').some(v => v.tableId === tid) ||
               extractVariables(s.expected || '').some(v => v.tableId === tid);
      });
    });
    let msg = 'Supprimer cette table ?';
    if (usingCases.length > 0) {
      msg += ` Ses variables apparaîtront comme « manquantes » dans ${usingCases.length} cas qui les utilisent.`;
    }
    confirmDialog(msg, () => {
      state.dataTables = state.dataTables.filter(t => t.id !== tid);
      save();
      renderDataTables(view);
      toast('Table supprimée');
    });
  });
}

function openDataTableModal(id) {
  const isNew = !id;
  const table = isNew
    ? { id: uid(), name: '', columns: [], rows: [] }
    : JSON.parse(JSON.stringify(state.dataTables.find(t => t.id === id)));
  if (!Array.isArray(table.columns)) table.columns = [];
  if (!Array.isArray(table.rows)) table.rows = [];

  openModal(isNew ? 'Nouvelle table de données' : 'Éditer la table', `
    <div class="form-group">
      <label class="field-label">Nom de la table <span class="required">*</span></label>
      <input type="text" id="dt-name" value="${escapeHtml(table.name)}" placeholder="Ex. Clients, Montants, Comptes bancaires">
      <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">Définissez les colonnes (variables insérables) et remplissez les lignes (données fournies au testeur).</div>
    </div>
    <div class="form-group">
      <label class="field-label">Structure et données</label>
      <div id="dt-grid-wrapper"></div>
    </div>
  `, `
    <button class="btn" data-close-modal>Annuler</button>
    <button class="btn btn-primary" id="dt-save">${isNew ? 'Créer' : 'Enregistrer'}</button>
  `, (body) => {
    body.querySelector('#dt-name').focus();

    function renderGrid() {
      const wrapper = body.querySelector('#dt-grid-wrapper');
      const cols = table.columns;
      const rows = table.rows;
      let html = '<div class="data-grid"><table>';
      // Header
      html += '<thead><tr>';
      cols.forEach((c, ci) => {
        html += `<th><div class="col-head">
          <input type="text" data-col-name="${ci}" value="${escapeHtml(c.name || '')}" placeholder="Nom de colonne">
          <button type="button" data-col-delete="${ci}" title="Supprimer la colonne">${ICON.close}</button>
        </div></th>`;
      });
      html += `<th class="add-col-cell"><button type="button" id="dt-add-col" title="Ajouter une colonne">+</button></th>`;
      html += '</tr></thead>';
      // Body
      html += '<tbody>';
      if (cols.length === 0) {
        html += `<tr><td colspan="2" style="padding:14px;text-align:center;color:var(--text-muted);font-size:12.5px;font-style:italic;">Ajoutez d'abord au moins une colonne avec le bouton « + » ci-dessus.</td></tr>`;
      } else {
        rows.forEach((row, ri) => {
          html += '<tr>';
          cols.forEach(c => {
            const value = row[c.id] || '';
            html += `<td><input type="text" data-cell="${ri}.${c.id}" value="${escapeHtml(value)}" placeholder="—"></td>`;
          });
          html += `<td class="row-action"><button type="button" data-row-delete="${ri}" title="Supprimer la ligne">${ICON.close}</button></td>`;
          html += '</tr>';
        });
        // Add row button
        html += `<tr><td colspan="${cols.length + 1}" style="padding:8px;text-align:center;background:var(--surface-soft);">
          <button type="button" id="dt-add-row" class="add-row-btn">+ Ajouter une ligne</button>
        </td></tr>`;
      }
      html += '</tbody></table></div>';
      wrapper.innerHTML = html;

      // Wire column rename
      wrapper.querySelectorAll('[data-col-name]').forEach(input => {
        input.oninput = (e) => {
          table.columns[+input.dataset.colName].name = e.target.value;
        };
      });
      // Wire column delete
      wrapper.querySelectorAll('[data-col-delete]').forEach(btn => {
        btn.onclick = () => {
          const ci = +btn.dataset.colDelete;
          if (!confirm('Supprimer cette colonne et toutes ses valeurs ?')) return;
          const colId = table.columns[ci].id;
          table.columns.splice(ci, 1);
          table.rows.forEach(r => { delete r[colId]; });
          renderGrid();
        };
      });
      // Wire add column
      const addCol = wrapper.querySelector('#dt-add-col');
      if (addCol) addCol.onclick = () => {
        table.columns.push({ id: uid(), name: '' });
        renderGrid();
        // Focus the new column name input
        setTimeout(() => {
          const inputs = wrapper.querySelectorAll('[data-col-name]');
          if (inputs.length > 0) inputs[inputs.length - 1].focus();
        }, 0);
      };
      // Wire cell edit
      wrapper.querySelectorAll('[data-cell]').forEach(input => {
        input.oninput = (e) => {
          const [ri, colId] = input.dataset.cell.split('.');
          if (!table.rows[+ri]) return;
          table.rows[+ri][colId] = e.target.value;
        };
      });
      // Wire row delete
      wrapper.querySelectorAll('[data-row-delete]').forEach(btn => {
        btn.onclick = () => {
          table.rows.splice(+btn.dataset.rowDelete, 1);
          renderGrid();
        };
      });
      // Wire add row
      const addRow = wrapper.querySelector('#dt-add-row');
      if (addRow) addRow.onclick = () => {
        const newRow = {};
        table.columns.forEach(c => { newRow[c.id] = ''; });
        table.rows.push(newRow);
        renderGrid();
      };
    }
    renderGrid();

    document.getElementById('dt-save').onclick = () => {
      const name = body.querySelector('#dt-name').value.trim();
      if (!name) { toast('Le nom est requis'); return; }
      // Validate columns: must have a name (auto-trim, drop empty cols at save? — keep, just trim)
      table.columns.forEach(c => { c.name = (c.name || '').trim(); });
      const emptyCols = table.columns.filter(c => !c.name);
      if (emptyCols.length > 0) {
        toast('Toutes les colonnes doivent avoir un nom');
        return;
      }
      table.name = name;
      if (isNew) {
        state.dataTables.push(table);
      } else {
        const idx = state.dataTables.findIndex(t => t.id === id);
        state.dataTables[idx] = table;
      }
      save();
      closeModal();
      switchTab('data');
      toast(isNew ? 'Table créée' : 'Table modifiée');
    };
  });
}

/* Compute the full Jira URL for a ticket key, using the global Jira base URL.
   Empty string if no base URL is configured or no key. */
function jiraUrlFor(key) {
  // Outil des exigences configuré dans « Outils reliés » (modèle de lien avec {ref}).
  return toolUrl('requirements', key);
}

/* =====================================================================
   STEP BLOCKS — procédures réutilisables
   Un bloc est une séquence d'étapes nommée. Les cas de tests peuvent
   référencer un bloc, qui est expansé à l'exécution (checklist, spec).
   ===================================================================== */

/* Expand step blocks references into a flat list of resolved step objects.
   Each resolved step is either:
   - A direct step: { action, expected, requiresScreenshot }
   - A block-derived step: { action, expected, requiresScreenshot, fromBlock: {id, name, missing?} } */
function expandSteps(steps) {
  const result = [];
  (steps || []).forEach(s => {
    if (!s) return;
    if (s.type === 'block' && s.blockId) {
      const block = (state.stepBlocks || []).find(b => b.id === s.blockId);
      if (block) {
        (block.steps || []).forEach(bs => {
          if (bs.type === 'block') return; // no nested blocks
          result.push({
            action: bs.action || '',
            expected: bs.expected || '',
            requiresScreenshot: !!bs.requiresScreenshot,
            fromBlock: { id: block.id, name: block.name }
          });
        });
      } else {
        result.push({
          action: '(bloc supprimé)',
          expected: '',
          requiresScreenshot: false,
          fromBlock: { id: s.blockId, name: '?', missing: true }
        });
      }
    } else {
      result.push({
        action: s.action || '',
        expected: s.expected || '',
        requiresScreenshot: !!s.requiresScreenshot
      });
    }
  });
  return result;
}

/* How many cases (top-level state.testCases) reference this block? */
function casesUsingBlock(blockId) {
  return state.testCases.filter(c => (c.steps || []).some(s => s.type === 'block' && s.blockId === blockId));
}

/* Statut d'automatisation d'un bloc, en badge. */
function blockAutoBadgeHtml(b) {
  const st = blockAutoMeta(b);
  return `<span class="badge ${AUTO_STATUS_BADGE[st.id]}" title="${escapeHtml(st.desc)}">${ICON.bot} ${escapeHtml(st.label)}</span>`;
}
/* Les cas qui insèrent un bloc, dans l'ordre de la liste des cas : titre (lien vers le cas en
   lecture si clickable), dossier et statut d'automatisation du cas. */
function blockUsersHtml(users, clickable) {
  const sorted = [...users].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  return `<ul class="blk-users-list">${sorted.map(c => {
    const st = c.automationStatus || 'manual';
    const title = escapeHtml(c.title || '(sans titre)');
    return `<li>${clickable ? `<a href="#" data-blk-case="${c.id}">${title}</a>` : `<span>${title}</span>`}
      <span class="blk-users-folder">${escapeHtml(folderOf(c).name)}</span>
      ${st !== 'manual' ? `<span class="badge ${AUTO_STATUS_BADGE[st]}" title="${escapeHtml(autoStatusMeta(st).desc)}">${escapeHtml(autoStatusMeta(st).label)}</span>` : ''}</li>`;
  }).join('')}</ul>`;
}

function renderStepBlocks(view) {
  const blocks = state.stepBlocks || [];

  view.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Blocs d'étapes</h1>
        <div class="subtitle">Définissez des séquences d'étapes réutilisables (ex. « Ouvrir profil client », « Connexion admin »). Chaque cas de test peut les insérer comme un seul élément ; les étapes du bloc seront expansées dans la checklist du testeur et le rapport. Un bloc s'automatise une fois, en fonction réutilisable par tous les cas qui l'utilisent.</div>
      </div>
      <div class="actions">
        <button class="btn btn-primary" id="add-block" data-perm="stepblocks:create">${ICON.plus}<span>Nouveau bloc</span></button>
      </div>
    </div>

    ${blocks.length === 0 ? emptyState('Aucun bloc', 'Créez votre premier bloc d\'étapes réutilisable. Idéal pour les séquences répétitives comme l\'ouverture d\'un profil client, la connexion à un compte admin, ou la mise en place d\'un contexte de test.') : `
      <div class="card-grid">
        ${blocks.map(b => {
          const users = casesUsingBlock(b.id);
          const usingCount = users.length;
          const stepCount = (b.steps || []).length;
          return `
            <div class="card">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                <h3 style="font-size:15px;line-height:1.35;margin:0;flex:1;">${ICON.layers} ${escapeHtml(b.name || '(sans nom)')}</h3>
                <div style="display:flex;gap:2px;flex-shrink:0;">
                  <button class="btn-icon btn-ghost" data-edit-block="${b.id}" title="Éditer">${ICON.edit}</button>
                  <button class="btn-icon btn-ghost" data-delete-block="${b.id}" title="Supprimer">${ICON.trash}</button>
                </div>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:10px;">
                <span class="badge">${stepCount} étape${stepCount > 1 ? 's' : ''}</span>
                ${blockAutoBadgeHtml(b)}${autoRefHtml(b)}
                ${usingCount > 0
                  ? `<button type="button" class="badge badge-success blk-users-toggle" data-blk-users="${b.id}" aria-expanded="false" title="Voir les cas qui utilisent ce bloc">Utilisé par ${usingCount} cas <span class="blk-users-chevron">▾</span></button>`
                  : '<span class="badge badge-muted">non utilisé</span>'}
              </div>
              ${stepCount > 0 ? `
                <ol style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border);font-size:12.5px;color:var(--text-soft);">
                  ${(b.steps || []).slice(0, 4).map((s, i) => `<li style="padding:3px 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><span style="color:var(--text-muted);margin-right:6px;">${i + 1}.</span>${escapeHtml((s.action || '').slice(0, 80) || '(vide)')}</li>`).join('')}
                  ${stepCount > 4 ? `<li style="padding:3px 0;color:var(--text-muted);">+ ${stepCount - 4} autres</li>` : ''}
                </ol>
              ` : ''}
              ${usingCount > 0 ? `<div class="blk-users" data-blk-users-list="${b.id}" hidden>
                <div class="blk-users-head">Utilisé par</div>
                ${blockUsersHtml(users, true)}
              </div>` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `}
  `;

  document.getElementById('add-block').onclick = () => openBlockModal();
  view.querySelectorAll('[data-edit-block]').forEach(b => b.onclick = () => openBlockModal(b.dataset.editBlock));
  view.querySelectorAll('[data-blk-users]').forEach(btn => btn.onclick = () => {
    const list = view.querySelector(`[data-blk-users-list="${btn.dataset.blkUsers}"]`);
    if (!list) return;
    list.hidden = !list.hidden;
    btn.setAttribute('aria-expanded', String(!list.hidden));
    btn.classList.toggle('open', !list.hidden);
  });
  // Un clic sur un cas l'ouvre en lecture ; Précédent et Suivant parcourent les cas du même bloc
  view.querySelectorAll('[data-blk-case]').forEach(a => a.onclick = (e) => {
    e.preventDefault();
    const ids = [...a.closest('.blk-users-list').querySelectorAll('[data-blk-case]')].map(x => x.dataset.blkCase);
    openTestCaseView(a.dataset.blkCase, ids);
  });
  view.querySelectorAll('[data-delete-block]').forEach(b => b.onclick = () => {
    const bid = b.dataset.deleteBlock;
    const using = casesUsingBlock(bid);
    let msg = 'Supprimer ce bloc ?';
    if (using.length > 0) {
      msg += ` Il sera marqué comme « bloc supprimé » dans ${using.length} cas qui le référence${using.length > 1 ? 'nt' : ''}.`;
    }
    confirmDialog(msg, () => {
      try {
        state.stepBlocks = state.stepBlocks.filter(x => x.id !== bid);
        renderStepBlocks(view);
        toast('Bloc supprimé');
        save().catch(e => { console.error('Save after block delete failed', e); toast('Erreur de sauvegarde'); });
      } catch (e) {
        console.error('Block delete failed', e);
        toast('Erreur : ' + (e.message || 'suppression échouée'));
      }
    });
  });
}

function openBlockModal(id) {
  const isNew = !id;
  const block = isNew
    ? { id: uid(), name: '', steps: [{ type: 'step', action: '', expected: '', requiresScreenshot: false }] }
    : JSON.parse(JSON.stringify(state.stepBlocks.find(b => b.id === id)));
  if (!Array.isArray(block.steps)) block.steps = [];
  block.steps.forEach(s => { if (!s.type) s.type = 'step'; });
  const users = isNew ? [] : casesUsingBlock(id);
  const autoNow = blockAutoMeta(block).id;

  openModal(isNew ? 'Nouveau bloc d\'étapes' : 'Modifier le bloc', `
    <div class="form-group">
      <label class="field-label">Nom du bloc <span class="required">*</span></label>
      <input type="text" id="blk-name" value="${escapeHtml(block.name)}" placeholder="Ex. Ouvrir profil client">
      <div style="font-size:11.5px;color:var(--text-muted);margin-top:4px;">Ce nom apparaîtra à l'insertion dans un cas de test et comme étiquette « via Bloc … » dans la checklist.</div>
    </div>

    <div class="form-row">
      <div class="form-group"><label class="field-label">Automatisation</label>
        <select id="blk-auto">${BLOCK_AUTOMATION_STATUSES.map(st => `<option value="${st.id}" ${autoNow === st.id ? 'selected' : ''}>${escapeHtml(st.label)}</option>`).join('')}</select>
        <div id="blk-auto-hint" style="font-size:11.5px;color:var(--text-muted);margin-top:4px;"></div></div>
      <div class="form-group"><label class="field-label">Référence dans ${escapeHtml(autoToolLabel())}</label>
        <input type="text" id="blk-ref" value="${escapeHtml(block.automationRef || '')}" placeholder="Nom de la fonction ou du module qui joue ce bloc"></div>
    </div>

    <div class="form-group">
      <label class="field-label">Étapes</label>
      <div id="blk-var-toolbox"></div>
      <div class="steps-editor" id="blk-steps"></div>
      <button type="button" class="btn btn-sm" id="blk-add-step" style="margin-top:8px;align-self:flex-start;">${ICON.plus}<span>Ajouter une étape</span></button>
    </div>

    ${isNew ? '' : `<div class="form-group">
      <label class="field-label">Utilisé par ${users.length} cas${users.length ? ' <span class="hint">modifier les étapes du bloc les modifie dans chacun de ces cas</span>' : ''}</label>
      ${users.length ? `<div class="blk-users blk-users-modal">${blockUsersHtml(users, false)}</div>` : '<div style="font-size:12.5px;color:var(--text-muted);font-style:italic;">Aucun cas n’insère ce bloc.</div>'}
    </div>`}
  `, `
    <button class="btn" data-close-modal>Annuler</button>
    <button class="btn btn-primary" id="blk-save">${isNew ? 'Créer' : 'Enregistrer'}</button>
  `, (body) => {
    body.querySelector('#blk-name').focus();
    const syncAuto = () => {
      const st = BLOCK_AUTOMATION_STATUSES.find(x => x.id === body.querySelector('#blk-auto').value) || BLOCK_AUTOMATION_STATUSES[0];
      body.querySelector('#blk-auto-hint').textContent = st.desc + (st.id === 'automated' && users.length ? ' Si vous changez ses étapes, son script doit suivre.' : '');
    };
    body.querySelector('#blk-auto').addEventListener('change', syncAuto);
    syncAuto();

    let lastFocusedEditable = null;
    function refreshVarToolbox() {
      const tb = body.querySelector('#blk-var-toolbox');
      tb.innerHTML = renderVarToolboxHtml();
      tb.querySelectorAll('[data-insert-var]').forEach(btn => {
        btn.onclick = () => {
          if (!lastFocusedEditable) { toast('Cliquez d\'abord dans une étape'); return; }
          const ref = btn.dataset.insertVar;
          const [tableId, columnId] = ref.split('.');
          insertVarPill(lastFocusedEditable, tableId, columnId);
        };
      });
    }
    refreshVarToolbox();

    function renderSteps() {
      const c = body.querySelector('#blk-steps');
      const total = block.steps.length;
      c.innerHTML = block.steps.map((s, i) => `
        <div class="step-row">
          <div class="step-num">${i + 1}</div>
          <div class="step-rich" contenteditable="true" data-blk-action="${i}" data-placeholder="Action">${renderEditableContent(s.action || '')}</div>
          <div class="step-rich" contenteditable="true" data-blk-expected="${i}" data-placeholder="Résultat attendu">${renderEditableContent(s.expected || '')}</div>
          <div class="step-actions">
            <button type="button" class="step-shot-toggle ${s.requiresScreenshot ? 'active' : ''}" data-blk-shot="${i}" title="Capture requise">${ICON.image}</button>
            <button type="button" class="btn-icon btn-ghost" data-blk-up="${i}" ${i === 0 ? 'disabled' : ''} title="Monter">↑</button>
            <button type="button" class="btn-icon btn-ghost" data-blk-down="${i}" ${i === total - 1 ? 'disabled' : ''} title="Descendre">↓</button>
            <button type="button" class="btn-icon btn-ghost" data-blk-remove="${i}" title="Retirer">${ICON.close}</button>
          </div>
        </div>
      `).join('');
      c.querySelectorAll('[data-blk-action], [data-blk-expected]').forEach(el => {
        const isAction = 'blkAction' in el.dataset;
        const idx = +(isAction ? el.dataset.blkAction : el.dataset.blkExpected);
        const key = isAction ? 'action' : 'expected';
        el.addEventListener('focus', () => { lastFocusedEditable = el; });
        el.addEventListener('mouseup', () => { lastFocusedEditable = el; });
        el.addEventListener('keyup', () => { lastFocusedEditable = el; });
        el.addEventListener('input', () => { block.steps[idx][key] = serializeEditable(el); });
        el.addEventListener('paste', (e) => {
          e.preventDefault();
          const text = (e.clipboardData || window.clipboardData).getData('text/plain');
          document.execCommand('insertText', false, text);
        });
      });
      c.querySelectorAll('[data-blk-shot]').forEach(b => b.onclick = () => {
        const i = +b.dataset.blkShot;
        block.steps[i].requiresScreenshot = !block.steps[i].requiresScreenshot;
        b.classList.toggle('active', block.steps[i].requiresScreenshot);
      });
      c.querySelectorAll('[data-blk-up]').forEach(b => b.onclick = () => {
        const i = +b.dataset.blkUp;
        if (i > 0) {
          [block.steps[i - 1], block.steps[i]] = [block.steps[i], block.steps[i - 1]];
          lastFocusedEditable = null;
          renderSteps();
        }
      });
      c.querySelectorAll('[data-blk-down]').forEach(b => b.onclick = () => {
        const i = +b.dataset.blkDown;
        if (i < block.steps.length - 1) {
          [block.steps[i + 1], block.steps[i]] = [block.steps[i], block.steps[i + 1]];
          lastFocusedEditable = null;
          renderSteps();
        }
      });
      c.querySelectorAll('[data-blk-remove]').forEach(b => b.onclick = () => {
        block.steps.splice(+b.dataset.blkRemove, 1);
        if (block.steps.length === 0) block.steps.push({ type: 'step', action: '', expected: '', requiresScreenshot: false });
        lastFocusedEditable = null;
        renderSteps();
      });
    }
    renderSteps();
    body.querySelector('#blk-add-step').onclick = () => {
      block.steps.push({ type: 'step', action: '', expected: '', requiresScreenshot: false });
      renderSteps();
    };

    document.getElementById('blk-save').onclick = () => {
      const name = body.querySelector('#blk-name').value.trim();
      if (!name) { toast('Le nom est requis'); return; }
      block.name = name;
      // Drop empty steps
      block.steps = block.steps.filter(s => (s.action || '').trim() || (s.expected || '').trim());
      if (block.steps.length === 0) { toast('Au moins une étape avec contenu est requise'); return; }
      block.steps.forEach(s => { s.type = 'step'; });
      block.automationStatus = body.querySelector('#blk-auto').value;
      block.automationRef = body.querySelector('#blk-ref').value.trim();
      if (isNew) {
        state.stepBlocks.push(block);
      } else {
        const idx = state.stepBlocks.findIndex(b => b.id === id);
        state.stepBlocks[idx] = block;
      }
      save();
      closeModal();
      switchTab('blocks');
      toast(isNew ? 'Bloc créé' : 'Bloc modifié');
    };
  });
}

/* Anchored popover: pick a block to insert into a test case.
   Does NOT use openModal — would destroy the parent modal. Renders as a
   floating panel attached to the anchor button, closes on outside click or Esc. */
let _blockPickerEl = null;
let _blockPickerCleanup = null;
function closeBlockPicker() {
  if (_blockPickerEl) { _blockPickerEl.remove(); _blockPickerEl = null; }
  if (_blockPickerCleanup) { _blockPickerCleanup(); _blockPickerCleanup = null; }
}
function showBlockPicker(anchorEl, onSelect) {
  closeBlockPicker();
  const blocks = state.stepBlocks || [];
  if (blocks.length === 0) {
    toast('Aucun bloc défini. Créez-en dans l\'onglet Blocs.');
    return;
  }
  const popover = document.createElement('div');
  popover.className = 'block-picker-popover';
  const rect = anchorEl.getBoundingClientRect();
  popover.style.position = 'fixed';
  popover.style.top = (rect.bottom + 6) + 'px';
  popover.style.left = rect.left + 'px';

  function renderItems(filter) {
    const f = (filter || '').toLowerCase();
    const filtered = f
      ? blocks.filter(b => (b.name || '').toLowerCase().includes(f) || (b.steps || []).some(s => (s.action || '').toLowerCase().includes(f)))
      : blocks;
    if (filtered.length === 0) {
      return '<div style="padding:14px;text-align:center;color:var(--text-muted);font-size:12.5px;font-style:italic;">Aucun bloc ne correspond.</div>';
    }
    return filtered.map(b => {
      const stepCount = (b.steps || []).length;
      const preview = stepCount > 0 ? ((b.steps[0].action || '').slice(0, 60)) + ((b.steps[0].action || '').length > 60 ? '…' : '') : '(vide)';
      const auto = blockAutoMeta(b);
      return `
        <button type="button" class="block-picker-item" data-pick-block-id="${b.id}">
          <span class="block-picker-name">${escapeHtml(b.name)}</span>
          <span class="block-picker-meta">${stepCount} étape${stepCount > 1 ? 's' : ''}${auto.id !== 'manual' ? ' · ' + escapeHtml(auto.label.toLowerCase()) : ''}${preview ? ' · ' + escapeHtml(preview) : ''}</span>
        </button>
      `;
    }).join('');
  }

  popover.innerHTML = `
    <div class="block-picker-header">${ICON.layers}<span>Insérer un bloc</span></div>
    ${blocks.length > 5 ? `<div class="block-picker-search-row"><input type="text" class="block-picker-search" placeholder="Rechercher un bloc…" autofocus></div>` : ''}
    <div class="block-picker-list">${renderItems('')}</div>
  `;
  document.body.appendChild(popover);
  _blockPickerEl = popover;

  // Compute viewport-aware position: prefer below anchor, but flip above if cramped
  const margin = 12;
  const gap = 6;
  const minPanelHeight = 200;
  const spaceBelow = window.innerHeight - rect.bottom - gap - margin;
  const spaceAbove = rect.top - gap - margin;
  let topPx, maxH;
  if (spaceBelow >= minPanelHeight || spaceBelow >= spaceAbove) {
    topPx = rect.bottom + gap;
    maxH = Math.max(minPanelHeight, spaceBelow);
  } else {
    maxH = Math.max(minPanelHeight, spaceAbove);
    topPx = Math.max(margin, rect.top - gap - maxH);
  }
  popover.style.top = topPx + 'px';
  popover.style.maxHeight = maxH + 'px';

  const popRect = popover.getBoundingClientRect();
  if (popRect.right > window.innerWidth - margin) {
    popover.style.left = Math.max(margin, window.innerWidth - popRect.width - margin) + 'px';
  }

  // Wire search input
  const searchInput = popover.querySelector('.block-picker-search');
  const listEl = popover.querySelector('.block-picker-list');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      listEl.innerHTML = renderItems(e.target.value);
      wireItems();
    });
  }
  function wireItems() {
    listEl.querySelectorAll('[data-pick-block-id]').forEach(item => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        const blockId = item.dataset.pickBlockId;
        closeBlockPicker();
        onSelect(blockId);
      });
    });
  }
  wireItems();

  // Outside-click and Esc handling — defer attachment so the opening click doesn't trigger
  setTimeout(() => {
    const onDocClick = (e) => {
      if (popover.contains(e.target) || e.target === anchorEl || anchorEl.contains(e.target)) return;
      closeBlockPicker();
    };
    const onKey = (e) => { if (e.key === 'Escape') closeBlockPicker(); };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    _blockPickerCleanup = () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, 0);
}

/* DEPRECATED: kept for backward compat, redirects to popover. The original
   modal-based picker would destroy the parent modal — never use it. */
function openBlockPicker(onSelect) {
  console.warn('openBlockPicker (modal) is deprecated; use showBlockPicker(anchor, onSelect) instead');
  toast('Veuillez utiliser le bouton « Insérer un bloc »');
}

/* =====================================================================
   ANOMALIES — défauts découverts pendant l'exécution des tests
   ===================================================================== */
function anomalyStateBadgeClass(stateId) {
  const map = {
    new: 'badge-danger',
    triaged: 'badge-accent',
    in_fix: 'badge-primary',
    ready_for_retest: 'badge-warning',
    reopened: 'badge-danger',
    deferred: 'badge-muted',
    closed: 'badge-success',
    rejected: 'badge-muted',
  };
  return map[stateId] || 'badge';
}

function anomalySeverityBadgeClass(sevId) {
  const map = {
    critical: 'badge-danger',
    major: 'badge-accent',
    minor: 'badge-muted',
    trivial: 'badge-muted',
  };
  return map[sevId] || 'badge';
}

function anomalyStateLabel(id) { return (ANOMALY_STATES.find(s => s.id === id) || {}).label || id; }
function anomalyTypeLabel(id) { return (ANOMALY_TYPES.find(t => t.id === id) || {}).label || id; }
function anomalySeverityLabel(id) { return (ANOMALY_SEVERITIES.find(s => s.id === id) || {}).label || id; }
function anomalyPriorityLabel(id) { return (ANOMALY_PRIORITIES.find(p => p.id === id) || {}).label || ''; }
function anomalyListLabel(list, id) { return (list.find(x => x.id === id) || {}).label || ''; }

function anomalyIsOpen(a) {
  const st = ANOMALY_STATES.find(s => s.id === a.state);
  return st && st.kind === 'open';
}

/* Âge en jours : depuis la détection, jusqu'à la clôture pour un defect fermé. */
function anomalyAgeDays(a) {
  const start = new Date((a.detectedAt || String(a.createdAt || '').slice(0, 10)) + 'T00:00:00');
  if (isNaN(start)) return null;
  const end = !anomalyIsOpen(a) && a.resolvedAt ? new Date(a.resolvedAt) : new Date();
  return Math.max(0, Math.floor((end - start) / 86400000));
}
function anomalyReopenCount(a) { return (a.history || []).filter(h => h.to === 'reopened').length; }
/* Champs obligatoires du defect report encore vides */
function defectReportMissing(a) {
  return DEFECT_REPORT_REQUIRED.filter(f => !String(a[f.key] || '').trim());
}

function anomalyStats() {
  const all = state.anomalies || [];
  const open = all.filter(anomalyIsOpen);
  const orphans = all.filter(a => !a.testCaseIds || a.testCaseIds.length === 0);
  const criticalOpen = open.filter(a => a.severity === 'critical');
  return {
    total: all.length,
    open: open.length,
    closed: all.length - open.length,
    toTriage: open.filter(a => a.state === 'new' || a.state === 'reopened').length,
    orphans: orphans.length,
    criticalOpen: criticalOpen.length,
    orphansList: orphans,
    criticalOpenList: criticalOpen,
  };
}

function renderAnomalies(view) {
  const all = state.anomalies || [];
  const stats = anomalyStats();

  // Tri : severity (Blocker → Cosmetic), puis priority, puis âge décroissant
  const SEV_ORDER = { critical: 0, major: 1, minor: 2, trivial: 3 };
  const PRIO_ORDER = { p1: 0, p2: 1, p3: 2, p4: 3 };
  const sorted = [...all].sort((a, b) => {
    const sa = SEV_ORDER[a.severity] != null ? SEV_ORDER[a.severity] : 9;
    const sb = SEV_ORDER[b.severity] != null ? SEV_ORDER[b.severity] : 9;
    if (sa !== sb) return sa - sb;
    const pa = PRIO_ORDER[a.priority] != null ? PRIO_ORDER[a.priority] : 9;
    const pb = PRIO_ORDER[b.priority] != null ? PRIO_ORDER[b.priority] : 9;
    if (pa !== pb) return pa - pb;
    return (anomalyAgeDays(b) || 0) - (anomalyAgeDays(a) || 0);
  });
  // Groupes du defect triage : à trier (New, Reopened), en cours, fermés
  const toTriage = sorted.filter(a => a.state === 'new' || a.state === 'reopened');
  const inProgress = sorted.filter(a => anomalyIsOpen(a) && a.state !== 'new' && a.state !== 'reopened');
  const closedList = sorted.filter(a => !anomalyIsOpen(a));
  const section = (title, icon, list, faded) => list.length === 0 ? '' : `
    <div class="folder-section"${faded ? ' style="opacity:0.85;"' : ''}>
      <div class="folder-header">
        ${icon}
        <span>${title}</span>
        <span class="count">${list.length}</span>
      </div>
      <div class="card-grid">
        ${list.map(renderAnomalyCard).join('')}
      </div>
    </div>`;

  view.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Anomalies</h1>
        <div class="subtitle">Defect management : un seul circuit, du signalement à la clôture. Liez chaque defect au test case qui l'a révélé.</div>
      </div>
      <div class="actions">
        <button class="btn btn-primary" id="add-anomaly" data-perm="anomalies:create">${ICON.plus}<span>Nouvelle anomalie</span></button>
      </div>
    </div>

    ${stats.orphans > 0 ? `
      <div class="alert-banner warn">
        ${ICON.alert}
        <div class="body">
          <strong>${stats.orphans} anomalie${stats.orphans > 1 ? 's' : ''} sans cas de test lié</strong>
          La traçabilité exige qu'une anomalie soit reliée au cas de test qui l'a révélée. Ouvrez chaque anomalie concernée pour la lier.
        </div>
      </div>
    ` : ''}

    ${all.length > 0 ? `
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:20px;">
        <span class="badge">${stats.total} total</span>
        <span class="badge ${stats.toTriage > 0 ? 'badge-danger' : 'badge-muted'}">${stats.toTriage} à trier</span>
        <span class="badge ${stats.open > 0 ? 'badge-accent' : 'badge-muted'}">${stats.open} ouverte${stats.open > 1 ? 's' : ''}</span>
        ${stats.criticalOpen > 0 ? `<span class="badge badge-danger">${stats.criticalOpen} Blocker ouvert${stats.criticalOpen > 1 ? 's' : ''}</span>` : ''}
        <span class="badge badge-success">${stats.closed} fermée${stats.closed > 1 ? 's' : ''}</span>
      </div>
    ` : ''}

    ${all.length === 0 ? emptyState('Aucune anomalie', 'Cliquez sur « Nouvelle anomalie » pour enregistrer un défaut.') : ''}
    ${section('À trier · New et Reopened', ICON.alert, toTriage, false)}
    ${section('En cours', ICON.bug, inProgress, false)}
    ${section('Fermées · Closed et Rejected', ICON.case, closedList, true)}
  `;

  document.getElementById('add-anomaly').onclick = () => openAnomalyModal();
  view.querySelectorAll('[data-edit-anomaly]').forEach(b => b.onclick = () => openAnomalyModal(b.dataset.editAnomaly));
  view.querySelectorAll('[data-open-case]').forEach(b => b.onclick = (e) => {
    e.stopPropagation();
    openTestCaseModal(b.dataset.openCase);
  });
  view.querySelectorAll('[data-delete-anomaly]').forEach(b => b.onclick = () => {
    confirmDialog('Supprimer cette anomalie ?', () => {
      state.anomalies = state.anomalies.filter(a => a.id !== b.dataset.deleteAnomaly);
      save();
      renderAnomalies(view);
      toast('Anomalie supprimée');
    });
  });
}

function renderAnomalyCard(a) {
  const linkedCases = (a.testCaseIds || [])
    .map(id => state.testCases.find(c => c.id === id))
    .filter(Boolean);
  const orphan = linkedCases.length === 0;
  const desc = a.actualResult || a.description || '';
  const descPreview = desc.slice(0, 180);
  const truncated = desc.length > 180;
  const age = anomalyAgeDays(a);
  const reopened = anomalyReopenCount(a);
  const missing = a.state === 'new' ? defectReportMissing(a) : [];
  const extUrl = a.externalRef ? toolUrl('defects', a.externalRef) : '';

  return `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
        <h3 style="font-size:15px;flex:1;line-height:1.35;">${escapeHtml(a.title || '(sans titre)')}</h3>
        <div style="display:flex;gap:2px;flex-shrink:0;">
          <button class="btn-icon btn-ghost" data-edit-anomaly="${a.id}" title="Modifier">${ICON.edit}</button>
          <button class="btn-icon btn-ghost" data-delete-anomaly="${a.id}" title="Supprimer">${ICON.trash}</button>
        </div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 10px;align-items:center;">
        <span class="badge ${anomalyStateBadgeClass(a.state)}">${escapeHtml(anomalyStateLabel(a.state))}</span>
        <span class="badge ${anomalySeverityBadgeClass(a.severity)}" title="Severity : l'impact">${escapeHtml(anomalySeverityLabel(a.severity))}</span>
        ${a.priority ? `<span class="badge badge-primary" title="Priority : l'urgence de la correction">${escapeHtml(anomalyPriorityLabel(a.priority))}</span>` : (anomalyIsOpen(a) ? '<span class="badge badge-muted" title="La priority se fixe au defect triage">Priority à fixer</span>' : '')}
        <span class="badge">${escapeHtml(anomalyTypeLabel(a.type))}</span>
        ${a.foundIn === 'production' ? '<span class="badge badge-danger" title="Defect échappé en production : compte dans le DDP">En production</span>' : ''}
        ${age !== null ? `<span class="badge" title="${anomalyIsOpen(a) ? 'Âge depuis la détection' : 'Durée de la détection à la clôture'}">${age} j</span>` : ''}
        ${reopened ? `<span class="badge badge-warning">Rouvert ×${reopened}</span>` : ''}
        ${a.legacyClosure ? '<span class="badge badge-muted" title="Clôturé avant le processus : confirmation testing et root cause non tracés">Clôture ancienne</span>' : ''}
        ${a.externalRef ? (extUrl
          ? `<a class="jira-pill" href="${escapeHtml(extUrl)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${escapeHtml(a.externalRef)}<span class="ext-icon">${ICON.externalLink}</span></a>`
          : `<span class="jira-pill">${escapeHtml(a.externalRef)}</span>`) : ''}
        ${(a.jiraTickets || []).filter(t => t.key).slice(0, 3).map(t => {
          const tooltip = t.summary || t.key;
          const url = jiraUrlFor(t.key);
          if (url) return `<a class="jira-pill" href="${escapeHtml(url)}" target="_blank" rel="noopener" title="${escapeHtml(tooltip)}" onclick="event.stopPropagation()">${escapeHtml(t.key)}<span class="ext-icon">${ICON.externalLink}</span></a>`;
          return `<span class="jira-pill" title="${escapeHtml(tooltip)}">${escapeHtml(t.key)}</span>`;
        }).join('')}
        ${(a.jiraTickets || []).filter(t => t.key).length > 3 ? `<span class="jira-pill" title="${escapeHtml((a.jiraTickets || []).filter(t => t.key).slice(3).map(t => t.key + (t.summary ? ' — ' + t.summary : '')).join('\n'))}">+${(a.jiraTickets || []).filter(t => t.key).length - 3}</span>` : ''}
      </div>
      ${missing.length ? `<div style="font-size:11.5px;color:#8a6a25;margin:-4px 0 8px;">Defect report incomplet : ${missing.map(f => escapeHtml(f.label)).join(', ')}</div>` : ''}
      ${descPreview ? `
        <p style="font-size:12.5px;color:var(--text-soft);margin:0 0 10px;line-height:1.5;">
          ${escapeHtml(descPreview)}${truncated ? '…' : ''}
        </p>
      ` : ''}
      <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:11.5px;color:var(--text-muted);padding-top:10px;border-top:1px solid var(--border);align-items:center;">
        ${orphan
          ? `<span class="badge badge-danger" style="font-size:10.5px;padding:1px 6px;">⚠ Sans cas lié</span>`
          : `<span style="display:inline-flex;align-items:center;gap:4px;flex-shrink:0;">${ICON.link}${linkedCases.length} cas lié${linkedCases.length > 1 ? 's' : ''}</span>`}
        ${a.assignee ? `<span title="Assigné à">→ ${escapeHtml(a.assignee)}</span>` : ''}
        ${(a.screenshots || []).length > 0 ? `<span>${(a.screenshots || []).length} capture${(a.screenshots || []).length > 1 ? 's' : ''}</span>` : ''}
        ${a.detectedAt ? `<span style="margin-left:auto;" title="Détecté le">${escapeHtml(a.detectedAt)}</span>` : ''}
      </div>
      ${linkedCases.length > 0 ? `
        <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:8px;">
          ${linkedCases.map(c => `
            <button type="button" class="anomaly-case-chip" data-open-case="${c.id}" title="Ouvrir le cas « ${escapeHtml(c.title)} »">
              ${ICON.case}<span>${escapeHtml(c.title)}</span>
            </button>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `;
}

function openAnomalyModal(id) {
  const isNew = !id;
  const anomaly = isNew
    ? {
        id: uid(),
        title: '',
        description: '',
        type: 'functional',
        severity: 'major',
        priority: '',
        state: 'new',
        testCaseIds: [],
        workaround: '',
        solution: '',
        peopleInvolved: '',
        assignee: '',
        screenshots: [],
        jiraTickets: [],
        environmentId: '', testedVersion: '', changeRef: '', externalRef: '',
        stepsToReproduce: '', expectedResult: '', testOracle: '', actualResult: '', evidence: '', testDataUsed: '',
        fixVersion: '', deferredBy: '', deferredUntil: '', deferredReason: '', rejectReason: '', reopenReason: '',
        rootCause: '', rootCauseNote: '', confirmationTested: false, targetedRegressionDone: false,
        history: [],
        detectedAt: today(),
        createdAt: new Date().toISOString(),
        resolvedAt: null,
        fixedAt: null,
      }
    : JSON.parse(JSON.stringify(state.anomalies.find(a => a.id === id)));
  if (!Array.isArray(anomaly.jiraTickets)) anomaly.jiraTickets = [];
  if (!Array.isArray(anomaly.history)) anomaly.history = [];
  const fromState = anomaly.state || 'new';
  const v = k => escapeHtml(anomaly[k] || '');
  const stateOptions = [fromState, ...(ANOMALY_TRANSITIONS[fromState] || [])];
  const defectsToolName = toolName('defects');

  // Group test cases by folder for the picker
  const grouped = {};
  state.testCases.forEach(c => {
    const f = folderOf(c);
    if (!grouped[f.id]) grouped[f.id] = { folder: f, cases: [] };
    grouped[f.id].cases.push(c);
  });
  const groupedSorted = Object.values(grouped).sort((a, b) => a.folder.name.localeCompare(b.folder.name));
  const options = (list, current, empty) => (empty ? `<option value="">${escapeHtml(empty)}</option>` : '')
    + list.map(x => `<option value="${x.id}" ${current === x.id ? 'selected' : ''}${x.desc ? ` title="${escapeHtml(x.desc)}"` : ''}>${escapeHtml(x.label)}</option>`).join('');

  openModal(isNew ? 'Nouvelle anomalie' : "Modifier l'anomalie", `
    <div class="form-group">
      <label class="field-label">Titre <span class="required">*</span> <span class="hint">[ce qui ne va pas], [où], quand [condition]</span></label>
      <input type="text" id="an-title" value="${v('title')}" placeholder="Ex. Total de la facture faux, écran de facturation, quand une remise est appliquée">
    </div>

    <div class="form-row form-row-3">
      <div class="form-group">
        <label class="field-label">État <span class="hint">defect lifecycle</span></label>
        <select id="an-state">
          ${stateOptions.map(sid => `<option value="${sid}" ${fromState === sid ? 'selected' : ''}>${escapeHtml(anomalyStateLabel(sid))}${sid === fromState ? ' (actuel)' : ''}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="field-label">Severity <span class="hint">l'impact</span></label>
        <select id="an-severity">${options(ANOMALY_SEVERITIES, anomaly.severity)}</select>
      </div>
      <div class="form-group">
        <label class="field-label">Priority <span class="hint">l'urgence, fixée au triage</span></label>
        <select id="an-priority">${options(ANOMALY_PRIORITIES, anomaly.priority, '— à fixer au defect triage —')}</select>
      </div>
    </div>
    <div id="an-state-hint" style="font-size:12px;color:var(--text-soft);margin:-6px 0 12px;"></div>

    <div class="form-row form-row-3">
      <div class="form-group">
        <label class="field-label">Assigné à</label>
        <input type="text" id="an-assignee" value="${v('assignee')}" placeholder="Qui corrige">
      </div>
      <div class="form-group">
        <label class="field-label">Détecté le <span class="hint">et où (DDP)</span></label>
        <input type="date" id="an-detected" value="${v('detectedAt')}">
        <select id="an-found" style="margin-top:6px;"><option value="test" ${anomaly.foundIn !== 'production' ? 'selected' : ''}>Trouvé en test</option><option value="production" ${anomaly.foundIn === 'production' ? 'selected' : ''}>Trouvé en production</option></select>
      </div>
      <div class="form-group">
        <label class="field-label">Type ISTQB</label>
        <select id="an-type">${options(ANOMALY_TYPES, anomaly.type)}</select>
      </div>
    </div>

    <div class="form-group" style="margin-bottom:6px;">
      <label class="field-label">Defect report <span class="hint">champs marqués * obligatoires pour quitter l'état New</span></label>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="field-label">Test environment <span class="required">*</span></label>
        <select id="an-env">${options((state.environments || []).map(e => ({ id: e.id, label: e.title })), anomaly.environmentId, '—')}</select>
      </div>
      <div class="form-group">
        <label class="field-label">Version testée <span class="required">*</span></label>
        <input type="text" id="an-version" value="${v('testedVersion')}" placeholder="Version ou livraison">
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="field-label">${escapeHtml(changeRefLabel())} ou exigence</label>
        <input type="text" id="an-change" value="${v('changeRef')}" placeholder="Référence">
      </div>
      <div class="form-group">
        <label class="field-label">${escapeHtml(defectsToolName ? `Référence dans ${defectsToolName}` : 'Référence dans l’outil des defects')} <span class="hint">si les defects vivent aussi ailleurs</span></label>
        <input type="text" id="an-external" value="${v('externalRef')}" placeholder="Référence externe">
      </div>
    </div>
    <div class="form-group">
      <label class="field-label">Étapes pour reproduire <span class="required">*</span></label>
      <textarea id="an-steps" rows="4" placeholder="1. …&#10;2. …&#10;3. …">${v('stepsToReproduce')}</textarea>
      <button type="button" class="btn btn-sm" id="an-steps-from-case" style="margin-top:6px;align-self:flex-start;">Reprendre les étapes du test case lié</button>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="field-label">Expected result <span class="required">*</span></label>
        <textarea id="an-expected" rows="2">${v('expectedResult')}</textarea>
      </div>
      <div class="form-group">
        <label class="field-label">Test oracle <span class="hint">d'où vient l'expected result</span></label>
        <input type="text" id="an-oracle" value="${v('testOracle')}" placeholder="Spécification, règle métier, comportement en production…">
      </div>
    </div>
    <div class="form-group">
      <label class="field-label">Actual result <span class="required">*</span></label>
      <textarea id="an-actual" rows="2">${v('actualResult')}</textarea>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="field-label">Preuve <span class="hint">journal, numéro de document ; captures plus bas</span></label>
        <input type="text" id="an-evidence" value="${v('evidence')}">
      </div>
      <div class="form-group">
        <label class="field-label">Test data utilisées <span class="hint">aucune donnée réelle de client</span></label>
        <input type="text" id="an-testdata" value="${v('testDataUsed')}" placeholder="Numéros des objets de test">
      </div>
    </div>
    <div class="form-group">
      <label class="field-label">Description / contexte <span class="hint">optionnel</span></label>
      <textarea id="an-description" rows="2">${v('description')}</textarea>
    </div>

    <div class="form-row" data-an-when="deferred">
      <div class="form-group">
        <label class="field-label">Qui accepte le risque <span class="required">*</span></label>
        <input type="text" id="an-deferred-by" value="${v('deferredBy')}" placeholder="Nom et fonction">
      </div>
      <div class="form-group">
        <label class="field-label">Jusqu'à quand <span class="required">*</span></label>
        <input type="date" id="an-deferred-until" value="${v('deferredUntil')}">
      </div>
    </div>
    <div class="form-group" data-an-when="deferred">
      <label class="field-label">Raison du report</label>
      <input type="text" id="an-deferred-reason" value="${v('deferredReason')}">
    </div>
    <div class="form-group" data-an-when="rejected">
      <label class="field-label">Motif du rejet <span class="required">*</span></label>
      <select id="an-reject-reason">${options(ANOMALY_REJECT_REASONS, anomaly.rejectReason, '—')}</select>
    </div>
    <div class="form-group" data-an-when="ready_for_retest closed">
      <label class="field-label">Version qui contient la correction <span class="required">*</span></label>
      <input type="text" id="an-fix-version" value="${v('fixVersion')}">
    </div>
    <div class="form-group" data-an-when="reopened">
      <label class="field-label">Motif de réouverture <span class="required">*</span></label>
      <select id="an-reopen-reason">${options(ANOMALY_REOPEN_REASONS, '', '—')}</select>
    </div>
    <div data-an-when="closed">
      <div class="form-row">
        <div class="form-group">
          <label class="field-label">Root cause <span class="required">*</span> <span class="hint">analysée chaque mois pour la defect prevention</span></label>
          <select id="an-root-cause">${options(ANOMALY_ROOT_CAUSES, anomaly.rootCause, '—')}</select>
        </div>
        <div class="form-group">
          <label class="field-label">Précision sur la root cause</label>
          <input type="text" id="an-root-note" value="${v('rootCauseNote')}">
        </div>
      </div>
      <label style="display:flex;gap:8px;align-items:center;font-size:13px;margin:2px 0;"><input type="checkbox" id="an-confirmed" ${anomaly.confirmationTested ? 'checked' : ''}> Confirmation testing fait <span class="required">*</span></label>
      <label style="display:flex;gap:8px;align-items:center;font-size:13px;margin:2px 0;"><input type="checkbox" id="an-regression" ${anomaly.targetedRegressionDone ? 'checked' : ''}> Targeted regression rejouée <span class="required">*</span></label>
      <label style="display:flex;gap:8px;align-items:center;font-size:13px;margin:2px 0 12px;" title="Plan qualité, S7-7 : le confirmation test d'un defect Major corrigé rejoint la regression suite, quand il est automatisable"><input type="checkbox" id="an-to-regression" ${anomaly.severity === 'critical' || anomaly.severity === 'major' ? 'checked' : ''}> Le confirmation test rejoint la regression suite (type Régression ; candidat à l’automatisation s’il est manuel)</label>
    </div>

    <div class="form-group">
      <label class="field-label">Cas de tests liés <span class="hint">la liaison est requise pour la traçabilité</span></label>
      ${state.testCases.length === 0 ?
        '<p style="font-size:12.5px;color:var(--text-muted);">Aucun cas de test disponible. Créez-en d’abord dans l’onglet « Cas de tests ».</p>' :
        `<div class="picker-filter">
          <input type="text" id="an-cases-search" placeholder="Rechercher un cas de test…">
          <select id="an-cases-folder">
            <option value="">Tous les dossiers</option>
            ${groupedSorted.map(g => `<option value="${g.folder.id}">${escapeHtml(g.folder.name)}</option>`).join('')}
          </select>
          <select id="an-cases-only">
            <option value="">Tous les cas</option>
            <option value="linked">Uniquement liés</option>
            <option value="unlinked">Non liés</option>
          </select>
          <button type="button" class="btn btn-sm" id="an-cases-clear" title="Effacer les filtres">${ICON.close}</button>
        </div>
        <div class="picker" id="an-cases" style="max-height:220px;">
          ${groupedSorted.map(g => `
            <div class="picker-folder-header" data-folder-group="${g.folder.id}">
              ${escapeHtml(g.folder.name)}
            </div>
            ${g.cases.map(c => `
              <label class="picker-item" data-case-id="${c.id}" data-folder-id="${g.folder.id}" data-title="${escapeHtml((c.title || '').toLowerCase())}">
                <input type="checkbox" value="${c.id}" ${(anomaly.testCaseIds || []).includes(c.id) ? 'checked' : ''}>
                <span>${escapeHtml(c.title)}</span>
                <span class="meta">${c.ready ? 'prêt' : 'brouillon'}</span>
              </label>
            `).join('')}
          `).join('')}
        </div>
        <div class="picker-count" id="an-cases-count"></div>`}
    </div>

    <div class="form-row">
      <div class="form-group">
        <label class="field-label">Contournement <span class="hint">si applicable</span></label>
        <textarea id="an-workaround" rows="3" placeholder="Comment l'utilisateur peut éviter le problème en attendant le correctif.">${v('workaround')}</textarea>
      </div>
      <div class="form-group">
        <label class="field-label">Solution <span class="hint">une fois résolue</span></label>
        <textarea id="an-solution" rows="3" placeholder="Description du correctif appliqué.">${v('solution')}</textarea>
      </div>
    </div>

    <div class="form-group">
      <label class="field-label">Personnes impliquées</label>
      <input type="text" id="an-people" value="${v('peopleInvolved')}" placeholder="Rôles ou noms : développeur, PO, testeur…">
    </div>

    <div class="form-group">
      <label class="field-label">${escapeHtml(ticketsLabel())} <span class="hint">tickets de suivi (bug, change). Le lien vient de l'outil des exigences (Outils reliés).</span></label>
      <div class="jira-list" id="an-jira-list"></div>
      <button type="button" class="btn btn-sm" id="an-add-jira" style="margin-top:8px;align-self:flex-start;">${ICON.plus}<span>Ajouter un ticket</span></button>
    </div>

    <div class="form-group">
      <label class="field-label">Captures d'écran <span class="hint">cliquer sur une vignette pour agrandir</span></label>
      <div id="an-shots-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px;margin-bottom:10px;"></div>
      <input type="file" id="an-shot-input" accept="image/*" multiple style="display:none;">
      <button type="button" class="btn" id="an-add-shot">${ICON.image}<span>Ajouter une capture</span></button>
    </div>

    ${!isNew ? `
      <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border);font-size:12px;color:var(--text-muted);">
        <div style="display:flex;gap:18px;flex-wrap:wrap;margin-bottom:6px;">
          <span>Âge <strong>${anomalyAgeDays(anomaly) !== null ? anomalyAgeDays(anomaly) + ' j' : '–'}</strong></span>
          ${anomaly.resolvedAt ? `<span>Fermée le <strong>${escapeHtml((anomaly.resolvedAt || '').slice(0, 10))}</strong></span>` : ''}
          ${anomalyReopenCount(anomaly) ? `<span>Rouverte <strong>${anomalyReopenCount(anomaly)} fois</strong></span>` : ''}
          ${anomaly.legacyClosure ? '<span>Clôturée avant le processus : confirmation testing et root cause non tracés.</span>' : ''}
        </div>
        ${anomaly.history.length ? `<div><strong style="color:var(--text-soft);">Historique</strong><ul style="margin:4px 0 0;padding-left:18px;">${anomaly.history.slice().reverse().map(h => `
          <li>${escapeHtml(new Date(h.at).toLocaleString('fr-CH'))} · ${escapeHtml(h.by || '—')} : ${escapeHtml(anomalyStateLabel(h.from) || '—')} → <strong>${escapeHtml(anomalyStateLabel(h.to))}</strong>${h.reason ? ` · ${escapeHtml(h.reason)}` : ''}</li>`).join('')}</ul></div>` : ''}
      </div>
    ` : ''}
  `, `
    <button class="btn" data-close-modal>Annuler</button>
    <button class="btn btn-primary" id="an-save">${isNew ? 'Créer' : 'Enregistrer'}</button>
  `, (body) => {
    // Blocs propres à l'état choisi (report, rejet, correction, réouverture, clôture)
    const stateSel = body.querySelector('#an-state');
    const syncState = () => {
      const s = stateSel.value;
      body.querySelectorAll('[data-an-when]').forEach(b => { b.style.display = b.dataset.anWhen.split(' ').includes(s) ? '' : 'none'; });
      const meta = ANOMALY_STATES.find(x => x.id === s) || {};
      body.querySelector('#an-state-hint').textContent = meta.who ? `${meta.label} · qui : ${meta.who} · à faire : ${meta.todo}` : '';
    };
    stateSel.addEventListener('change', syncState);
    syncState();

    body.querySelector('#an-steps-from-case').onclick = () => {
      const caseId = (body.querySelector('#an-cases input:checked') || {}).value;
      const c = caseId && state.testCases.find(x => x.id === caseId);
      if (!c) { toast('Cochez d’abord le test case lié, plus bas'); return; }
      const lines = expandSteps(c.steps || []).filter(s => (s.action || '').trim() || (s.expected || '').trim())
        .map((s, i) => `${i + 1}. ${s.action || ''}${s.expected ? ` (attendu : ${s.expected})` : ''}`);
      const ta = body.querySelector('#an-steps');
      ta.value = (ta.value.trim() ? ta.value.trim() + '\n' : '') + lines.join('\n');
    };

    function renderShots() {
      const grid = body.querySelector('#an-shots-grid');
      if (!anomaly.screenshots || anomaly.screenshots.length === 0) {
        grid.innerHTML = '<div style="grid-column:1/-1;font-size:12.5px;color:var(--text-muted);font-style:italic;padding:6px 0;">Aucune capture pour le moment.</div>';
        return;
      }
      grid.innerHTML = anomaly.screenshots.map((s, i) => `
        <div style="position:relative;border:1px solid var(--border);border-radius:var(--radius-sm);overflow:hidden;background:var(--surface-soft);">
          <img src="${s.data}" alt="" data-shot-view="${i}" title="Cliquer pour agrandir" style="width:100%;height:100px;object-fit:cover;display:block;cursor:zoom-in;">
          <button type="button" data-remove-shot="${i}" title="Retirer" style="position:absolute;top:4px;right:4px;width:24px;height:24px;border-radius:50%;background:rgba(31,41,55,0.7);color:white;border:none;display:grid;place-items:center;cursor:pointer;font-size:14px;line-height:1;">×</button>
        </div>
      `).join('');
      grid.querySelectorAll('[data-shot-view]').forEach(img => img.onclick = () => openImageViewer(anomaly.screenshots[+img.dataset.shotView].data));
      grid.querySelectorAll('[data-remove-shot]').forEach(b => b.onclick = (e) => {
        e.stopPropagation();
        anomaly.screenshots.splice(+b.dataset.removeShot, 1);
        renderShots();
      });
    }
    renderShots();

    // Jira tickets editor (reuses .jira-list / .jira-row styles)
    function renderJira() {
      const c = body.querySelector('#an-jira-list');
      const total = anomaly.jiraTickets.length;
      if (total === 0) {
        c.innerHTML = '<div style="font-size:12.5px;color:var(--text-muted);font-style:italic;padding:6px 0;">Aucun ticket lié. Cliquez sur « Ajouter un ticket » pour en lier un.</div>';
        return;
      }
      c.innerHTML = anomaly.jiraTickets.map((t, i) => `
        <div class="jira-row">
          <div class="jira-num">${i + 1}</div>
          <input type="text" class="jira-key" data-an-jira-key="${i}" value="${escapeHtml(t.key || '')}" placeholder="ABC-1234">
          <input type="text" data-an-jira-summary="${i}" value="${escapeHtml(t.summary || '')}" placeholder="Description courte">
          <div class="jira-actions">
            <button type="button" class="btn-icon btn-ghost" data-an-jira-up="${i}" ${i === 0 ? 'disabled' : ''} title="Monter">↑</button>
            <button type="button" class="btn-icon btn-ghost" data-an-jira-down="${i}" ${i === total - 1 ? 'disabled' : ''} title="Descendre">↓</button>
            <button type="button" class="btn-icon btn-ghost" data-an-jira-remove="${i}" title="Retirer">${ICON.close}</button>
          </div>
        </div>
      `).join('');
      c.querySelectorAll('[data-an-jira-key]').forEach(el => el.addEventListener('input', e => { anomaly.jiraTickets[+el.dataset.anJiraKey].key = e.target.value; }));
      c.querySelectorAll('[data-an-jira-summary]').forEach(el => el.addEventListener('input', e => { anomaly.jiraTickets[+el.dataset.anJiraSummary].summary = e.target.value; }));
      c.querySelectorAll('[data-an-jira-up]').forEach(b => b.onclick = () => {
        const i = +b.dataset.anJiraUp;
        if (i > 0) { [anomaly.jiraTickets[i - 1], anomaly.jiraTickets[i]] = [anomaly.jiraTickets[i], anomaly.jiraTickets[i - 1]]; renderJira(); }
      });
      c.querySelectorAll('[data-an-jira-down]').forEach(b => b.onclick = () => {
        const i = +b.dataset.anJiraDown;
        if (i < anomaly.jiraTickets.length - 1) { [anomaly.jiraTickets[i + 1], anomaly.jiraTickets[i]] = [anomaly.jiraTickets[i], anomaly.jiraTickets[i + 1]]; renderJira(); }
      });
      c.querySelectorAll('[data-an-jira-remove]').forEach(b => b.onclick = () => { anomaly.jiraTickets.splice(+b.dataset.anJiraRemove, 1); renderJira(); });
    }
    renderJira();
    body.querySelector('#an-add-jira').onclick = () => {
      anomaly.jiraTickets.push({ key: '', summary: '' });
      renderJira();
      setTimeout(() => {
        const rows = body.querySelectorAll('[data-an-jira-key]');
        if (rows.length > 0) rows[rows.length - 1].focus();
      }, 0);
    };

    // Wire test case picker filters
    const anCasesPicker = body.querySelector('#an-cases');
    if (anCasesPicker) {
      const anSearch = body.querySelector('#an-cases-search');
      const anFolderSel = body.querySelector('#an-cases-folder');
      const anOnlySel = body.querySelector('#an-cases-only');
      const anClear = body.querySelector('#an-cases-clear');
      const anCount = body.querySelector('#an-cases-count');

      const applyAnCasesFilter = () => {
        const term = (anSearch?.value || '').toLowerCase().trim();
        const folderId = anFolderSel?.value || '';
        const only = anOnlySel?.value || '';
        const visibleByFolder = {};
        anCasesPicker.querySelectorAll('.picker-item').forEach(item => {
          const fid = item.dataset.folderId;
          const title = item.dataset.title || '';
          const checked = item.querySelector('input').checked;
          let show = true;
          if (term && !title.includes(term)) show = false;
          if (folderId && fid !== folderId) show = false;
          if (only === 'linked' && !checked) show = false;
          if (only === 'unlinked' && checked) show = false;
          item.style.display = show ? '' : 'none';
          if (show) visibleByFolder[fid] = (visibleByFolder[fid] || 0) + 1;
        });
        anCasesPicker.querySelectorAll('[data-folder-group]').forEach(h => {
          h.style.display = visibleByFolder[h.dataset.folderGroup] > 0 ? '' : 'none';
        });
        const totalVisible = Object.values(visibleByFolder).reduce((a, b) => a + b, 0);
        const totalChecked = anCasesPicker.querySelectorAll('input:checked').length;
        if (anCount) {
          anCount.innerHTML = `<span>${totalChecked} cas lié${totalChecked > 1 ? 's' : ''}</span><span>${totalVisible} affiché${totalVisible > 1 ? 's' : ''}</span>`;
        }
      };

      if (anSearch) anSearch.addEventListener('input', applyAnCasesFilter);
      if (anFolderSel) anFolderSel.addEventListener('change', applyAnCasesFilter);
      if (anOnlySel) anOnlySel.addEventListener('change', applyAnCasesFilter);
      if (anClear) anClear.onclick = () => {
        if (anSearch) anSearch.value = '';
        if (anFolderSel) anFolderSel.value = '';
        if (anOnlySel) anOnlySel.value = '';
        applyAnCasesFilter();
      };
      anCasesPicker.querySelectorAll('input[type="checkbox"]').forEach(cb => {
        cb.addEventListener('change', applyAnCasesFilter);
      });
      applyAnCasesFilter();
    }

    body.querySelector('#an-add-shot').onclick = () => body.querySelector('#an-shot-input').click();
    body.querySelector('#an-shot-input').onchange = async (e) => {
      const files = Array.from(e.target.files || []);
      anomaly.screenshots = anomaly.screenshots || [];
      for (const file of files) {
        try {
          const data = await compressImage(file, 1200, 0.7);
          anomaly.screenshots.push({ name: file.name, data });
        } catch (err) {
          toast('Image illisible : ' + (file.name || ''));
        }
      }
      e.target.value = '';
      renderShots();
    };

    document.getElementById('an-save').onclick = () => {
      const val = sel => body.querySelector(sel).value.trim();
      const toState = stateSel.value;
      anomaly.title = val('#an-title');
      anomaly.severity = body.querySelector('#an-severity').value;
      anomaly.priority = body.querySelector('#an-priority').value;
      anomaly.type = body.querySelector('#an-type').value;
      anomaly.assignee = val('#an-assignee');
      anomaly.detectedAt = body.querySelector('#an-detected').value || anomaly.detectedAt || today();
      anomaly.foundIn = body.querySelector('#an-found').value;
      anomaly.environmentId = body.querySelector('#an-env').value;
      anomaly.testedVersion = val('#an-version');
      anomaly.changeRef = val('#an-change');
      anomaly.externalRef = val('#an-external');
      anomaly.stepsToReproduce = val('#an-steps');
      anomaly.expectedResult = val('#an-expected');
      anomaly.testOracle = val('#an-oracle');
      anomaly.actualResult = val('#an-actual');
      anomaly.evidence = val('#an-evidence');
      anomaly.testDataUsed = val('#an-testdata');
      anomaly.description = val('#an-description');
      anomaly.deferredBy = val('#an-deferred-by');
      anomaly.deferredUntil = body.querySelector('#an-deferred-until').value;
      anomaly.deferredReason = val('#an-deferred-reason');
      anomaly.rejectReason = body.querySelector('#an-reject-reason').value;
      anomaly.fixVersion = val('#an-fix-version');
      anomaly.rootCause = body.querySelector('#an-root-cause').value;
      anomaly.rootCauseNote = val('#an-root-note');
      anomaly.confirmationTested = body.querySelector('#an-confirmed').checked;
      anomaly.targetedRegressionDone = body.querySelector('#an-regression').checked;
      const reopenReason = body.querySelector('#an-reopen-reason').value;
      anomaly.testCaseIds = Array.from(body.querySelectorAll('#an-cases input:checked')).map(i => i.value);
      anomaly.workaround = val('#an-workaround');
      anomaly.solution = val('#an-solution');
      anomaly.peopleInvolved = val('#an-people');
      anomaly.jiraTickets = (anomaly.jiraTickets || [])
        .map(t => ({ key: (t.key || '').trim().toUpperCase(), summary: (t.summary || '').trim() }))
        .filter(t => t.key || t.summary);

      if (!anomaly.title) { toast('Le titre est requis'); return; }
      // Règles du modèle « Defect management », vérifiées au changement d'état
      if (toState !== fromState) {
        const problems = [];
        if (toState !== 'new' && toState !== 'rejected') {
          const missing = defectReportMissing(anomaly);
          if (missing.length) problems.push(`defect report incomplet (${missing.map(f => f.label).join(', ')}) : un defect incomplet reste à l'état New`);
        }
        if (['triaged', 'in_fix', 'ready_for_retest', 'reopened'].includes(toState)) {
          if (!anomaly.priority) problems.push('priority à fixer');
          if (!anomaly.assignee) problems.push('personne assignée');
        }
        if (toState === 'deferred' && (!anomaly.deferredBy || !anomaly.deferredUntil)) problems.push('qui accepte le risque, et jusqu’à quand');
        if (toState === 'rejected' && !anomaly.rejectReason) problems.push('motif du rejet');
        if (toState === 'ready_for_retest' && !anomaly.fixVersion) problems.push('version qui contient la correction');
        if (toState === 'reopened' && !reopenReason) problems.push('motif de réouverture');
        if (toState === 'closed') {
          if (!anomaly.rootCause) problems.push('root cause');
          if (!anomaly.confirmationTested || !anomaly.targetedRegressionDone) problems.push('confirmation testing et targeted regression');
        }
        if (problems.length) { toast(`Pour passer à ${anomalyStateLabel(toState)} : ${problems.join(' ; ')}`); return; }

        const reason = toState === 'reopened' ? anomalyListLabel(ANOMALY_REOPEN_REASONS, reopenReason)
          : toState === 'rejected' ? anomalyListLabel(ANOMALY_REJECT_REASONS, anomaly.rejectReason)
          : toState === 'deferred' ? `risque accepté par ${anomaly.deferredBy} jusqu’au ${anomaly.deferredUntil}`
          : toState === 'closed' ? `root cause : ${anomalyListLabel(ANOMALY_ROOT_CAUSES, anomaly.rootCause)}`
          : toState === 'ready_for_retest' ? `corrigé dans ${anomaly.fixVersion}` : '';
        anomaly.history.push({ at: new Date().toISOString(), by: (QASession.username && QASession.username()) || '', from: isNew ? null : fromState, to: toState, reason });
        if (toState === 'reopened') { anomaly.reopenReason = reopenReason; anomaly.confirmationTested = false; anomaly.targetedRegressionDone = false; }
        if (toState === 'ready_for_retest') anomaly.fixedAt = new Date().toISOString();
        if (toState === 'closed') delete anomaly.legacyClosure;
        // S7-7 : le confirmation test d'un defect corrigé rejoint la regression suite
        if (toState === 'closed' && body.querySelector('#an-to-regression').checked) {
          anomaly.testCaseIds.forEach(cid => {
            const c = state.testCases.find(x => x.id === cid);
            if (!c) return;
            if (!(c.types || []).includes('regression')) c.types = [...(c.types || []), 'regression'];
            if ((c.automationStatus || 'manual') === 'manual') setAutomationStatus(c, 'candidate');
          });
        }
        const willBeOpen = (ANOMALY_STATES.find(s => s.id === toState) || {}).kind === 'open';
        anomaly.resolvedAt = willBeOpen ? null : new Date().toISOString();
        anomaly.state = toState;
      } else if (isNew) {
        anomaly.history.push({ at: new Date().toISOString(), by: (QASession.username && QASession.username()) || '', from: null, to: toState, reason: 'signalé' });
      }

      if (isNew) {
        state.anomalies.push(anomaly);
      } else {
        const idx = state.anomalies.findIndex(a => a.id === id);
        state.anomalies[idx] = anomaly;
      }
      save();
      closeModal();
      switchTab('anomalies');
      toast(isNew ? 'Anomalie créée' : 'Anomalie modifiée');
    };
  });
}

/* ===== Empty state ===== */
function emptyState(title, sub) {
  return `
    <div class="empty-state">
      ${ICON.empty}
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(sub)}</p>
    </div>
  `;
}

