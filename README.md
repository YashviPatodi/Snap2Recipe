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

The site opens with real saved answers from the demo. To read your own photo, paste a free key from [Google AI Studio](https://aistudio.google.com/apikey). It goes only to Google, and closing the tab forgets it.

## The code

| File | Job |
| --- | --- |
| [`gemini.js`](site/src/engine/gemini.js) | Builds the request, reads the reply, explains errors |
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

Built with React, [Astryx](https://github.com/meta/astryx), Vite and the Gemini API.
