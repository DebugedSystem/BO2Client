const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const { spawn, exec } = require('child_process');
const util = require('util');
const path = require('path');
const fs = require('fs');
const { autoUpdater } = require('electron-updater');
const Store = require('electron-store');

const execPromise = util.promisify(exec);

// Initialize electron store for settings
const store = new Store();

let mainWindow;

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        minWidth: 800,
        minHeight: 600,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
        },
        icon: path.join(__dirname, 'assets/icon.png'),
        show: false,
        titleBarStyle: 'default',
        frame: true,
        resizable: true
    });

    mainWindow.loadFile('index.html');

    // Show window when ready
    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
        // Check for updates after the window has been shown
        autoUpdater.checkForUpdatesAndNotify();
    });

    // Auto-updater event listeners
    autoUpdater.on('update-available', () => {
        mainWindow.webContents.send('update-available');
    });

    autoUpdater.on('update-downloaded', () => {
        mainWindow.webContents.send('update-downloaded');
    });

    autoUpdater.on('download-progress', (progressObj) => {
        mainWindow.webContents.send('download-progress', progressObj);
    });

    // Listen for the renderer to signal a restart
    ipcMain.on('restart-app', () => {
        autoUpdater.quitAndInstall();
    });

    // Handle window closed
    mainWindow.on('closed', () => {
        mainWindow = null;
    });

    // Remove menu bar
    mainWindow.setMenuBarVisibility(false);
}

// App event handlers
app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});

// IPC handlers for game launching
ipcMain.handle('launch-game', async (event, { executable, gamePath, args }) => {
    try {
        console.log(`Launching ${executable} from ${gamePath}`);
        console.log(`Arguments: ${args}`);
        
        // Verify game path exists
        if (!fs.existsSync(gamePath)) {
            throw new Error(`Game path does not exist: ${gamePath}`);
        }
        
        // Verify executable exists
        const executablePath = path.join(gamePath, executable);
        if (!fs.existsSync(executablePath)) {
            throw new Error(`Game executable not found: ${executablePath}`);
        }
        
        // Build command arguments array
        const commandArgs = args ? args.split(' ').filter(arg => arg.trim()) : [];
        
        // Launch the game using spawn
        const gameProcess = spawn(executablePath, commandArgs, {
            cwd: gamePath,
            detached: true,
            stdio: 'ignore'
        });
        
        // Detach the process so it can run independently
        gameProcess.unref();
        
        console.log(`Game launched with PID: ${gameProcess.pid}`);
        
        return { 
            success: true, 
            message: 'Game launched successfully',
            pid: gameProcess.pid,
            executable: executable
        };
        
    } catch (error) {
        console.error('Launch error:', error);
        throw error;
    }
});

// IPC handler for checking files
ipcMain.handle('check-files', async (event, gamePath) => {
    try {
        const files = {
            't6mp.exe': fs.existsSync(path.join(gamePath, 't6mp.exe')),
            't6zm.exe': fs.existsSync(path.join(gamePath, 't6zm.exe')),
            'binkw32.dll': fs.existsSync(path.join(gamePath, 'binkw32.dll'))
        };
        
        const allFilesExist = Object.values(files).every(exists => exists);
        
        return {
            success: true,
            files: files,
            allFilesExist: allFilesExist,
            gamePath: gamePath
        };
        
    } catch (error) {
        console.error('File check error:', error);
        throw error;
    }
});

// IPC handler for folder selection dialog
ipcMain.handle('select-folder', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openDirectory'],
        title: 'Select Game Directory'
    });
    
    if (!result.canceled && result.filePaths.length > 0) {
        return result.filePaths[0];
    }
    
    return null;
});

// IPC handler for opening folder in explorer
ipcMain.handle('open-folder', async (event, folderPath) => {
    try {
        await shell.openPath(folderPath);
        return { success: true };
    } catch (error) {
        console.error('Open folder error:', error);
        throw error;
    }
});

// IPC handlers for settings
ipcMain.handle('save-settings', async (event, settings) => {
    try {
        store.set('settings', settings);
        return { success: true };
    } catch (error) {
        console.error('Save settings error:', error);
        throw error;
    }
});

ipcMain.handle('load-settings', async () => {
    try {
        const settings = store.get('settings', {
            gamePath: 'D:\\Games\\pluto_t6_full_game',
            resolution: '1920x1080',
            windowed: false,
            fps: 0,
            console: false
        });
        return settings;
    } catch (error) {
        console.error('Load settings error:', error);
        throw error;
    }
});

// IPC handler for getting system info
ipcMain.handle('get-system-info', async () => {
    const os = require('os');
    
    return {
        platform: os.platform(),
        arch: os.arch(),
        release: os.release(),
        totalMemory: os.totalmem(),
        freeMemory: os.freemem(),
        cpus: os.cpus().length
    };
});
