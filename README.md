# Snap2Recipe

Take a photo of a dish. Snap2Recipe names it, writes the recipe, and swaps out whatever you don't eat.

**[Try it live](https://yashvipatodi.github.io/Snap2Recipe/)** · [Watch the demo](Snap2Recipe%20Video.mp4)

[![The Snap2Recipe site](site/preview.png)](https://yashvipatodi.github.io/Snap2Recipe/)

## What it does

- **Reads the photo.** Gemini returns the dish, how sure it is, other dishes it could be, and a full recipe, all in a fixed JSON shape.
- **Changes the recipe.** Ask for vegetarian, vegan, or anything you want left out.
- **Checks the answer.** Code reads every ingredient that comes back, for diets and nine common allergens. If something slipped through, the recipe is sent back and rewritten.
- **Scales the amounts.** `1 3/4 cups` for twice as many people becomes `3½ cups`.
- **Cooks with you.** One step at a time, with what to have ready and timers taken from the text.

The Gemini key lives on a small Cloudflare Worker, never in the page. The Worker accepts a photo and a few choices, builds the question itself, and limits how much any one visitor can ask.

## What changed from the first version

- **It answers again.** The Gemini model it called was switched off in November 2025. It now uses a current one, with a second standing by when the first is busy.
- **The key left the page.** It used to sit in the code, where anyone could copy it.
- **Diets are checked.** The recipe used to be trusted as it came.
- **Dropping a photo works.** The browser used to open the file and lose your place.

## The code

| File | Job |
| --- | --- |
| [`handle.js`](server/src/handle.js) | Holds the key, checks each request, asks Gemini |
| [`gemini.js`](site/src/engine/gemini.js) | Builds the question and reads the reply |
| [`check.js`](site/src/engine/check.js) | Finds ingredients that break a diet or an allergy |
| [`chef.js`](site/src/engine/chef.js) | Sends a bad answer back once, naming what was wrong |
| [`ingredient.js`](site/src/engine/ingredient.js) | Reads amounts, scales them, compares two versions |
| [`timers.js`](site/src/engine/timers.js) | Finds cooking times in the steps |
| [`snap2recipe.html`](snap2recipe.html) | The original one-file app |

## Run it

```bash
cd site
npm install
npm run dev
npm test
```

To run your own server: `cd server`, `npm install`, `npm run deploy`, `npm run key`, then put its address in [`links.js`](site/src/links.js).

Built with React, [Astryx](https://github.com/meta/astryx), Vite, Cloudflare Workers and the Gemini API.
