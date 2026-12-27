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
