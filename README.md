# devgulshan.com

One idea, five ways to look at it.

    npm install
    npm run dev      # work on it
    npm run build    # makes dist/, upload its contents to public_html

Plain JavaScript, Vite and three.js. All the words are in `index.html`, except the names on the stack and the map.

| File | What it does |
| --- | --- |
| `src/main.js` | scrolling between the five stops, "Play it for me", all input |
| `src/world.js`, `src/room.js` | the table and what stands on it |
| `src/light.js` | the three lamps and their shadows |
| `src/line.js`, `src/strip.js` | handwriting, and lines that stand up as paper |
| `src/player.js`, `src/groove.js` | the record: motor, needle, and pictures cut into the groove |
| `src/films.js` | the full stack: five printed sheets and their coloured light |
| `src/map.js` | the metro map: stations, lines and routes, one layout wide and one tall |
| `src/logos.json` | logos, collected by `scripts/logos.mjs` |
| `src/notes.js` | the plain facts page |
| `src/sound.js` | the sound, off until asked for |

Change a project: edit its `<article>` in `index.html` and its picture in `public/work/` (1600 x 1000).
Add a station: put it in `NAMES` and in `WIDE.at` and `TALL.at` in `src/map.js`, on a line.
