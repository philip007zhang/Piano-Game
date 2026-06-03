/**
 * Game — orchestrates the Piano, Timer, and AnalysisTracker.
 *
 * Modes
 *   Free Play  : keyboard is always live; no target, no timer.
 *   Training   : a random target key is highlighted; player presses it;
 *                results are collected and shown at the end.
 *
 * Timer modes: count-up (session length) or count-down (timed challenge).
 */
class Game {
    constructor() {
        this.piano    = null;
        this.timer    = null;
        this.analysis = null;

        this._mode         = 'free';      // 'free' | 'training'
        this._isRunning    = false;
        this._currentTarget = null;
        this._round        = 0;
        this._maxRounds    = 20;          // used only in count-up mode

        // Defaults (overridden by UI controls)
        this._notePool     = 'both';      // 'white' | 'black' | 'both'
        this._timerMode    = 'countup';
        this._countdownSec = 60;

        this._init();
    }

    // ── initialisation ────────────────────────────────────────────────────────

    _init() {
        this.piano = new Piano('piano-container', {
            octaves:    2,
            startOctave: 4,
            onKeyPress: (note, freq, inputType) =>
                this._handleKeyPress(note, freq, inputType)
        });

        this.timer = new Timer({
            mode:        this._timerMode,
            initialTime: this._countdownSec,
            onTick:      t => this._onTick(t),
            onComplete:  () => this._onTimerComplete()
        });

        this.analysis = new AnalysisTracker();

        this._bindUI();
        this._refreshStats();
        this._refreshTimer(this.timer.getDisplayTime());
    }

    // ── UI binding ────────────────────────────────────────────────────────────

    _bindUI() {
        document.getElementById('btn-start').addEventListener('click',
            () => this.startTraining());

        document.getElementById('btn-stop').addEventListener('click',
            () => this.stopGame());

        document.getElementById('btn-reset').addEventListener('click',
            () => this.resetGame());

        const timerModeEl = document.getElementById('timer-mode');
        timerModeEl.addEventListener('change', e => {
            this._timerMode = e.target.value;
            document.getElementById('countdown-settings').style.display =
                e.target.value === 'countdown' ? 'flex' : 'none';
        });

        document.getElementById('countdown-time').addEventListener('change', e => {
            this._countdownSec = Math.max(10, parseInt(e.target.value, 10) || 60);
        });

        document.getElementById('note-pool').addEventListener('change', e => {
            this._notePool = e.target.value;
        });

        document.getElementById('max-rounds').addEventListener('change', e => {
            this._maxRounds = Math.max(1, parseInt(e.target.value, 10) || 20);
        });
    }

    // ── game flow ─────────────────────────────────────────────────────────────

    /** Begin a training session. */
    startTraining() {
        if (this._isRunning) return;

        this._mode = 'training';
        this._isRunning = true;
        this._round = 0;

        // Reconfigure and start timer
        this.timer.mode = this._timerMode;
        this.timer.initialTime = this._countdownSec;
        this.timer.reset();
        this.timer.start();

        this._nextTarget();

        document.getElementById('btn-start').disabled = true;
        document.getElementById('btn-stop').disabled  = false;
        this._setFeedback('Game started — press the highlighted key!', 'info');
    }

    /** Stop the current session and display results. */
    stopGame() {
        if (!this._isRunning) return;

        this._isRunning = false;
        this.timer.pause();
        this.piano.clearHighlights();
        this._currentTarget = null;

        document.getElementById('btn-start').disabled = false;
        document.getElementById('btn-stop').disabled  = true;
        document.getElementById('target-note').textContent = '—';
        document.getElementById('round-info').textContent  = '';

        this._showResults();
    }

    /** Reset everything back to the initial state. */
    resetGame() {
        if (this._isRunning) this.stopGame();

        this.timer.reset();
        this.analysis.reset();

        this._mode = 'free';
        this._round = 0;
        this._currentTarget = null;

        document.getElementById('results').style.display = 'none';
        document.getElementById('results').innerHTML     = '';
        this._refreshStats();
        this._refreshTimer(this.timer.getDisplayTime());
        this._setFeedback('Reset — press Start to begin a new session.', 'info');
    }

    // ── key press handler ─────────────────────────────────────────────────────

    _handleKeyPress(note, _freq, inputType) {
        if (this._mode !== 'training' || !this._isRunning) return;

        const result = this.analysis.recordPress(note, inputType);
        this._refreshStats();

        if (result.correct) {
            this.piano.flashCorrect(note);
            const rt = result.responseTime !== null
                ? `${Math.round(result.responseTime)} ms`
                : '';
            this._setFeedback(`✓  Correct!  ${rt}`, 'success');
            this._nextTarget();
        } else {
            this.piano.flashWrong(note);
            this._setFeedback(
                `✗  Wrong — target is ${this._currentTarget}`, 'error');
        }
    }

    // ── target management ─────────────────────────────────────────────────────

    _nextTarget() {
        this._round++;

        // In count-up mode stop after maxRounds correct presses
        if (this._timerMode === 'countup' &&
            this.analysis.correctPresses >= (this._maxRounds || 20)) {
            this.stopGame();
            return;
        }

        const pool = this._getPool();
        let candidate;
        do {
            candidate = pool[Math.floor(Math.random() * pool.length)];
        } while (candidate === this._currentTarget && pool.length > 1);

        this._currentTarget = candidate;
        this.analysis.setTarget(candidate);
        this.piano.highlightKey(candidate);

        document.getElementById('target-note').textContent = candidate;
        document.getElementById('round-info').textContent  =
            `Round ${this._round}`;
    }

    _getPool() {
        if (this._notePool === 'white') return this.piano.getWhiteNotes();
        if (this._notePool === 'black') return this.piano.getBlackNotes();
        return this.piano.getAllNotes();
    }

    // ── timer callbacks ───────────────────────────────────────────────────────

    _onTick(displayTime) {
        this._refreshTimer(displayTime);
    }

    _onTimerComplete() {
        this.stopGame();
    }

    // ── display helpers ───────────────────────────────────────────────────────

    _refreshTimer(seconds) {
        document.getElementById('timer-display').textContent =
            this.timer.formatTime(seconds);
    }

    _refreshStats() {
        const s = this.analysis.getSummary();

        _setText('stat-accuracy',     `${s.accuracy.toFixed(1)}%`);
        _setText('stat-avg-rt',       `${Math.round(s.averageResponseTime)} ms`);
        _setText('stat-best-rt',      `${Math.round(s.bestResponseTime)} ms`);
        _setText('stat-streak',       s.currentStreak);
        _setText('stat-max-streak',   s.maxStreak);
        _setText('stat-total',        s.totalPresses);
        _setText('stat-correct',      s.correctPresses);
        _setText('stat-rhythm',       `${s.rhythmScore} / 100`);
        _setText('stat-touch',        s.touchCount);
        _setText('stat-mouse',        s.mouseCount);
    }

    _setFeedback(msg, type) {
        const el = document.getElementById('feedback');
        el.textContent = msg;
        el.className   = `feedback ${type}`;
    }

    // ── results panel ─────────────────────────────────────────────────────────

    _showResults() {
        const s    = this.analysis.getSummary();
        const dist = s.responseDistribution;
        const maxBucket = Math.max(1, ...Object.values(dist));

        const distHTML = Object.entries(dist).map(([label, count]) => {
            const pct = Math.round((count / maxBucket) * 100);
            return `
            <div class="dist-row">
              <span class="dist-label">${label}</span>
              <div class="dist-bar-wrap">
                <div class="dist-bar-fill" style="width:${pct}%"></div>
              </div>
              <span class="dist-count">${count}</span>
            </div>`;
        }).join('');

        const inputHTML = s.touchCount + s.mouseCount > 0 ? `
          <div class="result-card">
            <div class="rc-label">Touch presses</div>
            <div class="rc-value">${s.touchCount}</div>
          </div>
          <div class="result-card">
            <div class="rc-label">Mouse presses</div>
            <div class="rc-value">${s.mouseCount}</div>
          </div>` : '';

        const elapsed = this.timer.getElapsed();

        document.getElementById('results').innerHTML = `
          <h3>📊 Session Results</h3>
          <div class="results-grid">
            <div class="result-card">
              <div class="rc-label">Session Time</div>
              <div class="rc-value">${this.timer.formatTime(elapsed)}</div>
            </div>
            <div class="result-card">
              <div class="rc-label">Total Presses</div>
              <div class="rc-value">${s.totalPresses}</div>
            </div>
            <div class="result-card">
              <div class="rc-label">Correct</div>
              <div class="rc-value">${s.correctPresses}</div>
            </div>
            <div class="result-card">
              <div class="rc-label">Accuracy</div>
              <div class="rc-value">${s.accuracy.toFixed(1)}%</div>
            </div>
            <div class="result-card">
              <div class="rc-label">Avg Response</div>
              <div class="rc-value">${Math.round(s.averageResponseTime)} ms</div>
            </div>
            <div class="result-card">
              <div class="rc-label">Best Response</div>
              <div class="rc-value">${Math.round(s.bestResponseTime)} ms</div>
            </div>
            <div class="result-card">
              <div class="rc-label">Worst Response</div>
              <div class="rc-value">${Math.round(s.worstResponseTime)} ms</div>
            </div>
            <div class="result-card">
              <div class="rc-label">Max Streak</div>
              <div class="rc-value">${s.maxStreak}</div>
            </div>
            <div class="result-card">
              <div class="rc-label">Rhythm Score</div>
              <div class="rc-value">${s.rhythmScore} / 100</div>
            </div>
            <div class="result-card">
              <div class="rc-label">Avg Interval</div>
              <div class="rc-value">${Math.round(s.averageInterPressInterval)} ms</div>
            </div>
            ${inputHTML}
          </div>

          <div class="dist-section">
            <h4>Response-time distribution</h4>
            ${distHTML}
          </div>
        `;

        document.getElementById('results').style.display = 'block';
    }
}

// ── helpers ───────────────────────────────────────────────────────────────────

function _setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
}

// ── bootstrap ─────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
    window.game = new Game();
});
