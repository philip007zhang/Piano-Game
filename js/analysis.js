/**
 * AnalysisTracker — records every key press and derives touch-behaviour
 * metrics useful for finger-training feedback.
 *
 * Tracked metrics
 *   • accuracy            – correct / total presses (%)
 *   • response time       – ms from target display to correct press
 *   • streaks             – consecutive correct presses
 *   • touch vs mouse      – event-type breakdown
 *   • rhythm              – inter-press interval statistics
 *   • response histogram  – distribution across four speed buckets
 */
class AnalysisTracker {
    constructor() {
        this.reset();
    }

    reset() {
        /** Raw event log (all presses). */
        this.events = [];

        /** Summary counters. */
        this.totalPresses = 0;
        this.correctPresses = 0;
        this.currentStreak = 0;
        this.maxStreak = 0;

        /** Response-time accumulator (correct presses only). */
        this._totalResponseTime = 0;
        this._responseTimes = [];   // ms for each correct press

        /** Current target state. */
        this._currentTarget = null;
        this._targetSetAt = null;

        /** Press timestamps (all presses) for rhythm analysis. */
        this._pressTimestamps = [];

        /** Input-device counters. */
        this.touchCount = 0;
        this.mouseCount = 0;
    }

    /**
     * Call when a new target note is shown to the user.
     * @param {string} note  e.g. 'C4', 'F#5'
     */
    setTarget(note) {
        this._currentTarget = note;
        this._targetSetAt = performance.now();
    }

    /**
     * Record a key press and return an analysis result object.
     *
     * @param {string} note        The note that was pressed.
     * @param {string} [inputType] 'touch' | 'mouse' (default: 'mouse')
     * @returns {{ correct: boolean, responseTime: number|null, currentStreak: number }}
     */
    recordPress(note, inputType = 'mouse') {
        const now = performance.now();
        const correct = note === this._currentTarget;
        const responseTime =
            correct && this._targetSetAt !== null
                ? now - this._targetSetAt
                : null;

        // Input-type counters
        if (inputType === 'touch') {
            this.touchCount++;
        } else {
            this.mouseCount++;
        }

        // Totals
        this.totalPresses++;
        this._pressTimestamps.push(now);

        if (correct) {
            this.correctPresses++;
            this.currentStreak++;
            this.maxStreak = Math.max(this.maxStreak, this.currentStreak);
            if (responseTime !== null) {
                this._totalResponseTime += responseTime;
                this._responseTimes.push(responseTime);
            }
        } else {
            this.currentStreak = 0;
        }

        // Append full event record
        this.events.push({
            timestamp: now,
            pressedNote: note,
            targetNote: this._currentTarget,
            correct,
            responseTime,
            inputType
        });

        return { correct, responseTime, currentStreak: this.currentStreak };
    }

    // ── derived metrics ───────────────────────────────────────────────────────

    /** Accuracy as a percentage (0–100). */
    getAccuracy() {
        return this.totalPresses === 0
            ? 0
            : (this.correctPresses / this.totalPresses) * 100;
    }

    /** Average response time for correct presses (ms). */
    getAverageResponseTime() {
        return this._responseTimes.length === 0
            ? 0
            : this._totalResponseTime / this._responseTimes.length;
    }

    /** Best (lowest) response time (ms). */
    getBestResponseTime() {
        return this._responseTimes.length === 0
            ? 0
            : Math.min(...this._responseTimes);
    }

    /** Worst (highest) response time (ms). */
    getWorstResponseTime() {
        return this._responseTimes.length === 0
            ? 0
            : Math.max(...this._responseTimes);
    }

    /**
     * Average interval between consecutive presses (ms).
     * Returns 0 when fewer than 2 presses have been recorded.
     */
    getAverageInterPressInterval() {
        const ts = this._pressTimestamps;
        if (ts.length < 2) return 0;
        let total = 0;
        for (let i = 1; i < ts.length; i++) total += ts[i] - ts[i - 1];
        return total / (ts.length - 1);
    }

    /**
     * Rhythm regularity (0 = chaotic, 100 = perfectly regular).
     * Based on coefficient of variation of inter-press intervals.
     */
    getRhythmScore() {
        const ts = this._pressTimestamps;
        if (ts.length < 3) return 0;
        const intervals = [];
        for (let i = 1; i < ts.length; i++) intervals.push(ts[i] - ts[i - 1]);
        const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length;
        if (mean === 0) return 0;  // simultaneous presses → chaotic, not regular
        const variance =
            intervals.reduce((sum, x) => sum + (x - mean) ** 2, 0) / intervals.length;
        const cv = Math.sqrt(variance) / mean;
        return Math.max(0, Math.round(100 * (1 - Math.min(cv, 1))));
    }

    /**
     * Distribution of correct response times across four buckets.
     * @returns {{ '<200ms': number, '200-500ms': number, '500ms-1s': number, '>1s': number }}
     */
    getResponseDistribution() {
        const buckets = { '<200ms': 0, '200-500ms': 0, '500ms-1s': 0, '>1s': 0 };
        this._responseTimes.forEach(rt => {
            if (rt < 200) buckets['<200ms']++;
            else if (rt < 500) buckets['200-500ms']++;
            else if (rt < 1000) buckets['500ms-1s']++;
            else buckets['>1s']++;
        });
        return buckets;
    }

    /**
     * Snapshot of all metrics.
     * @returns {object}
     */
    getSummary() {
        return {
            totalPresses: this.totalPresses,
            correctPresses: this.correctPresses,
            accuracy: this.getAccuracy(),
            averageResponseTime: this.getAverageResponseTime(),
            bestResponseTime: this.getBestResponseTime(),
            worstResponseTime: this.getWorstResponseTime(),
            currentStreak: this.currentStreak,
            maxStreak: this.maxStreak,
            touchCount: this.touchCount,
            mouseCount: this.mouseCount,
            averageInterPressInterval: this.getAverageInterPressInterval(),
            rhythmScore: this.getRhythmScore(),
            responseDistribution: this.getResponseDistribution()
        };
    }
}
