/**
 * Timer — supports count-up and count-down modes.
 *
 * Options:
 *   mode          {string}   'countup' | 'countdown'  (default: 'countup')
 *   initialTime   {number}   seconds; used as start value for countdown (default: 60)
 *   onTick        {function} called every ~100 ms with the current display time (seconds)
 *   onComplete    {function} called when a countdown reaches zero
 */
class Timer {
    constructor(options = {}) {
        this.mode = options.mode || 'countup';
        this.initialTime = options.initialTime || 60;
        this.onTick = options.onTick || null;
        this.onComplete = options.onComplete || null;

        this._elapsed = 0;       // total seconds elapsed since start
        this._intervalId = null;
        this._lastTick = null;
        this.isRunning = false;
    }

    /** Start (or resume) the timer. */
    start() {
        if (this.isRunning) return;
        this.isRunning = true;
        this._lastTick = Date.now();
        this._intervalId = setInterval(() => this._tick(), 100);
    }

    /** Pause the timer without resetting accumulated time. */
    pause() {
        if (!this.isRunning) return;
        clearInterval(this._intervalId);
        this._intervalId = null;
        this.isRunning = false;
    }

    /** Stop and reset the timer to its initial state. */
    reset() {
        this.pause();
        this._elapsed = 0;
        if (this.onTick) this.onTick(this._displayTime());
    }

    /** Seconds elapsed regardless of mode. */
    getElapsed() {
        return this._elapsed;
    }

    /** The value shown on the display (counts up or down). */
    getDisplayTime() {
        return this._displayTime();
    }

    /** Format seconds as MM:SS.d */
    formatTime(seconds) {
        // Use integer arithmetic on tenths to avoid floating-point drift.
        const totalTenths = Math.round(Math.max(0, seconds) * 10);
        const tenths = totalTenths % 10;
        const totalSecs = Math.floor(totalTenths / 10);
        const mins = Math.floor(totalSecs / 60);
        const secs = totalSecs % 60;
        return (
            String(mins).padStart(2, '0') +
            ':' +
            String(secs).padStart(2, '0') +
            '.' +
            tenths
        );
    }

    // ── private ──────────────────────────────────────────────────────────────

    _tick() {
        const now = Date.now();
        const delta = (now - this._lastTick) / 1000;
        this._lastTick = now;
        this._elapsed += delta;

        if (this.onTick) this.onTick(this._displayTime());

        if (this.mode === 'countdown' && this._elapsed >= this.initialTime) {
            this._elapsed = this.initialTime;
            this.pause();
            if (this.onComplete) this.onComplete();
        }
    }

    _displayTime() {
        if (this.mode === 'countdown') {
            return Math.max(0, this.initialTime - this._elapsed);
        }
        return this._elapsed;
    }
}
