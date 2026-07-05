const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
    // Data
    getBosses: () => ipcRenderer.invoke('get-bosses'),
    markDefeated: (bossId) => ipcRenderer.invoke('mark-defeated', bossId),
    resetCooldown: (bossId) => ipcRenderer.invoke('reset-cooldown', bossId),

    // Settings
    getSettings: () => ipcRenderer.invoke('get-settings'),
    saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),

    // Window controls
    minimizeWindow: () => ipcRenderer.invoke('window-minimize'),
    maximizeWindow: () => ipcRenderer.invoke('window-maximize'),
    closeWindow: () => ipcRenderer.invoke('window-close'),
    isMaximized: () => ipcRenderer.invoke('window-is-maximized'),

    // Events from main process
    onBossNotification: (callback) => {
        ipcRenderer.on('boss-notification', (_event, data) => callback(data));
    },
    onWindowStateChanged: (callback) => {
        ipcRenderer.on('window-state-changed', (_event, state) => callback(state));
    }
});
