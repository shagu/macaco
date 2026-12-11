<img align="left" width="80" height="80" src="./icon.png" alt="icon">

# macaco
![license](https://img.shields.io/github/license/shagu/macaco)
![date](https://img.shields.io/github/release-date/shagu/macaco)
![version](https://img.shields.io/github/v/release/shagu/macaco?label=version)
![downloads](https://img.shields.io/github/downloads/shagu/macaco/total)
![build](https://img.shields.io/github/actions/workflow/status/shagu/macaco/release.yml)
![language](https://img.shields.io/github/languages/top/shagu/macaco)
![funding](https://img.shields.io/github/sponsors/shagu)

Macaco stands for **Ma**gic **Ca**rd **Co**llection and is a utility that helps you to digitalize and organize your [Magic: The Gathering](https://magic.wizards.com/) collection. Each card in your collection is represented as a single file and is grouped by folders. This allows you to browse, sort, backup and work with your collection using any file manager of your choice.

Macaco can add new cards to your library by simply typing the `set` and the `number` of the card into the side panel. It will then automatically begin to download an image of the card from [Scryfall](https://scryfall.com/) and saves it into your library. An alternative approach would be to scan your cards via [Delver Lens](https://www.delverlab.com/), create a backup and import it into your macaco library. Text files can be imported and exported in the [Macaco](https://github.com/shagu/macaco), the [Deckstats](https://deckstats.net) and the [ManaBox](https://manabox.app) format.

## Screenshot

|                   Main Window (Light)                     |                   Main Window (Dark)                   |
| :-------------------------------------------------------: | :----------------------------------------------------: |
| [![light](preview-light.png)](preview-light.png?raw=true) | [![dark](preview-dark.png)](preview-dark.png?raw=true) |

## Themes

The appearance is picked in the settings. Default and Legacy follow the system light and dark mode, with Default adding softer corners. Glass is a light theme, Cupertino follows the system with frosted panels and OLED uses true black surfaces. For the themes that follow the system, the light and dark mode can also be fixed or left automatic in the settings; Glass and OLED stay fixed to their mode.

## Download

Files are provided on the **[Release & Download Page](https://github.com/shagu/macaco/releases/latest)** for the following platforms:

* **Linux** as AppImage *(macaco-X.X.X-linux.AppImage)*
* **MacOS** as Apple Disk Image *(macaco-X.X.X-mac.dmg)*
* **Windows** as portable Executable *(macaco-X.X.X-win.exe)*

## Usage

Pass a collection folder to open it directly on start:

```bash
macaco /path/to/collection
```

## Development

### Prerequisites

- Node.js >= 22.12.0
- npm

### Setup

1. Clone the repository: `git clone https://github.com/shagu/macaco`
2. Install dependencies: `npm install`  
3. Start the app: `npm start`

### Debug & Build

- Run with dev tools: `DEV=1 npm start`
- Package for distribution: `npm run dist`
- Build without publishing: `npm run pack`

## Thanks

* **[MTGJSON](https://mtgjson.com/)** - The main source of all card data used in this project
* **[MTG Fandom](https://mtg.fandom.com/)** - Many MTG related icons are taken from there
* **[Scryfall](https://scryfall.com/)** - All card images and previews are downloaded from there
* **[Delver Lens](https://www.delverlab.com/)** - A supported card scanning app for android devices
