# devgulshan.com

[![The first screen: the name Gulshan Lulla in ivory 3D letters in front of a rising sun](public/share.jpg)](https://devgulshan.com)

My portfolio, live at [devgulshan.com](https://devgulshan.com). One chrome ball rolls through six rooms as you scroll: name, what I build, work, AI, experience, contact. The menu jumps to any of them. React 19, Vite, Tailwind CSS 4, three.js. No 3D files: every object is generated in code.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/ goes straight into public_html
```

## Change things

| To change | Edit |
|---|---|
| Email, links, jobs, the résumé button | `src/data/person.js` |
| Words in a room | `src/App.jsx` |
| How long a room lasts | the `vh` number on each `<Room>` in `src/App.jsx` |
| A project | `src/data/projects.js`, 2048x1280 screenshots in `public/work/`, a colour theme with the same id in `src/world/themes.js` (also listed in `SITES`). Adding or removing one also changes `BOARDS` in `src/world/path.js` and `COUNT` in `src/useWorld.js` |
| What the ask box knows | `src/data/facts.js`, then `npm run facts` |
| Colours | `src/world/themes.js` |
| Camera | `src/world/camera.js` |
| The ball's route | `src/world/path.js` |
| Reflections, bloom, grain | `src/world/floor.js`, `src/world/finish.js` |

**Add your résumé:** put the PDF in `public/`, set `resume: '/Gulshan_Lulla_Resume.pdf'` in `person.js`. A button appears in the header and under Experience. Leave your phone number off it.

`npm run facts` needs Python with numpy, msgpack and wordfreq, plus the `vocab` folder from spaCy's `en_core_web_md` 3.8.0 wheel copied here as `./vocab`.

## How the ask box works

`src/lib/search.js`. Each fact is a 48-number vector; a question becomes one too. Score = meaning (cosine) + shared rare words. Below a threshold it refuses. It runs in the browser: no server, no model call, no cost.

## Behaviour worth knowing

- 3D loads after the words. No WebGL: the page still works, with screenshots.
- Reduced motion: nothing moves by itself; the scene follows the scroll and stops.
- While the first words show, the page builds every shader, draws every room once out of sight and times it, then picks a quality the device can hold (`LEVELS` in `src/world/world.js`). Nothing is prepared mid-ride.
- On 120/144 Hz screens it draws on every second refresh when it can't manage every one: an even beat looks smoother than a fast, uneven one.
- Screenshots in `public/work/` are 2048x1280. Keep new ones at that size.
- The screens in "What I build" are illustrations. Names and figures inside them are invented.

Credits: Mona Sans (SIL OFL), word vectors from spaCy en_core_web_md (MIT), three.js (MIT).
