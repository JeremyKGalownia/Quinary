# Quinary

A fast, lightweight, browser-based Wordle clone built with vanilla HTML, CSS, and JavaScript. Word lists sync weekly with the official NYT Wordle list via a private GitHub Action, keeping every puzzle up to date.

## Where to play

* **Live Site:** https://quinary.pages.dev
* **Unblocked Version:** https://cdn.jsdelivr.net/gh/Quinary-Wordle/Quinary@main/index.svg

## Pictures & gameplay

<details open>
  <summary><strong>Gameplay (vid)</strong></summary>

https://github.com/user-attachments/assets/16b8e51a-d658-403a-a3f1-800d4bc1031c
</details>

<details>
  <summary>Home screen</summary>
  <img width="300" alt="Home-screen" src="https://github.com/user-attachments/assets/34249d26-30f3-41f5-99f4-dfe89278b54f" />
</details>

<details>
  <summary>End screen</summary>
  <img width="300" alt="End-screen" src="https://github.com/user-attachments/assets/962ce916-cefc-447c-b6cc-7b710acd21a6" />
</details>

<details>
  <summary>Archive menu</summary>
  <img width="300" alt="Archive" src="https://github.com/user-attachments/assets/c0f5a754-1b0b-4582-9c06-ab8f8df7240d" />
</details>

<details>
  <summary>Options menu</summary>
  <img width="300" alt="Options-menu" src="https://github.com/user-attachments/assets/abb2287d-2f5e-4f74-92f5-e0fa5ad7005e" />
</details>

<details>
  <summary>Stats screen (vid)</summary>

https://github.com/user-attachments/assets/3a3bf6ab-1abb-4797-bb13-0a7470d38063
</details>

<details>
  <summary>Settings screen (vid)</summary>

https://github.com/user-attachments/assets/82c46aa1-be6f-42ce-b21e-c52f62813afc
</details>

## Features

* **Multiple Game Modes:** NYT daily Wordle, Wordle archive, and infinite mode
* **Fun "gamemodes":** Hardcore mode enforces revealed clues, and speedrun disables animations
* **Better inputs:** Supports rapid typing (unlike NYT!), and switching of cells to help brainstorm
* **In-depth statistics:** View your all-time, daily, or infinite mode statistics in a clean menu
* **Custom themes:** Use preset dark/light mode, or build your own
* **Usable offline:** Uses a service worker to cache the app, allowing you to load offline
* **Private and portable:** All progress is stored locally and can be imported/exported
* **Clean UI:** A minimalist UI with satisfying transitions
* **Cross-platform:** Built to work seamlessly on both mobile and desktops

## How I made this

I designed and built the core architecture of this app from scratch (painfuly), including game logic, UI, data structure, modules, and page routing.
While I did write all of the main code, I used AI selectively for the things outside my current skillset:
* Custom theme generation: Deriving complimeetary color formulas from base color in CSS.
* Export encoding: Implementing the encoding logic for the export structure I designed.
* CI/CD: Setting up the initial GitHub Actions workflows for version tags/releases for the SVG.
The core game logic and application structure was written and designed exclusively by me.

## Contributing

Bug reports, feature ideas, and pull requests are welcome. Feel free to open an [issue](https://github.com/Quinary-Wordle/Quinary/issues) if you spot a bug or want to suggest an improvement. I might be a little slow on updates, but I will get to them eventually.

## License

This project is licensed under the **BSD-3-Clause License**. See the [LICENSE](./LICENSE) file for details.
