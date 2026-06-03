# Piano Game

A browser-based piano-tile timing game for touch screens and keyboards. Black tiles fall through a four-lane grid; the player clears each tile by tapping the matching lane or pressing the matching keyboard key.

## Features

- Four-lane piano-tile game board styled after classic black-and-white tile games.
- Touch input across the full game board.
- Keyboard input with either left-hand or right-hand controls.
- Spacebar start/restart support.
- Black tiles can be hit as soon as they appear on screen.
- Wrong lane taps and missed black tiles stop the game with a red warning.
- Hit sounds and failure sound generated with the Web Audio API.
- Game length presets for 25 and 50 tiles, plus a custom length from 30 to 200.
- Timer displayed to hundredths of a second.
- Static HTML/CSS/JavaScript implementation with no build step.

## Controls

| Action | Control |
| --- | --- |
| Start or restart | `Space` or `Start` |
| Lane 1 | `A` or `J` |
| Lane 2 | `S` or `K` |
| Lane 3 | `D` or `L` |
| Lane 4 | `F` or `;` |
| Touch play | Tap the matching black tile lane |

## Game Rules

1. Select a target length: 25, 50, or a custom value between 30 and 200.
2. Start the game with the Start button or the spacebar.
3. Tap or press the matching lane when a black tile appears.
4. A correct hit turns the tile white, plays a note, and removes it.
5. Tapping a white lane or missing a black tile stops the game.
6. Clearing all tiles records the final time to hundredths of a second.

## Run Locally

Open `index.html` directly in a browser, or run a small local web server:

```powershell
python -m http.server 5179 --bind 127.0.0.1
```

Then open:

```text
http://127.0.0.1:5179/
```

## Repository Structure

```text
.
|-- index.html   # Game markup and controls
|-- styles.css   # Piano-tile layout and responsive styling
|-- script.js    # Game loop, tile timing, input, scoring, and audio
|-- LICENSE      # MIT license
`-- README.md    # Project documentation
```

## License

This project is released under the MIT License.
