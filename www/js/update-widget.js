// ===== Smart Version & Update Widget + Dynamic Status Bar =====

const widgetCSS = `
<style>
    /* (Keep all your existing widget CSS here) */
    .nav-update-widget { display: none; position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); z-index: 2000; justify-content: center; font-family: inherit; }
    .nav-update-widget.show-update { display: flex; animation: subtle-attention 1s ease-out 1; }
    .version-pill { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 6px 16px; background-color: var(--continue-bg); border: 1px solid var(--accent-color); border-radius: 50px; color: var(--accent-color); box-shadow: 0 4px 12px var(--shadow-color); cursor: pointer; transition: transform 100ms ease-out; }
    .version-pill:active { transform: scale(0.96); }
    .version-pill .status-title { font-size: 0.85rem; font-weight: bold; display: flex; align-items: center; gap: 6px; white-space: nowrap; }
    .version-pill .status-sub { font-size: 0.7rem; opacity: 0.9; margin-top: 2px; white-space: nowrap; }
    .badge-new { font-size: 0.6rem; background: var(--accent-color); color: var(--bg-primary); padding: 2px 6px; border-radius: 10px; font-weight: bold; text-transform: uppercase; }
    @keyframes subtle-attention { 0% { transform: translateX(-50%) translateY(15px); opacity: 0; } 100% { transform: translateX(-50%) translateY(0); opacity: 1; } }
</style>
`;

const widgetHTML = `
<div class="nav-update-widget" id="updateWidgetContainer">
    <div id="versionPill" class="version-pill" onclick="handleUpdateClick()">
        <div class="status-title" id="pillTitle"></div>
        <div class="status-sub" id="pillSub"></div>
    </div>
</div>
`;

// ===== DYNAMIC STATUS BAR LOGIC =====
const THEME_COLORS = {
    light: '#f8f9fa',
    dark:  '#12151e',
    sepia: '#f4ecd8',
    green: '#e8f0e8'
};

function updateStatusBarColor() {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
    const color = THEME_COLORS[currentTheme] || '#f8f9fa';
    
    let metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (!metaThemeColor) {
        metaThemeColor = document.createElement('meta');
        metaThemeColor.name = 'theme-color';
        document.head.appendChild(metaThemeColor);
    }
    metaThemeColor.setAttribute('content', color);
}

// ===== VERSION UPDATE LOGIC =====
const VERSION_URL = 'https://danshehuisah.github.io/Deewan/www/version.json';
const VERSION_CACHE_KEY = 'remoteVersionCache_v3';
const VERSION_CACHE_TTL = 6 * 60 * 60 * 1000;
let localVersion = null;
let hasUpdate = false;
let appTranslations = {};

async function loadLocalVersion() {
    try {
        const base = window.location.pathname.includes('/html/') ? '../' : '';
        const res = await fetch(`${base}version.json`, { cache: 'no-store' });
        const data = await res.json();
        localVersion = data.version;
    } catch { localVersion = null; }
}

function compareVersions(a, b) {
    const pa = String(a).split('.').map(n => parseInt(n, 10) || 0);
    const pb = String(b).split('.').map(n => parseInt(n, 10) || 0);
    const len = Math.max(pa.length, pb.length);
    for (let i = 0; i < len; i++) {
        const x = pa[i] || 0, y = pb[i] || 0;
        if (x > y) return 1;
        if (x < y) return -1;
    }
    return 0;
}

async function fetchRemoteVersion() {
    try {
        const cached = JSON.parse(localStorage.getItem(VERSION_CACHE_KEY) || 'null');
        if (cached && Date.now() - cached.at < VERSION_CACHE_TTL && cached.version) return cached.version;
    } catch {}

    let body = null;
    if (window.Capacitor?.Plugins?.CapacitorHttp) {
        try {
            const res = await window.Capacitor.Plugins.CapacitorHttp.get({ url: VERSION_URL });
            body = res.data;
        } catch (e) {}
    }

    if (!body) {
        try {
            const res = await fetch(VERSION_URL, { cache: 'no-store' });
            if (res.ok) body = await res.text();
        } catch (e) {}
    }

    if (!body) return null;

    try {
        const json = typeof body === 'string' ? JSON.parse(body) : body;
        if (json.version) {
            localStorage.setItem(VERSION_CACHE_KEY, JSON.stringify({ version: json.version, at: Date.now() }));
            return json.version;
        }
    } catch {}
    return null;
}

function renderWidgetText() {
    const container = document.getElementById('updateWidgetContainer');
    const titleEl = document.getElementById('pillTitle');
    const subEl = document.getElementById('pillSub');
    if (!container || !titleEl || !subEl) return;

    if (!hasUpdate) {
        container.classList.remove('show-update');
        return;
    }

    container.classList.add('show-update');
    const lang = document.documentElement.getAttribute('lang') || 'ar';
    const t = appTranslations[lang]?.app || {};

    if (lang === 'ar') {
        titleEl.innerHTML = `${t.ver_update_btn || 'تحديث متاح'} <span class="badge-new">${t.ver_new_badge || 'جديد'}</span>`;
        subEl.textContent = t.ver_update_ready || 'إصدار أحدث جاهز للتنزيل';
    } else if (lang === 'fr') {
        titleEl.innerHTML = `${t.ver_update_btn || 'Mise à jour dispo'} <span class="badge-new">${t.ver_new_badge || 'Nouveau'}</span>`;
        subEl.textContent = t.ver_update_ready || 'Une nouvelle version est prête';
    } else {
        titleEl.innerHTML = `${t.ver_update_btn || 'Update available'} <span class="badge-new">${t.ver_new_badge || 'New'}</span>`;
        subEl.textContent = t.ver_update_ready || 'A newer version is ready';
    }
}

async function checkForUpdate() {
    if (!navigator.onLine) return;
    if (!localVersion) await loadLocalVersion();
    if (!localVersion) return;

    const remote = await fetchRemoteVersion();
    if (!remote) return;

    hasUpdate = compareVersions(remote, localVersion) > 0;
    renderWidgetText();
}

window.handleUpdateClick = function() {
    if (!hasUpdate) return;
    const pkg = 'com.khodimuldiwan.diwan';
    if (window.Capacitor?.Plugins?.App) {
        window.Capacitor.Plugins.App.openUrl({ url: `market://details?id=${pkg}` })
            .catch(() => window.open(`https://play.google.com/store/apps/details?id=${pkg}`, '_blank'));
    } else {
        window.open(`https://play.google.com/store/apps/details?id=${pkg}`, '_blank');
    }
};

async function loadWidgetTranslations() {
    const langs = ['ar', 'en', 'fr'];
    for (const lang of langs) {
        try {
            const base = window.location.pathname.includes('/html/') ? '../' : '';
            const res = await fetch(`${base}locales/${lang}.json`);
            if (res.ok) appTranslations[lang] = await res.json();
        } catch(e) {}
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    document.head.insertAdjacentHTML('beforeend', widgetCSS);
    document.body.insertAdjacentHTML('beforeend', widgetHTML);

    // Initialize Status Bar immediately on load
    updateStatusBarColor();

    await loadWidgetTranslations();
    await loadLocalVersion();
    await checkForUpdate();

    window.addEventListener('online', checkForUpdate);

    // ===== OBSERVE CHANGES (Language & Theme) =====
    const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
            if (mutation.attributeName === 'lang') {
                renderWidgetText(); 
            }
            if (mutation.attributeName === 'data-theme') {
                updateStatusBarColor(); // Updates status bar when user changes theme
            }
        });
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'data-theme'] });
});