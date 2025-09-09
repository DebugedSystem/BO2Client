class CODClient {
    constructor() {
        this.gamePath = 'D:\\Games\\pluto_t6_full_game';
        this.settings = {
            resolution: '1920x1080',
            windowed: false,
            fps: 0,
            console: false
        };
        
        this.init();
        this.loadSettings();
    }

    init() {
        // Launch button event listeners
        document.querySelectorAll('.launch-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const exe = e.target.getAttribute('data-exe');
                this.launchGame(exe);
            });
        });

        // Settings event listeners
        document.getElementById('resolution').addEventListener('change', (e) => {
            this.settings.resolution = e.target.value;
            this.saveSettings();
        });

        document.getElementById('windowed').addEventListener('change', (e) => {
            this.settings.windowed = e.target.value === 'true';
            this.saveSettings();
        });

        document.getElementById('fps').addEventListener('change', (e) => {
            this.settings.fps = parseInt(e.target.value);
            this.saveSettings();
        });

        document.getElementById('console').addEventListener('change', (e) => {
            this.settings.console = e.target.checked;
            this.saveSettings();
        });

        // Path management
        document.getElementById('changePathBtn').addEventListener('click', () => {
            this.showPathModal();
        });

        document.getElementById('browsePath').addEventListener('click', () => {
            this.browsePath();
        });

        document.getElementById('savePath').addEventListener('click', () => {
            this.savePath();
        });

        document.getElementById('cancelPath').addEventListener('click', () => {
            this.hidePathModal();
        });

        // Footer links
        document.getElementById('openGameFolder').addEventListener('click', (e) => {
            e.preventDefault();
            this.openGameFolder();
        });

        document.getElementById('aboutBtn').addEventListener('click', (e) => {
            e.preventDefault();
            this.showAboutModal();
        });

        document.getElementById('closeAbout').addEventListener('click', () => {
            this.hideAboutModal();
        });

        // Modal close on background click
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    modal.style.display = 'none';
                }
            });
        });

        // Update game path display
        this.updateGamePathDisplay();
        this.checkGameFiles();
        this.setupUpdateListeners();
    }

    setupUpdateListeners() {
        window.electronAPI.on('update-available', () => {
            this.showNotification('Update available! Downloading in the background.', 'info');
        });

        window.electronAPI.on('download-progress', (progressObj) => {
            const statusText = document.querySelector('#status .status-text');
            if (statusText) {
                statusText.textContent = `Downloading Update: ${Math.floor(progressObj.percent)}%`;
            }
        });

        window.electronAPI.on('update-downloaded', () => {
            this.showNotification('Update downloaded. It will be installed on restart. Restart now?', 'success', true);
        });
    }

    async launchGame(executable) {
        const statusIndicator = document.getElementById('status');
        const statusDot = statusIndicator.querySelector('.status-dot');
        const statusText = statusIndicator.querySelector('.status-text');

        try {
            // Update status
            statusDot.style.background = '#ff9800';
            statusText.textContent = 'Launching...';
            statusText.style.color = '#ff9800';

            // Build command line arguments
            const args = this.buildCommandArgs();

            // Show launch notification
            this.showNotification(`Launching ${executable === 't6mp.exe' ? 'Multiplayer' : 'Zombies'}...`, 'info');

            // Execute the game using Electron IPC
            const result = await window.electronAPI.launchGame({
                executable: executable,
                gamePath: this.gamePath,
                args: args
            });

            if (result.success) {
                statusDot.style.background = '#4CAF50';
                statusText.textContent = 'Game Launched';
                statusText.style.color = '#4CAF50';
                
                this.showNotification('Game launched successfully!', 'success');
                
                // Reset status after 5 seconds
                setTimeout(() => {
                    statusDot.style.background = '#4CAF50';
                    statusText.textContent = 'Ready to Launch';
                    statusText.style.color = '#4CAF50';
                }, 5000);
            } else {
                throw new Error(result.message || 'Failed to launch game');
            }

        } catch (error) {
            console.error('Launch error:', error);
            statusDot.style.background = '#f44336';
            statusText.textContent = 'Launch Failed';
            statusText.style.color = '#f44336';
            
            this.showNotification('Failed to launch game. Check game path and files.', 'error');
            
            // Reset status after 3 seconds
            setTimeout(() => {
                statusDot.style.background = '#4CAF50';
                statusText.textContent = 'Ready to Launch';
                statusText.style.color = '#4CAF50';
            }, 3000);
        }
    }

    buildCommandArgs() {
        let args = [];

        // Resolution
        if (this.settings.resolution) {
            const [width, height] = this.settings.resolution.split('x');
            args.push(`+set r_customWidth ${width}`);
            args.push(`+set r_customHeight ${height}`);
        }

        // Windowed mode
        if (this.settings.windowed) {
            args.push('+set r_fullscreen 0');
        } else {
            args.push('+set r_fullscreen 1');
        }

        // FPS limit
        if (this.settings.fps > 0) {
            args.push(`+set com_maxfps ${this.settings.fps}`);
        }

        // Developer console
        if (this.settings.console) {
            args.push('+set developer 1');
            args.push('+set con_restricted 0');
        }

        return args.join(' ');
    }

    showPathModal() {
        document.getElementById('pathInput').value = this.gamePath;
        document.getElementById('pathModal').style.display = 'block';
    }

    hidePathModal() {
        document.getElementById('pathModal').style.display = 'none';
    }

    async browsePath() {
        try {
            const selectedPath = await window.electronAPI.selectFolder();
            if (selectedPath) {
                document.getElementById('pathInput').value = selectedPath;
            }
        } catch (error) {
            console.error('Browse path error:', error);
            this.showNotification('Failed to open folder dialog', 'error');
        }
    }

    savePath() {
        const newPath = document.getElementById('pathInput').value.trim();
        if (newPath) {
            this.gamePath = newPath;
            this.updateGamePathDisplay();
            this.checkGameFiles();
            this.saveSettings();
            this.hidePathModal();
            this.showNotification('Game path updated successfully!', 'success');
        }
    }

    updateGamePathDisplay() {
        document.getElementById('gamePath').textContent = this.gamePath;
    }

    async checkGameFiles() {
        const statusIndicator = document.getElementById('status');
        const statusDot = statusIndicator.querySelector('.status-dot');
        const statusText = statusIndicator.querySelector('.status-text');

        try {
            const result = await window.electronAPI.checkFiles(this.gamePath);
            
            if (result.allFilesExist) {
                statusDot.style.background = '#4CAF50';
                statusText.textContent = 'Ready to Launch';
                statusText.style.color = '#4CAF50';
            } else {
                statusDot.style.background = '#ff9800';
                statusText.textContent = 'Game Files Missing';
                statusText.style.color = '#ff9800';
            }
        } catch (error) {
            statusDot.style.background = '#f44336';
            statusText.textContent = 'Path Not Found';
            statusText.style.color = '#f44336';
        }
    }


    async openGameFolder() {
        try {
            await window.electronAPI.openFolder(this.gamePath);
            this.showNotification('Opening game folder...', 'info');
        } catch (error) {
            console.error('Open folder error:', error);
            this.showNotification('Failed to open game folder', 'error');
        }
    }

    showAboutModal() {
        document.getElementById('aboutModal').style.display = 'block';
    }

    hideAboutModal() {
        document.getElementById('aboutModal').style.display = 'none';
    }

    showNotification(message, type = 'info', isUpdate = false) {
        // Create notification element
        const notification = document.createElement('div');
        // The 'notification' class and all modifier classes are now defined in styles.css
        notification.className = `notification ${type}`;
        notification.textContent = message;

        if (isUpdate) {
            const restartButton = document.createElement('button');
            restartButton.textContent = 'Restart';
            restartButton.className = 'notification-button';
            restartButton.onclick = () => {
                window.electronAPI.restartApp();
            };
            notification.appendChild(restartButton);
        }

        document.body.appendChild(notification);

        // Animate in
        setTimeout(() => {
            // Add 'show' class to trigger the transition
            notification.classList.add('show');
        }, 100);

        // Remove after 4 seconds
        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => {
                document.body.removeChild(notification);
            }, 300);
        }, 4000);
    }

    async loadSettings() {
        try {
            const settings = await window.electronAPI.loadSettings();
            this.settings = { ...this.settings, ...settings };
            this.gamePath = settings.gamePath || this.gamePath;

            // Apply settings to UI
            document.getElementById('resolution').value = this.settings.resolution;
            document.getElementById('windowed').value = this.settings.windowed.toString();
            document.getElementById('fps').value = this.settings.fps.toString();
            document.getElementById('console').checked = this.settings.console;
            
            this.updateGamePathDisplay();
        } catch (error) {
            console.error('Load settings error:', error);
        }
    }

    async saveSettings() {
        try {
            const settings = {
                ...this.settings,
                gamePath: this.gamePath
            };
            await window.electronAPI.saveSettings(settings);
        } catch (error) {
            console.error('Save settings error:', error);
        }
    }
}

// Initialize the client when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    // Ensure the DOM is fully loaded before initializing the client
    window.codClient = new CODClient();
});

// Add some visual effects
document.addEventListener('mousemove', (e) => {
    // This check ensures we don't try to access the cursor element before it's ready.
    let cursorElement = document.querySelector('.cursor');
    if (!cursorElement) {
        const newCursor = document.createElement('div');
        newCursor.className = 'cursor';
        document.body.appendChild(newCursor);
        cursorElement = newCursor;
    }

    // This was the likely source of the error. If the querySelector returned null,
    // accessing .style would throw a TypeError.
    if (cursorElement) {
        cursorElement.style.left = e.clientX + 'px';
        cursorElement.style.top = e.clientY + 'px';
    }
});
