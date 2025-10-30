// Cube Timer - csTimer inspired
(() => {
    /* ============ BUILD UI ============ */
    const body = document.body;
    
    // Top bar
    const topBar = document.createElement('div');
    topBar.className = 'top-bar';
    topBar.innerHTML = `
        <div class="top-bar-left">
            <button id="sidebar-toggle" class="icon-btn" aria-label="Menu">☰</button>
            <div class="logo">Cube Timer</div>
        </div>
        <div class="top-bar-right">
            <div id="clock" class="clock"></div>
            <button id="theme-toggle" class="icon-btn" aria-label="Toggle theme">🌓</button>
        </div>
    `;
    body.appendChild(topBar);
    
    // Main content
    const main = document.createElement('div');
    main.className = 'main';
    main.innerHTML = `
        <div id="timer" class="timer">0.00</div>
        <div id="scramble" class="scramble">Press and hold SPACE to start</div>
    `;
    body.appendChild(main);
    
    // Sidebar
    const sidebar = document.createElement('aside');
    sidebar.className = 'sidebar';
    sidebar.innerHTML = `
        <div class="sidebar-header">
            <h2>Settings</h2>
            <button id="sidebar-close" class="icon-btn" aria-label="Close">✕</button>
        </div>
        
        <div class="section">
            <h3>Timer Settings</h3>
            <div class="setting-row">
                <label for="inspection-input">Inspection (s)</label>
                <input type="number" id="inspection-input" min="0" max="30" value="15" />
            </div>
        </div>
        
        <div class="section">
            <h3>Statistics</h3>
            <div class="stats">
                <div class="stat">
                    <div class="stat-value" id="best">--.--</div>
                    <div class="stat-label">Best</div>
                </div>
                <div class="stat">
                    <div class="stat-value" id="ao5">--.--</div>
                    <div class="stat-label">AO5</div>
                </div>
                <div class="stat">
                    <div class="stat-value" id="ao12">--.--</div>
                    <div class="stat-label">AO12</div>
                </div>
            </div>
            <div class="stats" style="margin-top: 0.5rem;">
                <div class="stat">
                    <div class="stat-value" id="ao50">--.--</div>
                    <div class="stat-label">AO50</div>
                </div>
                <div class="stat">
                    <div class="stat-value" id="ao100">--.--</div>
                    <div class="stat-label">AO100</div>
                </div>
                <div class="stat">
                    <div class="stat-value" id="mean">--.--</div>
                    <div class="stat-label">Mean</div>
                </div>
            </div>
        </div>
        
        <div class="section">
            <h3>Times</h3>
            <div id="times-list" class="times-list"></div>
        </div>
    `;
    body.appendChild(sidebar);
    
    // Overlay
    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    body.appendChild(overlay);
    
    /* ============ STATE ============ */
    let times = JSON.parse(localStorage.getItem('cubeTimerTimes') || '[]');
    let mode = 'idle'; // idle | ready | inspection | running
    let inspectionDuration = parseInt(localStorage.getItem('inspection') || '15', 10);
    let startTime = 0;
    let intervalId = null;
    let holdTimeout = null;
    let isHoldingSpace = false;
    let holdStartTime = 0;
    const HOLD_DURATION = 1250; // milliseconds to hold space before ready (2 seconds)
    
    /* ============ DOM ELEMENTS ============ */
    const timerEl = document.getElementById('timer');
    const scrambleEl = document.getElementById('scramble');
    const clockEl = document.getElementById('clock');
    const sidebarToggleBtn = document.getElementById('sidebar-toggle');
    const sidebarCloseBtn = document.getElementById('sidebar-close');
    const themeToggleBtn = document.getElementById('theme-toggle');
    const inspectionInput = document.getElementById('inspection-input');
    const timesListEl = document.getElementById('times-list');
    
    const bestEl = document.getElementById('best');
    const ao5El = document.getElementById('ao5');
    const ao12El = document.getElementById('ao12');
    const ao50El = document.getElementById('ao50');
    const ao100El = document.getElementById('ao100');
    const meanEl = document.getElementById('mean');
    
    /* ============ INITIALIZE ============ */
    inspectionInput.value = inspectionDuration;
    
    // Theme
    const savedTheme = localStorage.getItem('theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (savedTheme) {
        document.documentElement.setAttribute('data-theme', savedTheme);
    } else if (prefersDark) {
        document.documentElement.setAttribute('data-theme', 'dark');
    }
    
    updateClock();
    setInterval(updateClock, 1000);
    generateScramble();
    updateStats();
    renderTimesList();
    
    /* ============ EVENT LISTENERS ============ */
    
    // Spacebar controls
    document.addEventListener('keydown', (e) => {
        if (e.code !== 'Space') return;
        e.preventDefault();
        
        if (mode === 'running') {
            stopTimer();
            return;
        }
        
        if (mode === 'inspection') {
            startTimer();
            return;
        }
        
        if (mode === 'idle' && !isHoldingSpace) {
            isHoldingSpace = true;
            holdStartTime = Date.now();
            timerEl.textContent = 'Hold...';
            timerEl.classList.remove('stopped');
            
            // Check hold duration continuously
            const checkHold = () => {
                if (!isHoldingSpace) return;
                
                const elapsed = Date.now() - holdStartTime;
                if (elapsed >= HOLD_DURATION) {
                    mode = 'ready';
                    timerEl.classList.add('ready');
                    timerEl.textContent = 'Ready!';
                } else {
                    requestAnimationFrame(checkHold);
                }
            };
            requestAnimationFrame(checkHold);
        }
    });
    
    document.addEventListener('keyup', (e) => {
        if (e.code !== 'Space') return;
        e.preventDefault();
        
        const holdDuration = Date.now() - holdStartTime;
        
        if (mode === 'ready' && isHoldingSpace && holdDuration >= HOLD_DURATION) {
            isHoldingSpace = false;
            timerEl.classList.remove('ready');
            
            if (inspectionDuration > 0) {
                startInspection();
            } else {
                startTimer();
            }
        } else if (isHoldingSpace) {
            // Released too early, reset
            isHoldingSpace = false;
            mode = 'idle';
            timerEl.classList.remove('ready');
            timerEl.textContent = '0.00';
        }
    });
    
    // Sidebar
    sidebarToggleBtn.addEventListener('click', () => {
        sidebar.classList.add('open');
        overlay.classList.add('show');
    });
    
    sidebarCloseBtn.addEventListener('click', closeSidebar);
    overlay.addEventListener('click', closeSidebar);
    
    function closeSidebar() {
        sidebar.classList.remove('open');
        overlay.classList.remove('show');
    }
    
    // Theme toggle
    themeToggleBtn.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme');
        const next = current === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        localStorage.setItem('theme', next);
    });
    
    // Inspection input
    inspectionInput.addEventListener('change', () => {
        const val = parseInt(inspectionInput.value, 10);
        inspectionDuration = isNaN(val) ? 0 : Math.max(0, Math.min(30, val));
        inspectionInput.value = inspectionDuration;
        localStorage.setItem('inspection', inspectionDuration);
    });
    
    /* ============ TIMER FUNCTIONS ============ */
    
    function startInspection() {
        mode = 'inspection';
        timerEl.classList.remove('ready', 'stopped');
        timerEl.classList.add('inspection');
        
        let remaining = inspectionDuration;
        timerEl.textContent = remaining.toString();
        
        const inspectionStart = Date.now();
        intervalId = setInterval(() => {
            const elapsed = (Date.now() - inspectionStart) / 1000;
            remaining = inspectionDuration - elapsed;
            
            if (remaining <= 0) {
                startTimer();
            } else {
                timerEl.textContent = Math.ceil(remaining).toString();
            }
        }, 100);
    }
    
    function startTimer() {
        clearInterval(intervalId);
        mode = 'running';
        startTime = Date.now();
        timerEl.classList.remove('ready', 'inspection', 'stopped');
        timerEl.classList.add('running');
        
        intervalId = setInterval(() => {
            const elapsed = (Date.now() - startTime) / 1000;
            timerEl.textContent = formatTime(elapsed);
        }, 10);
    }
    
    function stopTimer() {
        clearInterval(intervalId);
        mode = 'idle';
        
        const elapsed = (Date.now() - startTime) / 1000;
        timerEl.classList.remove('running', 'inspection');
        timerEl.classList.add('stopped');
        timerEl.textContent = formatTime(elapsed);
        
        // Save time
        const newTime = {
            time: elapsed,
            date: new Date().toISOString(),
            scramble: scrambleEl.textContent
        };
        
        times.unshift(newTime);
        if (times.length > 1000) times = times.slice(0, 1000);
        localStorage.setItem('cubeTimerTimes', JSON.stringify(times));
        
        updateStats();
        renderTimesList();
        generateScramble();
    }
    
    function deleteTime(index) {
        times.splice(index, 1);
        localStorage.setItem('cubeTimerTimes', JSON.stringify(times));
        updateStats();
        renderTimesList();
    }
    
    /* ============ HELPER FUNCTIONS ============ */
    
    function formatTime(seconds) {
        if (seconds < 60) {
            return seconds.toFixed(2);
        }
        const mins = Math.floor(seconds / 60);
        const secs = (seconds % 60).toFixed(2);
        return `${mins}:${secs.padStart(5, '0')}`;
    }
    
    function updateClock() {
        const now = new Date();
        const options = { 
            month: 'short', 
            day: 'numeric', 
            hour: 'numeric', 
            minute: '2-digit',
            hour12: true 
        };
        clockEl.textContent = now.toLocaleString('en-US', options);
    }
    
    function generateScramble() {
        const moves = ['R', "R'", 'R2', 'L', "L'", 'L2', 'U', "U'", 'U2', 'D', "D'", 'D2', 'F', "F'", 'F2', 'B', "B'", 'B2'];
        const scramble = [];
        let lastFace = '';
        
        for (let i = 0; i < 20; i++) {
            let move;
            do {
                move = moves[Math.floor(Math.random() * moves.length)];
            } while (move[0] === lastFace);
            
            scramble.push(move);
            lastFace = move[0];
        }
        
        scrambleEl.textContent = scramble.join(' ');
    }
    
    function calculateAverage(arr, removeExtremes = true) {
        if (arr.length === 0) return null;
        
        const sorted = [...arr].sort((a, b) => a - b);
        
        if (removeExtremes && arr.length >= 5) {
            sorted.shift(); // Remove best
            sorted.pop();   // Remove worst
        }
        
        const sum = sorted.reduce((acc, val) => acc + val, 0);
        return sum / sorted.length;
    }
    
    function updateStats() {
        if (times.length === 0) {
            bestEl.textContent = '--.--';
            ao5El.textContent = '--.--';
            ao12El.textContent = '--.--';
            ao50El.textContent = '--.--';
            ao100El.textContent = '--.--';
            meanEl.textContent = '--.--';
            return;
        }
        
        const timeValues = times.map(t => t.time);
        
        // Best
        const best = Math.min(...timeValues);
        bestEl.textContent = formatTime(best);
        
        // AO5
        if (times.length >= 5) {
            const ao5 = calculateAverage(timeValues.slice(0, 5), true);
            ao5El.textContent = formatTime(ao5);
        } else {
            ao5El.textContent = '--.--';
        }
        
        // AO12
        if (times.length >= 12) {
            const ao12 = calculateAverage(timeValues.slice(0, 12), true);
            ao12El.textContent = formatTime(ao12);
        } else {
            ao12El.textContent = '--.--';
        }
        
        // AO50
        if (times.length >= 50) {
            const ao50 = calculateAverage(timeValues.slice(0, 50), true);
            ao50El.textContent = formatTime(ao50);
        } else {
            ao50El.textContent = '--.--';
        }
        
        // AO100
        if (times.length >= 100) {
            const ao100 = calculateAverage(timeValues.slice(0, 100), true);
            ao100El.textContent = formatTime(ao100);
        } else {
            ao100El.textContent = '--.--';
        }
        
        // Mean
        const mean = calculateAverage(timeValues, false);
        meanEl.textContent = formatTime(mean);
    }
    
    function renderTimesList() {
        timesListEl.innerHTML = '';
        
        if (times.length === 0) {
            timesListEl.innerHTML = '<div style="opacity: 0.5; text-align: center; padding: 1rem;">No times yet</div>';
            return;
        }
        
        // Sort times by best to worst
        const sortedTimes = times.map((time, originalIndex) => ({ ...time, originalIndex }))
            .sort((a, b) => a.time - b.time);
        
        const bestTime = sortedTimes[0].time;
        
        sortedTimes.forEach((time, rank) => {
            const entry = document.createElement('div');
            entry.className = 'time-entry';
            if (rank === 0) {
                entry.classList.add('best');
            }
            
            const number = document.createElement('span');
            number.className = 'time-entry-number';
            number.textContent = `#${rank + 1}`;
            
            const value = document.createElement('span');
            value.className = 'time-entry-value';
            value.textContent = formatTime(time.time);
            
            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'time-entry-delete';
            deleteBtn.textContent = '×';
            deleteBtn.onclick = (e) => {
                e.stopPropagation();
                deleteTime(time.originalIndex);
            };
            
            entry.appendChild(number);
            entry.appendChild(value);
            entry.appendChild(deleteBtn);
            
            timesListEl.appendChild(entry);
        });
    }
})();
