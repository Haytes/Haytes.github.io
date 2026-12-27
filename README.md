# mac.hayter

Source for my personal website: [mhayter.ca](https://mhayter.ca/).

It is one hand-written page with no build step and no dependencies: open `index.html` in a browser and it runs.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page |
| `styles.css` | All styling: dark by default, a light theme, and print styles |
| `scripts.js` | Theme toggle, the project walkthroughs, the menu highlight, the fade-in |
| `404.html` | The "page not found" page |
| `CNAME` | The domain GitHub Pages serves the site at |
| `robots.txt`, `sitemap.xml` | Tell search engines where the site lives |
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

## The domain

The site is served at `mhayter.ca`. For it to work, the domain's DNS has to point at GitHub Pages:

- `@` (the domain itself): four A records, `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
- `www`: a CNAME record pointing at `Haytes.github.io`. A `www` record pointing at `mhayter.ca` reaches GitHub Pages too, since `@` does; if `www.mhayter.ca` does not open after the switch, point it at `Haytes.github.io`.

The domain's other records (`unraid`, `jellyfin`, `seerr`, the mail records and `emailfwd`) are separate and stay as they are. The address `haytes.github.io` keeps working and forwards to `mhayter.ca`. If the domain ever changes, update `CNAME`, the canonical link and the addresses in `index.html`, `scripts.js`, `robots.txt`, `sitemap.xml` and the label on `og-image.png`; `node check.js` lists what was missed.
