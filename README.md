# mac.hayter

Source for my personal website: [haytes.github.io](https://haytes.github.io/).

It is one hand-written page with no build step and no dependencies: open `index.html` in a browser and it runs.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page |
| `styles.css` | All styling: dark by default, a light theme, and print styles |
| `scripts.js` | Theme toggle, the project walkthroughs, the menu highlight, the fade-in |
| `404.html` | The "page not found" page |
| `apple-touch-icon.png`, `og-image.png` | Home-screen icon and the link-preview picture |
| `src/images/` | Portrait and walkthrough screenshots |
| `check.js` | A small script that checks the site for broken internal references |
| `.nojekyll` | Tells GitHub Pages to publish the files as they are, with no build |

## Making a change

1. Edit the files.
2. Run `node check.js`. It needs Node.js and nothing else. Add `--links` to also check that the external links still work.
3. Commit to `master` and push. GitHub Pages publishes the change within a minute or two.

## Replacing a walkthrough screenshot

The walkthrough box takes each screenshot's shape before the picture has loaded. The shape comes from the pixel size written next to the screenshot in `scripts.js` (`ratio`); 960 x 600 is assumed when there is none. A new screenshot with another size needs its numbers there. `node check.js` compares them with the file and says when they disagree.
