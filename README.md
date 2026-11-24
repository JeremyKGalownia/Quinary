# Winfinite

Winfinite is a browser-based Wordle clone built with vanilla HTML, CSS, and JavaScript. The word lists sync weekly with the NYT Wordle list through a custom GitHub action not included here (for security reasons), so the words you play with are alwasy up-to-date!

## Play

**Main website:** https://winfinite.pages.dev

~~**Backup SVG:** https://cdn.jsdelivr.net/gh/JeremyKGalownia/Winfinite@main/index.svg~~

The main website is the primary way to play. The SVG is an alternative entry point for when the website is blocked or unavailable (a school firewall, for instance).

## Project structure

- `index.html` — Main game entry point and HTML structure.
- `style.css` — Layout, styling, and animations.
- `script.js` — Game logic, word validation, and keyboard interaction.
- `index.svg` — Backup SVG wrapper that embeds the game interface and loads its stylesheet and script.
