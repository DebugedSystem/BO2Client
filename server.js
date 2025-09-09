const express = require('express');
const { spawn, exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const cors = require('cors');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('.'));

// API endpoint to launch the game
app.post('/api/launch', async (req, res) => {
    try {
        const { executable, gamePath, args } = req.body;
        
        console.log(`Launching ${executable} from ${gamePath}`);
        console.log(`Arguments: ${args}`);
        
        // Verify game path exists
        if (!fs.existsSync(gamePath)) {
            return res.status(400).json({ 
                error: 'Game path does not exist',
                path: gamePath 
            });
        }
        
        // Verify executable exists
        const executablePath = path.join(gamePath, executable);
        if (!fs.existsSync(executablePath)) {
            return res.status(400).json({ 
                error: 'Game executable not found',
                executable: executablePath 
            });
        }
        
        // Build command arguments array
        const commandArgs = args ? args.split(' ').filter(arg => arg.trim()) : [];
        
        // Launch the game using spawn for better process management
        const gameProcess = spawn(executablePath, commandArgs, {
            cwd: gamePath,
            detached: true,
            stdio: 'ignore'
        });
        
        // Detach the process so it can run independently
        gameProcess.unref();
        
        console.log(`Game launched with PID: ${gameProcess.pid}`);
        
        res.json({ 
            success: true, 
            message: 'Game launched successfully',
            pid: gameProcess.pid,
            executable: executable
        });
        
    } catch (error) {
        console.error('Launch error:', error);
        res.status(500).json({ 
            error: 'Failed to launch game',
            details: error.message 
        });
    }
});

// API endpoint to execute system commands
app.post('/api/execute', async (req, res) => {
    try {
        const { command } = req.body;
        
        console.log(`Executing command: ${command}`);
        
        exec(command, (error, stdout, stderr) => {
            if (error) {
                console.error('Command error:', error);
                return res.status(500).json({ 
                    error: 'Command execution failed',
                    details: error.message 
                });
            }
            
            res.json({ 
                success: true,
                stdout: stdout,
                stderr: stderr
            });
        });
        
    } catch (error) {
        console.error('Execute error:', error);
        res.status(500).json({ 
            error: 'Failed to execute command',
            details: error.message 
        });
    }
});

// API endpoint to check if files exist
app.post('/api/check-files', async (req, res) => {
    try {
        const { gamePath } = req.body;
        
        const files = {
            't6mp.exe': fs.existsSync(path.join(gamePath, 't6mp.exe')),
            't6zm.exe': fs.existsSync(path.join(gamePath, 't6zm.exe')),
            'binkw32.dll': fs.existsSync(path.join(gamePath, 'binkw32.dll'))
        };
        
        const allFilesExist = Object.values(files).every(exists => exists);
        
        res.json({
            success: true,
            files: files,
            allFilesExist: allFilesExist,
            gamePath: gamePath
        });
        
    } catch (error) {
        console.error('File check error:', error);
        res.status(500).json({ 
            error: 'Failed to check files',
            details: error.message 
        });
    }
});

// API endpoint to get system info
app.get('/api/system-info', (req, res) => {
    const os = require('os');
    
    res.json({
        platform: os.platform(),
        arch: os.arch(),
        release: os.release(),
        totalMemory: os.totalmem(),
        freeMemory: os.freemem(),
        cpus: os.cpus().length
    });
});

// Serve the main page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Error handling middleware
app.use((error, req, res, next) => {
    console.error('Server error:', error);
    res.status(500).json({ 
        error: 'Internal server error',
        details: error.message 
    });
});

// Start the server
app.listen(PORT, () => {
    console.log(`Call of Duty Client Server running on http://localhost:${PORT}`);
    console.log('Ready to launch Black Ops 2!');
    
    // Try to open the browser automatically
    const open = require('open');
    open(`http://localhost:${PORT}`).catch(() => {
        console.log('Could not open browser automatically. Please navigate to http://localhost:3000');
    });
});

// Handle graceful shutdown
process.on('SIGINT', () => {
    console.log('\nShutting down Call of Duty Client Server...');
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\nShutting down Call of Duty Client Server...');
    process.exit(0);
});
