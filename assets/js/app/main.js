/* Catalogue de tests — module « main.js ».
   Fait partie de l'application principale (index.html). L'ordre de chargement
   des <script> compte : voir index.html. Ne pas ouvrir isolément. */
/* ===== Nouvelle version publiée =====
   GitHub Pages garde index.html 10 minutes en cache : juste après un déploiement, le navigateur
   peut charger l'ancienne page avec des scripts déjà neufs, et des boutons échouent. On compare
   la version affichée en bas à gauche à celle de la page sur le serveur, sans cache, et on
   propose de recharger. */
const APP_VERSION = ((document.getElementById('app-version') || {}).textContent || '').trim().replace(/^v/, '');
let _versionCheckedAt = 0;
async function checkAppVersion(force) {
  if (location.protocol === 'file:' || !APP_VERSION) return;
  if (!force && Date.now() - _versionCheckedAt < 5 * 60000) return;
  _versionCheckedAt = Date.now();
  try {
    const res = await fetch(location.pathname + '?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) return;
    const m = (await res.text()).match(/id="app-version"[^>]*>\s*v([\d.]+)\s*</);
    if (m && m[1] !== APP_VERSION) showUpdateBanner(m[1]);
  } catch (e) { /* hors ligne : rien à signaler */ }
}
function showUpdateBanner(version) {
  if (document.getElementById('update-banner')) return;
  const bar = document.createElement('div');
  bar.id = 'update-banner';
  bar.className = 'update-banner';
  bar.innerHTML = `<span>Une nouvelle version du catalogue est publiée (v${escapeHtml(version)}). Tant que la page n’est pas rechargée, certaines actions peuvent échouer.</span>
    <button class="btn btn-sm btn-primary" id="update-reload">Recharger</button>`;
  document.body.appendChild(bar);
  document.getElementById('update-reload').onclick = () => location.reload();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkAppVersion(false); });
/* Une action qui échoue ne reste pas silencieuse : message, et vérification de la version. */
window.addEventListener('error', (e) => {
  // Seules nos erreurs comptent (pas celles d'une extension du navigateur)
  if (!e.filename || (location.protocol !== 'file:' && !e.filename.startsWith(location.origin))) return;
  toast('Cette action a échoué (' + (e.message || 'erreur inattendue') + '). Rechargez la page avec Ctrl+F5 ; si l’erreur revient, signalez-la.', 8000);
  checkAppVersion(true);
});

/* ===== Init ===== */
function renderSessionBar() {
  const sess = QASession.get();
  const bar = document.getElementById('session-bar');
  if (!bar || !sess) return;
  const label = (window.QAPerm && QAPerm.roleLabel(sess.role)) || sess.role || 'user';
  bar.innerHTML = `
    <div class="who">
      <strong>${escapeHtml(sess.username)}</strong>
      <small>${escapeHtml(label)}</small>
    </div>
    <button class="logout" id="btn-logout" title="Se deconnecter">Sortir</button>
  `;
  document.getElementById('btn-logout').onclick = () => QASession.logout();
  if (window.QAPerm && QAPerm.canManageUsers()) {
    document.getElementById('admin-link').style.display = '';
  }
  if (sess.mustChangePassword) {
    toast('Pensez a changer votre mot de passe par defaut (Administration).');
  }
}

async function init() {
  renderSessionBar();
  // Demande au navigateur de NE PAS evincer le stockage de ce site (localStorage +
  // IndexedDB). Sans ca, Chrome/Edge peuvent purger le PAT et la session sous pression
  // disque ou apres inactivite. A accorder une fois; persiste ensuite pour l'origine.
  try {
    if (navigator.storage && navigator.storage.persist) {
      const already = navigator.storage.persisted && await navigator.storage.persisted();
      if (!already) await navigator.storage.persist();
    }
  } catch (e) { /* non bloquant */ }
  await load();
  buildNav();
  switchTab('dashboard');
  await updateStorageIndicator();
  updateFileBanner();
  checkAppVersion(true);

  // Sidebar shortcuts
  document.getElementById('sb-export').onclick = exportJSON;
  document.getElementById('sb-import').onclick = () => document.getElementById('sb-import-file').click();
  document.getElementById('sb-import-file').onchange = (e) => {
    importJSONFile(e.target.files[0]);
    e.target.value = '';
  };
  document.getElementById('btn-refresh-github').onclick = async () => {
    setSyncIndicator('busy', 'Rechargement…');
    // Vide le cache local pour forcer un fetch frais
    localStorage.removeItem(QA_CONFIG.cacheKey);
    await load();
    switchTab(currentTab || 'dashboard');
    toast('Donnees rechargees depuis GitHub');
  };
  // Applique les droits sur les boutons de la sidebar (export/import) une fois le DOM pret.
  if (window.QAPerm) QAPerm.applyPermissionGates(document);

  // Filet de securite: quand l'onglet se ferme/masque, pousse tout de suite les
  // changements en attente au lieu d'attendre le debounce. Meilleur effort — le
  // drapeau _dirty garantit de toute facon la re-synchro au prochain chargement.
  window.addEventListener('pagehide', () => {
    if (_dirty && window.QAGitHub && QAGitHub.getPat() && !_githubSyncBusy) {
      if (_githubSyncTimer) clearTimeout(_githubSyncTimer);
      pushToGitHub();
    }
  });
}
init();
