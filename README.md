# GigTaxKit

Free 2026 tax calculators and guides for US freelancers, 1099 contractors and gig drivers.
A static site with no build tools beyond Python 3. It is built to qualify for Google AdSense.

- `src/pages/*.html`: page bodies. The first line is a JSON header (path, title, description).
- `src/assets/tax.js`: the federal tax engine (2026 and 2027 figures). Update the numbers each November.
- `TOOLS` and `GUIDES` in `build.py` drive the menu, sidebar, footer, home page cards and guides page. Add a new page there and it appears everywhere. The fourth item of a tool is its home page group.
- Placeholders in pages: `{{SPOUSE}}` (spouse's wages field), `{{MORE}}` (optional deductions), `{{NEXT_DUE}}` (next estimated tax date, kept current in the browser).
- `tests/check.js`: checks the tax engine and the worked examples printed on the pages. Run `node tests/check.js` after changing `tax.js`.
- `src/assets/ctc.js`: the child tax credit for 2026 and 2027, inlined only on its own page. Update it each November too, and run `node tests/ctc.js` after changing it.
- `src/assets/state.js` and `src/pages/state-*.html`: state income tax for 2026, inlined only on the state pages. Run `node tests/state.js` after changing them.
- `src/assets/eitc.js`: the earned income credit for 2026 and 2027, inlined only on its own page. Update it each November too, and run `node tests/eitc.js` after changing it.
- `build.py`: wraps each page in the layout, then writes `docs/`, `sitemap.xml`, `robots.txt` and `ads.txt`.
- `docs/`: the built site that GitHub Pages serves. Don't edit it by hand.

## Rebuild

```
python3 build.py
```

Settings are at the top of `build.py`, or you can pass them as environment variables:

| Setting | What it is |
|---|---|
| `SITE_URL` | The live address, with no trailing slash. Change it when you add a custom domain. |
| `CONTACT_EMAIL` | The inbox shown on the Contact and Privacy pages. |
| `ADSENSE_CLIENT` | `ca-pub-...` from AdSense. Adds the AdSense script and `ads.txt`. |
| `GA_ID` | Optional Google Analytics 4 id. |

## Custom domain

1. Put the domain on one line in a file named `CNAME` in the repo root, for example `gigtaxkit.com`.
2. Set `SITE_URL = "https://gigtaxkit.com"` and rebuild.
3. At your registrar, add the GitHub Pages DNS records. In repo Settings > Pages, set the domain and turn on HTTPS.
