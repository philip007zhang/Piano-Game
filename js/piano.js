/**
 * Piano — renders a multi-octave keyboard and handles mouse / touch input.
 *
 * Layout (per octave):
 *   White keys: C D E F G A B
 *   Black keys: C# D# · F# G# A#
 *
 * Audio: Web Audio API with a triangle + sine oscillator pair that
 *        approximates a piano-like timbre and ADSR envelope.
 *
 * Options:
 *   containerId   {string}   id of the host element
 *   octaves       {number}   number of octaves to render (default: 2)
 *   startOctave   {number}   lowest octave (default: 4)
 *   onKeyPress    {function} (noteName, frequency, inputType) callback
 *   onKeyRelease  {function} (noteName) callback
 */
class Piano {
    constructor(containerId, options = {}) {
        this._container = document.getElementById(containerId);
        this._octaves = options.octaves || 2;
        this._startOctave = options.startOctave || 4;
        this.onKeyPress = options.onKeyPress || null;
        this.onKeyRelease = options.onKeyRelease || null;

        // Key dimensions (px)
        this._ww = 48;   // white key width
        this._wh = 160;  // white key height
        this._bw = 30;   // black key width
        this._bh = 100;  // black key height

        this._audioCtx = null;
        this._keys = {};  // noteName → DOM element

        this._build();
        this._bindEvents();
    }

    // ── public API ────────────────────────────────────────────────────────────

    /** Highlight a key as the current training target (golden glow). */
    highlightKey(noteName) {
        Object.values(this._keys).forEach(k => k.classList.remove('target'));
        if (noteName && this._keys[noteName]) {
            this._keys[noteName].classList.add('target');
        }
    }

    /** Remove all state-class decorations. */
    clearHighlights() {
        Object.values(this._keys).forEach(k =>
            k.classList.remove('target', 'correct', 'wrong')
        );
    }

    /** Briefly flash a key green (correct press). */
    flashCorrect(noteName) {
        this._flash(noteName, 'correct', 350);
    }

    /** Briefly flash a key red (wrong press). */
    flashWrong(noteName) {
        this._flash(noteName, 'wrong', 350);
    }

    /** All note names rendered. */
    getAllNotes() { return Object.keys(this._keys); }

    /** White-key note names (no sharps). */
    getWhiteNotes() {
        return Object.keys(this._keys).filter(n => !n.includes('#'));
    }

    /** Black-key note names (sharps). */
    getBlackNotes() {
        return Object.keys(this._keys).filter(n => n.includes('#'));
    }

    // ── keyboard building ─────────────────────────────────────────────────────

    _build() {
        this._container.innerHTML = '';

        const wrapper = document.createElement('div');
        wrapper.className = 'keyboard-wrapper';
        wrapper.style.position = 'relative';
        wrapper.style.width = (this._octaves * 7 * this._ww) + 'px';
        wrapper.style.height = this._wh + 'px';

        const WHITE_NOTES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

        // Black-key offset within octave: how many white keys to the left of the
        // black key's left edge.  e.g. C# sits just right of C (index 0).
        const BLACK_OFFSETS = { 'C#': 0.65, 'D#': 1.65, 'F#': 3.65, 'G#': 4.65, 'A#': 5.65 };

        for (let o = 0; o < this._octaves; o++) {
            const octave = this._startOctave + o;
            const octaveLeft = o * 7 * this._ww;

            // White keys first (lower z-index)
            WHITE_NOTES.forEach((note, i) => {
                const name = `${note}${octave}`;
                const el = document.createElement('div');
                el.className = 'key white-key';
                el.dataset.note = name;
                el.style.left = (octaveLeft + i * this._ww) + 'px';
                el.style.width = this._ww + 'px';
                el.style.height = this._wh + 'px';

                const label = document.createElement('span');
                label.className = 'key-label';
                label.textContent = name;
                el.appendChild(label);

                wrapper.appendChild(el);
                this._keys[name] = el;
            });

            // Black keys on top
            Object.entries(BLACK_OFFSETS).forEach(([note, offset]) => {
                const name = `${note}${octave}`;
                const el = document.createElement('div');
                el.className = 'key black-key';
                el.dataset.note = name;
                el.style.left = (octaveLeft + offset * this._ww) + 'px';
                el.style.width = this._bw + 'px';
                el.style.height = this._bh + 'px';

                const label = document.createElement('span');
                label.className = 'key-label';
                label.textContent = name;
                el.appendChild(label);

                wrapper.appendChild(el);
                this._keys[name] = el;
            });
        }

        this._container.appendChild(wrapper);
    }

    // ── event handling ────────────────────────────────────────────────────────

    _bindEvents() {
        Object.values(this._keys).forEach(el => {
            el.addEventListener('mousedown', e => {
                e.preventDefault();
                this._press(el.dataset.note, 'mouse');
            });
            el.addEventListener('touchstart', e => {
                e.preventDefault();
                this._press(el.dataset.note, 'touch');
            }, { passive: false });

            el.addEventListener('mouseup',    () => this._release(el.dataset.note));
            el.addEventListener('mouseleave', () => this._release(el.dataset.note));
            el.addEventListener('touchend',   () => this._release(el.dataset.note));
            el.addEventListener('touchcancel',() => this._release(el.dataset.note));
        });
    }

    _press(noteName, inputType) {
        const el = this._keys[noteName];
        if (!el) return;
        el.classList.add('pressed');
        const freq = this._midiFreq(noteName);
        this._playNote(freq);
        if (this.onKeyPress) this.onKeyPress(noteName, freq, inputType);
    }

    _release(noteName) {
        const el = this._keys[noteName];
        if (!el) return;
        el.classList.remove('pressed');
        if (this.onKeyRelease) this.onKeyRelease(noteName);
    }

    _flash(noteName, cssClass, durationMs) {
        const el = this._keys[noteName];
        if (!el) return;
        el.classList.add(cssClass);
        setTimeout(() => el.classList.remove(cssClass), durationMs);
    }

    // ── audio synthesis ───────────────────────────────────────────────────────

    /**
     * Compute frequency (Hz) for a note name like 'C4', 'F#5'.
     * Uses A4 = 440 Hz reference and MIDI formula.
     */
    _midiFreq(noteName) {
        const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
        const match = noteName.match(/^([A-G]#?)(\d+)$/);
        if (!match) return 440;
        const noteIndex = NOTES.indexOf(match[1]);
        const octave = parseInt(match[2], 10);
        const midi = (octave + 1) * 12 + noteIndex;
        return 440 * Math.pow(2, (midi - 69) / 12);
    }

    _playNote(frequency, duration = 1.5) {
        if (!this._audioCtx) {
            this._audioCtx =
                new (window.AudioContext || window.webkitAudioContext)();
        }
        const ctx = this._audioCtx;
        const now = ctx.currentTime;

        // Two oscillators for richer timbre
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();

        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(frequency, now);

        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(frequency * 2, now);  // 2nd harmonic

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);

        // ADSR envelope
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.45, now + 0.008);   // attack
        gain.gain.exponentialRampToValueAtTime(0.28, now + 0.12); // decay → sustain
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration); // release

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + duration);
        osc2.stop(now + duration);
    }
}
