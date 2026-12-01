# PrimeMach marketing website

A static site (plain HTML, CSS and JavaScript, no build step) for **primemach.ng**.
The booking app itself is the Next.js app in the root of this repo.

## Change settings

Open `config.js` and set:

- `appUrl`: where the booking app lives (every "Book" button points here)
- `whatsapp`: business WhatsApp number, digits only, e.g. `2348012345678` (empty hides WhatsApp buttons)
- `email`: shown in the footer

## Preview on your computer

From this folder run `python -m http.server 5510`, then open http://localhost:5510.

## Put it on Hostinger

1. In hPanel open **Websites → primemach.ng → File Manager**, then open `public_html`.
2. Upload everything in this `website` folder (including the hidden `.htaccess` file and the `assets` folder).
   Do not upload the rest of the repo.
3. Turn on the free SSL certificate in hPanel (**Security → SSL**). `.htaccess` then sends everyone to `https://primemach.ng`.

To update later, upload the changed files again over the old ones.

## Fonts

- Headlines: **Krona One**, body text: **Share Tech**. Both come from Google Fonts (free, SIL Open Font License),
  linked at the top of `index.html`.
- The **PRIMEMACH** wordmark uses Polarix X (`assets/fonts/polarix-x.woff2`) by Alex Richards, CC BY-SA 3.0. That allows
  commercial use with credit, so keep `license.txt` and `readme.txt` next to the font and the credit line in the footer.

## Hostinger "Push your code" (GitHub) option

`package.json` is only here so Hostinger's GitHub importer recognises this folder. In the importer pick:

- Branch: the branch that has the `website` folder (`main` once the PR is merged)
- Root directory: `website`
- Framework preset: Other / static if offered; build command `npm run build`, output directory `dist`
- If it insists on running a Node.js app, start command `npm start` serves `dist/` (no packages needed)
