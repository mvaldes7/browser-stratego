# Browser Stratego

A self-contained, browser-playable Stratego match against a local CPU. The CPU has
Easy, Medium, and Hard strategies and runs entirely in the browser—no AI API key
or network service is needed. The opponent's ranks remain hidden until combat.

## Run

Use any static HTTP server from the repository root, for example:

```sh
python -m http.server 8000
```

Then open `http://localhost:8000`. Node.js 18 or newer is only needed for the
development checks:

```sh
npm test
npm run check
npm run build
```

Select one of your pieces, then a highlighted square. During deployment, select
a piece and another square in your four rows to move or swap it. Scouts can move
farther in a straight line, Bombs and the Flag cannot move, and the blue water
shoals block movement.