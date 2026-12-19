import {
  createProject,
  snapshotProjectVersion,
  exportProjectPackage,
  importProjectPackage
} from '../../packages/core/src/project-service.mjs';
import { getTranslation } from '../../packages/core/src/i18n.mjs';

const STORAGE_KEY = 'cineai_studio_projects_v1';
const SETTINGS_KEY = 'cineai_studio_settings_v1';

const NAV_ITEMS = [
  'projects', 'director', 'story', 'characters', 'scenes',
  'providers', 'audio', 'timeline', 'qc', 'export', 'publish', 'settings'
];

const PROVIDER_CATALOG = [
  { key: 'openai', name: 'OpenAI / ChatGPT', mode: 'BYOK / Official API', caps: 'Story, Script, Vision, Image, TTS' },
  { key: 'anthropic', name: 'Anthropic / Claude', mode: 'BYOK / Official API', caps: 'Story, Script, QC Reasoning' },
  { key: 'gemini', name: 'Google / Gemini', mode: 'BYOK / Official API', caps: 'Story, Vision, Multimodal Analysis' },
  { key: 'veo', name: 'Google Veo', mode: 'Official API (where enabled)', caps: 'Scene Video Generation' },
  { key: 'runway', name: 'Runway', mode: 'BYOK / Official API', caps: 'Scene Video Generation' },
  { key: 'kling', name: 'Kling', mode: 'Official API / Regional', caps: 'Scene Video Generation' },
  { key: 'elevenlabs', name: 'ElevenLabs', mode: 'BYOK / Official API', caps: 'Voices, Dialogue, SFX' },
  { key: 'suno', name: 'Suno', mode: 'Manual Import (check API)', caps: 'Music Cues' },
  { key: 'local_ffmpeg', name: 'Local FFmpeg Pipeline', mode: 'Desktop / Server Worker', caps: 'Assembly, Mixing, Export' }
];

const state = {
  locale: 'en',
  highContrast: false,
  activeView: 'projects',
  showCreateForm: false,
  activeProjectId: null,
  projects: [],
  bundles: {}
};

async function loadBundles() {
  const [enRes, bnRes] = await Promise.all([
    fetch('../../packages/i18n/en.json'),
    fetch('../../packages/i18n/bn.json')
  ]);
  state.bundles.en = await enRes.json();
  state.bundles.bn = await bnRes.json();
}

function t(key) {
  return getTranslation(state.bundles[state.locale], key, state.bundles.en);
}

function loadLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    state.projects = raw ? JSON.parse(raw) : [];
    const settingsRaw = localStorage.getItem(SETTINGS_KEY);
    if (settingsRaw) {
      const s = JSON.parse(settingsRaw);
      state.locale = s.locale || 'en';
      state.highContrast = Boolean(s.highContrast);
    }
    if (state.projects.length > 0 && !state.activeProjectId) {
      state.activeProjectId = state.projects[0].id;
    }
  } catch {
    state.projects = [];
  }
}

function saveLocalState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.projects));
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({
    locale: state.locale,
    highContrast: state.highContrast
  }));
}

function applyStaticLabels() {
  document.documentElement.lang = state.locale;
  document.body.classList.toggle('high-contrast', state.highContrast);
  document.getElementById('locale-select').value = state.locale;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
}

function renderSidebar() {
  const nav = document.getElementById('sidebar-nav');
  nav.innerHTML = '';
  for (const id of NAV_ITEMS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `nav-btn ${state.activeView === id ? 'active' : ''}`;
    btn.textContent = t(`nav.${id}`);
    btn.setAttribute('aria-current', state.activeView === id ? 'page' : 'false');
    btn.addEventListener('click', () => {
      state.activeView = id;
      render();
    });
    nav.appendChild(btn);
  }
}

function renderProjectsView(root) {
  const header = document.createElement('div');
  header.className = 'panel-header';
  header.innerHTML = `<h2>${t('projects.title')}</h2>`;

  const actions = document.createElement('div');
  actions.className = 'btn-row';
  actions.style.marginTop = '0';

  const newBtn = document.createElement('button');
  newBtn.className = 'btn btn-primary';
  newBtn.textContent = t('projects.newProject');
  newBtn.addEventListener('click', () => {
    state.showCreateForm = !state.showCreateForm;
    render();
  });
  actions.appendChild(newBtn);

  const importInput = document.createElement('input');
  importInput.type = 'file';
  importInput.accept = '.json';
  importInput.className = 'sr-only';
  importInput.addEventListener('change', async () => {
    const file = importInput.files?.[0];
    if (!file) return;
    try {
      const imported = importProjectPackage(await file.text());
      state.projects.unshift(imported);
      state.activeProjectId = imported.id;
      saveLocalState();
      render();
    } catch (err) {
      alert(err.message);
    }
  });

  const importBtn = document.createElement('button');
  importBtn.className = 'btn';
  importBtn.textContent = t('projects.importJsonBtn');
  importBtn.addEventListener('click', () => importInput.click());
  actions.appendChild(importBtn);
  actions.appendChild(importInput);

  header.appendChild(actions);
  root.appendChild(header);

  if (state.showCreateForm) {
    const formCard = document.createElement('form');
    formCard.className = 'card';
    formCard.style.marginBottom = '16px';
    formCard.innerHTML = `
      <h3>${t('projects.createHeading')}</h3>
      <div class="form-grid">
        <div class="field">
          <label for="p-title">${t('projects.fieldTitle')}</label>
          <input id="p-title" required placeholder="e.g. Monsoon Over Sylhet" />
        </div>
        <div class="field">
          <label for="p-lang">${t('projects.fieldMovieLang')}</label>
          <select id="p-lang">
            <option value="en">English</option>
            <option value="bn">Bangla (বাংলা)</option>
            <option value="hi">Hindi</option>
            <option value="ar">Arabic</option>
            <option value="es">Spanish</option>
            <option value="fr">French</option>
          </select>
        </div>
        <div class="field">
          <label for="p-aspect">${t('projects.fieldAspect')}</label>
          <select id="p-aspect">
            <option value="16:9">16:9</option>
            <option value="9:16">9:16</option>
            <option value="1:1">1:1</option>
            <option value="4:5">4:5</option>
          </select>
        </div>
        <div class="field">
          <label for="p-res">${t('projects.fieldResolution')}</label>
          <select id="p-res">
            <option value="1080p">1080p</option>
            <option value="4k">4K (Desktop / Cloud)</option>
            <option value="720p">720p (Low-Resource)</option>
          </select>
        </div>
        <div class="field">
          <label for="p-mode">${t('projects.fieldDirectorMode')}</label>
          <select id="p-mode">
            <option value="guided">${t('director.modes.guided')}</option>
            <option value="automatic">${t('director.modes.automatic')}</option>
            <option value="manual">${t('director.modes.manual')}</option>
          </select>
        </div>
        <div class="field">
          <label for="p-persona">${t('projects.fieldPersona')}</label>
          <select id="p-persona">
            <option value="professional">${t('director.personas.professional')}</option>
            <option value="friendly">${t('director.personas.friendly')}</option>
            <option value="expert">${t('director.personas.expert')}</option>
          </select>
        </div>
        <div class="field field-full">
          <label for="p-desc">${t('projects.fieldDescription')}</label>
          <textarea id="p-desc" rows="3" placeholder="Enter your story concept or prompt..."></textarea>
        </div>
      </div>
      <div class="btn-row">
        <button type="submit" class="btn btn-primary">${t('projects.createBtn')}</button>
        <button type="button" class="btn" id="cancel-create">${t('projects.cancelBtn')}</button>
      </div>
    `;
    formCard.querySelector('#cancel-create').addEventListener('click', () => {
      state.showCreateForm = false;
      render();
    });
    formCard.addEventListener('submit', (e) => {
      e.preventDefault();
      const proj = createProject({
        title: formCard.querySelector('#p-title').value,
        description: formCard.querySelector('#p-desc').value,
        primaryLanguage: formCard.querySelector('#p-lang').value,
        uiLocale: state.locale,
        aspectRatio: formCard.querySelector('#p-aspect').value,
        targetResolution: formCard.querySelector('#p-res').value,
        directorMode: formCard.querySelector('#p-mode').value,
        directorPersona: formCard.querySelector('#p-persona').value
      });
      state.projects.unshift(snapshotProjectVersion(proj, 'Initial creation'));
      state.activeProjectId = proj.id;
      state.showCreateForm = false;
      saveLocalState();
      render();
    });
    root.appendChild(formCard);
  }

  if (state.projects.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'card muted';
    empty.textContent = t('projects.empty');
    root.appendChild(empty);
    return;
  }

  const grid = document.createElement('div');
  grid.className = 'card-grid';
  for (const p of state.projects) {
    const card = document.createElement('article');
    card.className = 'card';
    card.innerHTML = `
      <h3>${escapeHtml(p.title)}</h3>
      <p class="muted">${escapeHtml(p.description || '—')}</p>
      <p class="muted">${p.aspectRatio} · ${p.targetResolution} · ${p.primaryLanguage.toUpperCase()} · v${p.versions?.length || 1}</p>
    `;
    const row = document.createElement('div');
    row.className = 'btn-row';

    const expBtn = document.createElement('button');
    expBtn.className = 'btn';
    expBtn.textContent = t('projects.exportJsonBtn');
    expBtn.addEventListener('click', () => {
      const blob = new Blob([exportProjectPackage(p)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'project'}.cineai.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    const delBtn = document.createElement('button');
    delBtn.className = 'btn btn-danger';
    delBtn.textContent = t('projects.deleteBtn');
    delBtn.addEventListener('click', () => {
      state.projects = state.projects.filter((x) => x.id !== p.id);
      saveLocalState();
      render();
    });

    row.appendChild(expBtn);
    row.appendChild(delBtn);
    card.appendChild(row);
    grid.appendChild(card);
  }
  root.appendChild(grid);
}

function renderProvidersView(root) {
  root.innerHTML = `
    <div class="panel-header">
      <h2>${t('providers.title')}</h2>
      <span class="badge badge-accent">${t('providers.freeFirst')}</span>
    </div>
    <div class="card" style="margin-bottom:14px">
      <p class="muted" style="margin:0">${t('providers.note')}</p>
    </div>
    <div class="card-grid">
      ${PROVIDER_CATALOG.map((p) => `
        <article class="card">
          <h3>${p.name}</h3>
          <p class="muted">${p.caps}</p>
          <p class="muted">${p.mode}</p>
          <span class="badge">${t('providers.unconfigured')}</span>
        </article>
      `).join('')}
    </div>
  `;
}

function renderDirectorView(root) {
  root.innerHTML = `
    <div class="panel-header"><h2>${t('nav.director')}</h2></div>
    <div class="card-grid">
      ${['automatic', 'guided', 'manual'].map((m) => `
        <article class="card">
          <h3>${t(`director.modes.${m}`)}</h3>
          <p class="muted">${t(`director.modeDescriptions.${m}`)}</p>
        </article>
      `).join('')}
    </div>
  `;
}

function renderSettingsView(root) {
  root.innerHTML = `
    <div class="panel-header"><h2>${t('settings.title')}</h2></div>
    <div class="card">
      <div class="form-grid">
        <div class="field">
          <label for="settings-lang">${t('settings.uiLanguage')}</label>
          <select id="settings-lang">
            <option value="en" ${state.locale === 'en' ? 'selected' : ''}>English</option>
            <option value="bn" ${state.locale === 'bn' ? 'selected' : ''}>বাংলা (Bangla)</option>
          </select>
        </div>
        <div class="field">
          <label for="settings-contrast">${t('settings.accessibility')}</label>
          <button type="button" id="settings-contrast" class="btn">${state.highContrast ? 'ON' : 'OFF'}</button>
        </div>
      </div>
      <p class="muted" style="margin-top:12px">${t('settings.storageNotice')}</p>
    </div>
  `;
  root.querySelector('#settings-lang').addEventListener('change', (e) => {
    state.locale = e.target.value;
    saveLocalState();
    render();
  });
  root.querySelector('#settings-contrast').addEventListener('click', () => {
    state.highContrast = !state.highContrast;
    saveLocalState();
    render();
  });
}

function renderPlaceholderPhaseModule(root, viewKey) {
  root.innerHTML = `
    <div class="panel-header">
      <h2>${t(`nav.${viewKey}`)}</h2>
      <span class="badge">Planned (Phase 3–8)</span>
    </div>
    <div class="card">
      <p class="muted" style="margin:0">
        This workspace module is scaffolded in the navigation shell and database schema (<code>db/schema.sql</code>).
        Functional execution will be implemented in its scheduled development phase without simulated outputs.
      </p>
    </div>
  `;
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function render() {
  applyStaticLabels();
  renderSidebar();
  const root = document.getElementById('view-container');
  root.innerHTML = '';

  switch (state.activeView) {
    case 'projects': renderProjectsView(root); break;
    case 'providers': renderProvidersView(root); break;
    case 'director': renderDirectorView(root); break;
    case 'settings': renderSettingsView(root); break;
    default: renderPlaceholderPhaseModule(root, state.activeView); break;
  }
}

document.getElementById('locale-select').addEventListener('change', (e) => {
  state.locale = e.target.value;
  saveLocalState();
  render();
});

loadLocalState();
await loadBundles();
render();
