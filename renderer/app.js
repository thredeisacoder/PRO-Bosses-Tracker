// ═══════════════════════════════════════════════════════
//  PRO Bosses Tracker — Renderer Logic (Cyberpunk Overhaul)
// ═══════════════════════════════════════════════════════

// ─── State ───
let allBosses = [];
let currentRegion = 'all';
let currentSearch = '';
let currentStatusFilter = 'all';
let settings = {};
let soonThresholdMs = 60 * 60 * 1000;
let updateIntervalId = null;

// New Layout State (Cached in LocalStorage)
let currentViewMode = localStorage.getItem('viewMode') || 'list'; // 'list' | 'grid'
let currentSortBy = localStorage.getItem('sortBy') || 'status';  // 'status' | 'name' | 'cooldown' | 'region'

// Flag to control slide-in animations
let shouldAnimateNextRender = true;

// ─── Initialization ───
document.addEventListener('DOMContentLoaded', init);

async function init() {
    settings = await window.api.getSettings();
    soonThresholdMs = (settings.soon_threshold_minutes || 60) * 60 * 1000;

    await refreshBossData('init');
    setupEventListeners();
    startTimers();

    // Listen for notifications from main process
    window.api.onBossNotification((data) => {
        if (data.type === 'ready') {
            showToast(`⚔️ ${data.boss.name} is READY!`, 'ready');
        } else if (data.type === 'soon') {
            const minutes = Math.ceil(data.boss.remaining_ms / 60000);
            showToast(`⏰ ${data.boss.name} sắp ready (~${minutes} phút)`, 'soon');
        }
    });

    // Listen for window state changes
    window.api.onWindowStateChanged((state) => {
        const icon = document.getElementById('maximize-icon');
        if (state.isMaximized) {
            icon.innerHTML = '<path d="M3 5h8v8H3zM5 3h8v8" fill="none" stroke="currentColor" stroke-width="1.3"/>';
        } else {
            icon.innerHTML = '<rect width="12" height="12" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/>';
        }
    });
}

async function refreshBossData(caller = 'unknown') {
    shouldAnimateNextRender = true;
    allBosses = await window.api.getBosses();
    renderAll();
}

function startTimers() {
    // Update countdowns locally every second
    updateIntervalId = setInterval(localUpdate, 1000);
}

// ─── Local Update (every second) ───
function localUpdate() {
    const now = Date.now();
    let statusChanged = false;

    allBosses.forEach(boss => {
        if (boss.defeated_at && boss.ready_at) {
            const readyAt = new Date(boss.ready_at).getTime();
            const defeatedAt = new Date(boss.defeated_at).getTime();
            const newRemaining = Math.max(0, readyAt - now);
            const newProgress = Math.min(1, (now - defeatedAt) / boss.cooldown_ms);

            const oldStatus = boss.status;

            if (newRemaining === 0 && oldStatus !== 'ready') {
                boss.status = 'ready';
                boss.progress = 1;
                statusChanged = true;
            } else if (newRemaining > 0 && newRemaining <= soonThresholdMs && oldStatus === 'cooling') {
                boss.status = 'soon';
                statusChanged = true;
            }

            boss.remaining_ms = newRemaining;
            boss.progress = newProgress;
        }
    });

    if (statusChanged) {
        shouldAnimateNextRender = false; // Status changes should update status color and text without sliding up
        renderAll();
    } else {
        updateCountdownDisplays();
        renderStats();
    }
}

function updateCountdownDisplays() {
    document.querySelectorAll('.boss-row[data-boss-id]').forEach(row => {
        const bossId = row.dataset.bossId;
        const boss = allBosses.find(b => b.id === bossId);
        if (!boss) return;

        const countdownEl = row.querySelector('.countdown-text');
        const progressEl = row.querySelector('.progress-fill');

        if (countdownEl) {
            countdownEl.textContent = getCountdownText(boss);
        }
        if (progressEl) {
            progressEl.style.width = `${(boss.progress * 100).toFixed(2)}%`;
        }
    });
}

// ═══════════════════════════════════════════════════════
//  Rendering
// ═══════════════════════════════════════════════════════

function renderAll() {
    renderStats();
    renderRegionCounts();
    const filtered = getFilteredBosses();
    renderBossGrid(filtered);
    renderResultCount(filtered.length);

    // Always reset animation flag after drawing is complete
    shouldAnimateNextRender = false;
}

function renderStats() {
    const counts = { ready: 0, soon: 0, cooling: 0, not_set: 0 };
    allBosses.forEach(b => counts[b.status]++);

    document.getElementById('stat-ready').textContent = counts.ready;
    document.getElementById('stat-soon').textContent = counts.soon;
    document.getElementById('stat-cooling').textContent = counts.cooling;
    document.getElementById('stat-not-set').textContent = counts.not_set;
}

function renderRegionCounts() {
    const counts = { all: allBosses.length };
    allBosses.forEach(b => {
        const key = b.region.toLowerCase();
        counts[key] = (counts[key] || 0) + 1;
    });

    document.querySelectorAll('.region-btn').forEach(btn => {
        const region = btn.dataset.region;
        const countEl = btn.querySelector('.region-count');
        if (countEl && counts[region] !== undefined) {
            countEl.textContent = counts[region];
        }
    });
}

function renderResultCount(count) {
    document.getElementById('result-count').textContent = `${count} boss${count !== 1 ? 'es' : ''}`;
}

function getFilteredBosses() {
    return allBosses
        .filter(boss => {
            if (currentRegion !== 'all' && boss.region.toLowerCase() !== currentRegion) return false;
            if (currentSearch) {
                const q = currentSearch.toLowerCase();
                if (!boss.name.toLowerCase().includes(q) &&
                    !boss.location.toLowerCase().includes(q) &&
                    !boss.region.toLowerCase().includes(q)) return false;
            }
            if (currentStatusFilter !== 'all' && boss.status !== currentStatusFilter) return false;
            return true;
        })
        .sort((a, b) => {
            if (currentSortBy === 'status') {
                const order = { ready: 0, soon: 1, cooling: 2, not_set: 3 };
                const diff = order[a.status] - order[b.status];
                if (diff !== 0) return diff;
                // Sub-sort by remaining time ascending
                if (a.status === 'cooling' || a.status === 'soon') {
                    return a.remaining_ms - b.remaining_ms;
                }
                return a.name.localeCompare(b.name);
            } else if (currentSortBy === 'name') {
                return a.name.localeCompare(b.name);
            } else if (currentSortBy === 'cooldown') {
                const aTime = a.status === 'not_set' ? Infinity : a.remaining_ms;
                const bTime = b.status === 'not_set' ? Infinity : b.remaining_ms;
                if (aTime !== bTime) return aTime - bTime;
                return a.name.localeCompare(b.name);
            } else if (currentSortBy === 'region') {
                const regDiff = a.region.localeCompare(b.region);
                if (regDiff !== 0) return regDiff;
                return a.name.localeCompare(b.name);
            }
            return 0;
        });
}

function renderBossGrid(bosses) {
    const grid = document.getElementById('boss-grid');
    grid.className = 'view-' + currentViewMode;

    if (bosses.length === 0) {
        grid.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">🔍</div>
                <p>No bosses match your filters</p>
            </div>
        `;
        return;
    }

    let html = '';

    if (currentViewMode === 'list') {
        // List header
        html += `
        <div class="list-header">
            <span></span>
            <span>Boss</span>
            <span>Region</span>
            <span>Location</span>
            <span>Cooldown</span>
            <span>Status</span>
            <span style="text-align:right">Actions</span>
        </div>`;
    }

    html += bosses.map((boss, i) => createBossRowHTML(boss, i)).join('');
    grid.innerHTML = html;
}

function createBossRowHTML(boss, index) {
    const statusLabels = {
        ready: '● READY',
        soon: '◐ SOON',
        cooling: '○ COOLING',
        not_set: '— NOT SET'
    };

    const regionColors = {
        Kanto: '#ff4a5a',
        Johto: '#3b82f6',
        Hoenn: '#10b981',
        Sinnoh: '#a855f7'
    };

    const regionColor = regionColors[boss.region] || '#05ffaa';

    // Action buttons
    let actionsHTML;
    if (boss.status === 'ready' || boss.status === 'not_set') {
        actionsHTML = `<button class="btn-action btn-defeat" onclick="event.stopPropagation(); markDefeated('${boss.id}')">⚔ Defeated</button>`;
    } else {
        actionsHTML = `<button class="btn-action btn-reset" onclick="event.stopPropagation(); resetCooldown('${boss.id}')">↺ Reset</button>`;
    }

    // Subtitle (defeated date)
    const subtitle = boss.defeated_at
        ? `Defeated: ${formatDate(boss.defeated_at)}`
        : '';

    // Requirements detail panel
    let detailsHTML = '';
    if (boss.requirements.length > 0 || boss.defeated_at) {
        let detailParts = [];
        if (boss.defeated_at) {
            detailParts.push(`<div class="row-defeated-info">⏱ Defeated: ${formatDate(boss.defeated_at)} · Cooldown: ${(boss.cooldown_hours / 24).toFixed(0)} days</div>`);
        }
        if (boss.requirements.length > 0) {
            detailParts.push(`
                <div class="row-details-reqs">
                    <div class="detail-label">Requirements</div>
                    <ul>${boss.requirements.map(r => `<li>${escapeHTML(r)}</li>`).join('')}</ul>
                </div>
            `);
        }
        detailsHTML = `<div class="row-details hidden" data-details-for="${boss.id}">${detailParts.join('')}</div>`;
    }

    const animateClass = shouldAnimateNextRender ? 'animate' : '';

    return `
    <div class="boss-row status-${boss.status} ${animateClass}" data-boss-id="${boss.id}" style="animation-delay: ${Math.min(index * 20, 400)}ms" onclick="toggleRowDetails('${boss.id}')">
        <div class="row-status-dot"></div>
        <div class="row-name">
            <span class="boss-name">${escapeHTML(boss.name)}</span>
            ${subtitle ? `<span class="boss-subtitle">${subtitle}</span>` : ''}
        </div>
        <span class="region-badge" style="--region-color: ${regionColor}">${boss.region}</span>
        <span class="row-location" title="${escapeHTML(boss.location)}">📍 ${escapeHTML(boss.location)}</span>
        <div class="row-cooldown">
            <div class="progress-track">
                <div class="progress-fill" style="width: dots(boss.progress * 100).toFixed(2)}%"></div>
            </div>
            <div class="countdown-text">${getCountdownText(boss)}</div>
        </div>
        <span class="status-badge ${boss.status}">${statusLabels[boss.status]}</span>
        <div class="row-actions">${actionsHTML}</div>
        ${(boss.requirements.length > 0 || boss.defeated_at) && currentViewMode === 'list' ? '<button class="row-expand-btn" onclick="event.stopPropagation(); toggleRowDetails(\'' + boss.id + '\')">▾</button>' : ''}
    </div>
    ${detailsHTML}
    `;
}

// ─── Helpers ───
function getCountdownText(boss) {
    if (boss.status === 'not_set') return '—';
    if (boss.status === 'ready') return '✨ Ready!';

    const ms = boss.remaining_ms;
    const days = Math.floor(ms / 86400000);
    const hours = Math.floor((ms % 86400000) / 3600000);
    const minutes = Math.floor((ms % 3600000) / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);

    let parts = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0 || days > 0) parts.push(`${hours}h`);
    parts.push(`${minutes}m`);
    if (days === 0) parts.push(`${seconds}s`);

    return parts.join(' ');
}

function formatDate(isoString) {
    const d = new Date(isoString);
    const dateStr = d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const timeStr = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    return `${dateStr} ${timeStr}`;
}

function escapeHTML(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

// ─── Actions ───
async function markDefeated(bossId) {
    const boss = allBosses.find(b => b.id === bossId);
    await window.api.markDefeated(bossId);
    await refreshBossData('markDefeated');
    showToast(`⚔️ ${boss ? boss.name : 'Boss'} marked as defeated!`, 'success');
}

async function resetCooldown(bossId) {
    const boss = allBosses.find(b => b.id === bossId);
    await window.api.resetCooldown(bossId);
    await refreshBossData('resetCooldown');
    showToast(`↺ ${boss ? boss.name : 'Boss'} cooldown reset`, 'info');
}

function toggleRowDetails(bossId) {
    const details = document.querySelector(`[data-details-for="${bossId}"]`);
    if (!details) return;
    details.classList.toggle('hidden');
}

// ─── Event Listeners ───
function setupEventListeners() {
    // Set initial toggle layout active state & Sort Select value
    document.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('btn-view-' + currentViewMode).classList.add('active');
    document.getElementById('sort-select').value = currentSortBy;

    // ─── View Toggle Click listeners ───
    document.getElementById('btn-view-list').addEventListener('click', () => {
        if (currentViewMode === 'list') return;
        currentViewMode = 'list';
        localStorage.setItem('viewMode', 'list');
        document.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
        document.getElementById('btn-view-list').classList.add('active');
        shouldAnimateNextRender = true;
        renderAll();
    });

    document.getElementById('btn-view-grid').addEventListener('click', () => {
        if (currentViewMode === 'grid') return;
        currentViewMode = 'grid';
        localStorage.setItem('viewMode', 'grid');
        document.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
        document.getElementById('btn-view-grid').classList.add('active');
        shouldAnimateNextRender = true;
        renderAll();
    });

    // ─── Sort Select dropdown listener ───
    document.getElementById('sort-select').addEventListener('change', (e) => {
        currentSortBy = e.target.value;
        localStorage.setItem('sortBy', currentSortBy);
        shouldAnimateNextRender = true;
        renderAll();
    });

    // ─── Region navigation ───
    document.querySelectorAll('.region-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.region-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentRegion = btn.dataset.region;
            shouldAnimateNextRender = true;
            renderAll();
        });
    });

    // ─── Status filter navigation ───
    document.querySelectorAll('.status-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.status-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentStatusFilter = btn.dataset.status;
            shouldAnimateNextRender = true;
            renderAll();
        });
    });

    // ─── Stats Bar status card quick filters ───
    document.querySelectorAll('.stat-card[data-status-filter]').forEach(card => {
        card.addEventListener('click', () => {
            const filterValue = card.dataset.statusFilter;
            
            // Sync with sidebar quick filters selection
            document.querySelectorAll('.status-btn').forEach(b => {
                if (b.dataset.status === filterValue) {
                    b.classList.add('active');
                } else {
                    b.classList.remove('active');
                }
            });

            currentStatusFilter = filterValue;
            shouldAnimateNextRender = true;
            renderAll();
        });
    });

    // ─── Search ───
    const searchInput = document.getElementById('search-input');
    const searchClear = document.getElementById('search-clear');

    searchInput.addEventListener('input', (e) => {
        currentSearch = e.target.value;
        searchClear.classList.toggle('hidden', !currentSearch);
        shouldAnimateNextRender = true;
        renderAll();
    });

    searchClear.addEventListener('click', () => {
        searchInput.value = '';
        currentSearch = '';
        searchClear.classList.add('hidden');
        searchInput.focus();
        shouldAnimateNextRender = true;
        renderAll();
    });

    // ─── Window controls ───
    document.getElementById('btn-minimize').addEventListener('click', () => window.api.minimizeWindow());
    document.getElementById('btn-maximize').addEventListener('click', () => window.api.maximizeWindow());
    document.getElementById('btn-close').addEventListener('click', () => window.api.closeWindow());

    // ─── Settings ───
    document.getElementById('btn-settings').addEventListener('click', openSettings);
    document.getElementById('btn-close-settings').addEventListener('click', closeSettings);
    document.getElementById('btn-cancel-settings').addEventListener('click', closeSettings);
    document.getElementById('settings-overlay').addEventListener('click', closeSettings);
    document.getElementById('btn-save-settings').addEventListener('click', saveSettings);

    // ─── Keyboard shortcuts ───
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeSettings();
        }
        if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
            e.preventDefault();
            searchInput.focus();
            searchInput.select();
        }
    });
}

// ─── Settings ───
async function openSettings() {
    settings = await window.api.getSettings();

    document.getElementById('setting-notifications').checked = settings.notifications_enabled !== false;
    document.getElementById('setting-notify-before').value = settings.notify_minutes_before || 30;
    document.getElementById('setting-soon-threshold').value = settings.soon_threshold_minutes || 60;

    document.getElementById('settings-modal').classList.remove('hidden');
    document.getElementById('settings-overlay').classList.remove('hidden');
}

function closeSettings() {
    document.getElementById('settings-modal').classList.add('hidden');
    document.getElementById('settings-overlay').classList.add('hidden');
}

async function saveSettings() {
    const newSettings = {
        notifications_enabled: document.getElementById('setting-notifications').checked,
        notify_minutes_before: parseInt(document.getElementById('setting-notify-before').value) || 30,
        soon_threshold_minutes: parseInt(document.getElementById('setting-soon-threshold').value) || 60
    };

    await window.api.saveSettings(newSettings);
    settings = newSettings;
    soonThresholdMs = settings.soon_threshold_minutes * 60 * 1000;

    closeSettings();
    showToast('✅ Settings saved!', 'success');
    await refreshBossData('saveSettings');
}

// ─── Toast Notifications ───
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
        <span class="toast-message">${message}</span>
        <button class="toast-close" onclick="this.parentElement.remove()">✕</button>
    `;
    container.appendChild(toast);

    // Auto-remove after 4 seconds
    setTimeout(() => {
        if (toast.parentElement) {
            toast.classList.add('toast-exit');
            setTimeout(() => {
                if (toast.parentElement) toast.remove();
            }, 300);
        }
    }, 4000);
}
