# A Little Garden for You

A small digital flower gift, planted for Kaniakk.

Three flowers (a white rose, a purple-pink lily and a red spider lily) are drawn live on a canvas from thousands of tiny pieces of source code. Each one grows from the ground, gathers its petals out of drifting code, sways in a soft breeze (move your mouse or finger across it for a gust), and then shows a short message.

## Files

```
index.html        page structure and text
css/style.css     layout, colours, type
js/engine.js      the renderer: code tokens as sprites, text along curves, the swaying stage
js/flowers.js     the three flowers and the corner sprigs, each built from code
js/app.js         landing page, the arched windows, opening a flower full screen
```

No build step, no libraries, no backend. Fonts come from Google Fonts.

## Put it online with GitHub Pages

1. Create a new public repository on GitHub, for example `little-garden`.
2. Upload everything in this folder (keep the `css` and `js` folders) to the repository's main branch.
3. In the repository, open **Settings → Pages**.
4. Under **Build and deployment**, set **Source** to *Deploy from a branch*, choose **main** and **/ (root)**, then **Save**.
5. After a minute the site is live at `https://<your-username>.github.io/little-garden/`.

Each flower also has its own link you can send directly:

- `…/little-garden/#white-rose`
- `…/little-garden/#pink-lily`
- `…/little-garden/#spider-lily`

## Changing things

- The message: edit the `<p>` inside `#note` in `index.html`.
- The name on the gift tag and footer: search `Kaniakk` in `index.html`.
- The code each flower is written in: the `CODE` object at the top of `js/flowers.js`.
