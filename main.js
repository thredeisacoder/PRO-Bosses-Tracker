const { app, BrowserWindow, ipcMain, Notification } = require('electron');
const path = require('path');
const fs = require('fs');

// ─── Paths (portable: relative to app directory) ───
const DATABASE_PATH = path.join(__dirname, 'pro_tracker_database.json');
const USER_DATA_PATH = path.join(__dirname, 'user_data.json');

let mainWindow = null;
let bosses = [];
let userData = {};
let notificationCheckInterval = null;
const notifiedSoon = new Set();
const notifiedReady = new Set();

// ─────────────────────────────────────────────────────
//  Data Management
// ─────────────────────────────────────────────────────

function loadDatabase() {
    const raw = fs.readFileSync(DATABASE_PATH, 'utf-8');
    bosses = JSON.parse(raw).bosses;
}

function loadUserData() {
    try {
        if (fs.existsSync(USER_DATA_PATH)) {
            const raw = fs.readFileSync(USER_DATA_PATH, 'utf-8');
            userData = JSON.parse(raw);
            // Ensure all required fields exist
            if (!userData.settings) userData.settings = createDefaultSettings();
            if (!userData.boss_records) userData.boss_records = {};
        } else {
            userData = createDefaultUserData();
            saveUserData();
        }
    } catch (err) {
        console.error('Error loading user data:', err);
        userData = createDefaultUserData();
        saveUserData();
    }
}

function createDefaultSettings() {
    return {
        notifications_enabled: true,
        notify_minutes_before: 30,
        soon_threshold_minutes: 60
    };
}

function createDefaultUserData() {
    return {
        version: 1,
        settings: createDefaultSettings(),
        boss_records: {}
    };
}

function saveUserData() {
    try {
        fs.writeFileSync(USER_DATA_PATH, JSON.stringify(userData, null, 4), 'utf-8');
    } catch (err) {
        console.error('Error saving user data:', err);
    }
}

function getMergedBosses() {
    const now = Date.now();
    const soonThresholdMs = (userData.settings.soon_threshold_minutes || 60) * 60 * 1000;

    return bosses.map(boss => {
        const record = userData.boss_records[boss.id] || {};
        const defeatedAt = record.defeated_at ? new Date(record.defeated_at).getTime() : null;
        const cooldownMs = boss.cooldown_hours * 3600 * 1000;
        const readyAt = defeatedAt ? defeatedAt + cooldownMs : null;

        let status, remainingMs = 0, progress = 0;

        if (!defeatedAt) {
            status = 'not_set';
        } else if (now >= readyAt) {
            status = 'ready';
            progress = 1;
        } else {
            remainingMs = readyAt - now;
            progress = (now - defeatedAt) / cooldownMs;
            status = remainingMs <= soonThresholdMs ? 'soon' : 'cooling';
        }

        return {
            ...boss,
            defeated_at: record.defeated_at || null,
            ready_at: readyAt ? new Date(readyAt).toISOString() : null,
            status,
            remaining_ms: remainingMs,
            cooldown_ms: cooldownMs,
            progress: Math.min(1, Math.max(0, progress))
        };
    });
}

// ─────────────────────────────────────────────────────
//  Notifications
// ─────────────────────────────────────────────────────

function initNotificationStates() {
    const mergedBosses = getMergedBosses();
    mergedBosses.forEach(boss => {
        if (boss.status === 'ready' && boss.defeated_at) {
            notifiedReady.add(boss.id);
        }
        if ((boss.status === 'soon') && boss.defeated_at) {
            notifiedSoon.add(boss.id);
        }
    });
}

function startNotificationChecker() {
    if (notificationCheckInterval) clearInterval(notificationCheckInterval);

    notificationCheckInterval = setInterval(() => {
        if (!userData.settings.notifications_enabled) return;
        checkNotifications();
    }, 30000); // Check every 30 seconds
}

function checkNotifications() {
    if (!userData.settings.notifications_enabled) return;

    const mergedBosses = getMergedBosses();
    const notifyBeforeMs = (userData.settings.notify_minutes_before || 30) * 60 * 1000;

    mergedBosses.forEach(boss => {
        // Boss just became ready
        if (boss.status === 'ready' && boss.defeated_at && !notifiedReady.has(boss.id)) {
            notifiedReady.add(boss.id);
            showNativeNotification(
                `⚔️ ${boss.name} is READY!`,
                `${boss.name} tại ${boss.location} (${boss.region}) đã sẵn sàng!`
            );
            sendToRenderer('boss-notification', { type: 'ready', boss });
        }

        // Boss is almost ready (within notify threshold)
        if ((boss.status === 'soon' || boss.status === 'cooling') && boss.defeated_at) {
            if (boss.remaining_ms <= notifyBeforeMs && !notifiedSoon.has(boss.id)) {
                notifiedSoon.add(boss.id);
                const minutes = Math.ceil(boss.remaining_ms / 60000);
                showNativeNotification(
                    `⏰ ${boss.name} sắp ready!`,
                    `${boss.name} sẽ sẵn sàng trong ~${minutes} phút!`
                );
                sendToRenderer('boss-notification', { type: 'soon', boss });
            }
        }
    });
}

function showNativeNotification(title, body) {
    if (Notification.isSupported()) {
        const notification = new Notification({
            title,
            body,
            silent: false
        });
        notification.on('click', () => {
            if (mainWindow) {
                mainWindow.show();
                mainWindow.focus();
            }
        });
        notification.show();
    }
}

function sendToRenderer(channel, data) {
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send(channel, data);
    }
}

// ─────────────────────────────────────────────────────
//  Window
// ─────────────────────────────────────────────────────

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1280,
        height: 820,
        minWidth: 900,
        minHeight: 600,
        frame: false,
        backgroundColor: '#080c0a',
        icon: path.join(__dirname, 'renderer', 'img', 'Poké_Ball_icon.png'),
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true
        },
        show: false
    });

    mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });

    mainWindow.on('maximize', () => {
        sendToRenderer('window-state-changed', { isMaximized: true });
    });

    mainWindow.on('unmaximize', () => {
        sendToRenderer('window-state-changed', { isMaximized: false });
    });
}

// ─────────────────────────────────────────────────────
//  IPC Handlers
// ─────────────────────────────────────────────────────

function setupIPC() {
    ipcMain.handle('get-bosses', () => getMergedBosses());

    ipcMain.handle('mark-defeated', (_event, bossId) => {
        const now = new Date().toISOString();
        if (!userData.boss_records) userData.boss_records = {};
        userData.boss_records[bossId] = { defeated_at: now };
        notifiedSoon.delete(bossId);
        notifiedReady.delete(bossId);
        saveUserData();
        return { success: true, defeated_at: now };
    });

    ipcMain.handle('reset-cooldown', (_event, bossId) => {
        if (userData.boss_records && userData.boss_records[bossId]) {
            delete userData.boss_records[bossId];
        }
        notifiedSoon.delete(bossId);
        notifiedReady.delete(bossId);
        saveUserData();
        return { success: true };
    });

    ipcMain.handle('get-settings', () => userData.settings);

    ipcMain.handle('save-settings', (_event, settings) => {
        userData.settings = { ...userData.settings, ...settings };
        saveUserData();
        return { success: true };
    });

    ipcMain.handle('window-minimize', () => {
        if (mainWindow) mainWindow.minimize();
    });

    ipcMain.handle('window-maximize', () => {
        if (mainWindow) {
            mainWindow.isMaximized() ? mainWindow.unmaximize() : mainWindow.maximize();
        }
    });

    ipcMain.handle('window-close', () => {
        if (mainWindow) mainWindow.close();
    });

    ipcMain.handle('window-is-maximized', () => {
        return mainWindow ? mainWindow.isMaximized() : false;
    });
}

// ─────────────────────────────────────────────────────
//  App Lifecycle
// ─────────────────────────────────────────────────────

app.whenReady().then(() => {
    loadDatabase();
    loadUserData();
    setupIPC();
    createWindow();
    initNotificationStates();
    startNotificationChecker();
});

app.on('window-all-closed', () => {
    if (notificationCheckInterval) clearInterval(notificationCheckInterval);
    app.quit();
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
