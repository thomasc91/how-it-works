# How it works

Working models you can play with, built by asking Claude how things work. Every one comes with the prompt, so you can make it yourself.

**Live:** https://thomasc91.github.io/how-it-works

![The gallery, with the yacht sailing in its tank](og.jpg)

<!--builds-->
| Build | What it shows | Prompt | Source | Built |
| --- | --- | --- | --- | --- |
| [Yacht sailing upwind](https://thomasc91.github.io/how-it-works/builds/yacht/) | The sails pull a boat mostly sideways, and the keel turns that into forward motion. | [Prompt](builds/yacht/prompt.txt) | [Source](builds/yacht/source) | 2026-12-18 |
| [Trebuchet](https://thomasc91.github.io/how-it-works/builds/trebuchet/) | A falling box of stones swings a long beam, and a sling whips the stone away at about 180 km/h. | [Prompt](builds/trebuchet/prompt.txt) | [Source](builds/trebuchet/source) | 2026-12-18 |
| [Escalator](https://thomasc91.github.io/how-it-works/builds/escalator/) | The steps are one long loop that folds flat, turns over at each end and travels back underneath upside down. | [Prompt](builds/escalator/prompt.txt) | [Source](builds/escalator/source) | 2026-12-19 |
| [How AI picks its next word](https://thomasc91.github.io/how-it-works/builds/next-word/) | A chatbot scores the words that could come next, turns the scores into chances and draws one. | [Prompt](builds/next-word/prompt.txt) | [Source](builds/next-word/source) | 2026-12-19 |
| [Door lock](https://thomasc91.github.io/how-it-works/builds/door-lock/) | The cuts on a key lift five sprung pins to exactly the right height, and only then can the lock turn. | [Prompt](builds/door-lock/prompt.txt) | [Source](builds/door-lock/source) | 2026-12-19 |
| [Record player](https://thomasc91.github.io/how-it-works/builds/record-player/) | A needle follows a groove whose walls are shaped like the sound. | [Prompt](builds/record-player/prompt.txt) | [Source](builds/record-player/source) | 2026-12-18 |
| [Steam locomotive](https://thomasc91.github.io/how-it-works/builds/steam-locomotive/) | Steam pushes a piston back and forth, and a set of rods turns that push into rolling wheels. | [Prompt](builds/steam-locomotive/prompt.txt) | [Source](builds/steam-locomotive/source) | 2026-12-17 |
| [Yacht and Viking ship](https://thomasc91.github.io/how-it-works/builds/yacht-and-viking-ship/) | The same wind blows over a modern yacht and a Viking longship, and only one of them gets far upwind. | [Prompt](builds/yacht-and-viking-ship/prompt.txt) | [Source](builds/yacht-and-viking-ship/source) | 2026-12-18 |
| [Longbow and compound bow](https://thomasc91.github.io/how-it-works/builds/longbow-and-compound-bow/) | The cams on a compound bow take most of the weight at full draw, and its light arrow flies further for less effort. | [Prompt](builds/longbow-and-compound-bow/prompt.txt) | [Source](builds/longbow-and-compound-bow/source) | 2026-12-18 |
<!--/builds-->

## Make your own

1. Open [Claude Code](https://claude.com/claude-code), in the Claude desktop app or a terminal.
2. Add the free [Anatomy](https://github.com/wheresryan22/anatomy) skill by asking: `Install the skill at https://github.com/wheresryan22/anatomy for me, so I can use it in every project.`
3. Paste in a prompt from the table above, or fill in the gaps in [`site/your-own.txt`](site/your-own.txt).
4. Keep asking for changes until it's right. Claude won't build exactly the same thing twice.

## What's in here

- `builds/<name>/` holds one build each:
  - `index.html` is the finished page, with everything inside it.
  - `prompt.txt` is the prompt, kept under 1,000 characters.
  - `about.json` is its name, its two lines of text and the parts to leave out when it's shown in the gallery.
  - `source/` is the code that makes the page. Run `node builds/<name>/source/build.mjs` to rebuild it (the locomotive also needs `--light`).
- `site/` makes the gallery page.
- `anatomy/` is a copy of the drawing kit from the Anatomy skill, so every build can always be rebuilt.

## Adding a build

```
npm install
node add.mjs water-wheel "Water wheel"
```

Put the finished page and its source in the new folder, fill in `about.json` and `prompt.txt`, then run:

```
npm run build
```

It stops with a message if anything is missing, if a prompt is too long, or if a file mentions a folder on your own computer. Pushing to `main` updates the live site.

To look at it on your own computer, run `python -m http.server 8000` in this folder and open http://localhost:8000.

## Credits

- The figures are drawn with the kit from [Anatomy](https://github.com/wheresryan22/anatomy) by Ryan, under the MIT licence ([`anatomy/LICENSE`](anatomy/LICENSE)).
- Everything else is by Thomas Colin, made with Claude Code, under the MIT licence ([`LICENSE`](LICENSE)).
