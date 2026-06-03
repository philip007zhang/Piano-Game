# Piano Game — Finger Training with Timer & Touch Analysis

A browser-based virtual piano designed to sharpen finger speed and accuracy through timed drills and real-time touch/click behaviour analysis.

## Features

| Category | Details |
|---|---|
| **Piano keyboard** | 2 octaves (C4 – B5), Web Audio API synthesis, realistic ADSR envelope |
| **Training mode** | Random target key highlighted; player must press it; correct / wrong feedback with response-time display |
| **Timer** | Count-up (session length) or count-down (timed challenge) |
| **Touch behaviour analysis** | Response time (avg / best / worst), accuracy %, streak tracking, touch vs mouse breakdown, inter-press rhythm score, response-time histogram |
| **Live statistics** | Stats update after every key press |
| **Session results** | Full summary panel shown when the game ends |
| **Mobile-friendly** | Touch events supported; piano section is horizontally scrollable on small screens |

## Usage

1. Open `index.html` in any modern browser (Chrome, Firefox, Edge, Safari).
2. Choose your options:
   - **Keys** — All keys, White keys only, or Black keys only.
   - **Timer mode** — Count up (stops after the configured number of rounds) or Count down (stops after the configured number of seconds).
   - **Duration / Rounds** — Adjust to taste.
3. Click **▶ Start**.
4. Press the highlighted (golden) key as quickly and accurately as possible.
5. Click **■ Stop** at any time to end the session and see the full results panel.
6. Click **↺ Reset** to start fresh.

## Project structure

```
Piano-Game/
├── index.html          Main page
├── css/
│   └── style.css       Dark-themed UI styles
└── js/
    ├── timer.js        Timer class (count-up / count-down)
    ├── analysis.js     AnalysisTracker — all touch-behaviour metrics
    ├── piano.js        Piano keyboard rendering + Web Audio synthesis
    └── game.js         Game orchestration logic
```

## Analysis metrics explained

| Metric | Description |
|---|---|
| **Accuracy** | Correct presses ÷ total presses × 100 |
| **Avg / Best / Worst response** | Milliseconds from target display to a *correct* press |
| **Streak / Best streak** | Consecutive correct presses |
| **Rhythm score** | 100 = perfectly even inter-press intervals; 0 = chaotic |
| **Response-time distribution** | Histogram across four speed buckets (<200 ms, 200–500 ms, 500 ms–1 s, >1 s) |
| **Touch vs mouse** | Separate counters for touchscreen and mouse/trackpad inputs |
