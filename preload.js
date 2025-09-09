const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object.
contextBridge.exposeInMainWorld('electronAPI', {
    // Game
    launchGame: (options) => ipcRenderer.invoke('launch-game', options),

    // Files & Folders
    checkFiles: (gamePath) => ipcRenderer.invoke('check-files', gamePath),
    selectFolder: () => ipcRenderer.invoke('select-folder'),
    openFolder: (folderPath) => ipcRenderer.invoke('open-folder', folderPath),

    // Settings
    saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),
    loadSettings: () => ipcRenderer.invoke('load-settings'),

    // System
    getSystemInfo: () => ipcRenderer.invoke('get-system-info'),

    // Updater
    restartApp: () => ipcRenderer.send('restart-app'),

    // A secure way to add listeners in the renderer
    on: (channel, callback) => {
        // List of valid channels to listen to
        const validChannels = ['update-available', 'update-downloaded', 'download-progress'];
        if (validChannels.includes(channel)) {
            // Deliberately strip event as it includes `sender`
            ipcRenderer.on(channel, (event, ...args) => callback(...args));
        }
    },
});