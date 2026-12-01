# Cinema Freaks

A small movie catalogue: browse, search and sort the IMDb Top 250, keep a personal watchlist, and manage the catalogue as an admin.

![Home](docs/screenshots/home.jpg)

## Run it

Requires Node 22.22 or newer.

```bash
npm start
```

That installs dependencies, starts the app on http://localhost:3010 and the API on http://localhost:8000, and opens your browser.

| Login | Password | Role |
|---|---|---|
| `admin` | `admin` | can add, edit and delete movies |
| `test` | `123` | regular user |

## Screenshots

| Movies | Details |
|---|---|
| ![Movies](docs/screenshots/movies.jpg) | ![Details](docs/screenshots/details.jpg) |
| **Watchlist** | **Light theme** |
| ![Watchlist](docs/screenshots/watchlist.jpg) | ![Light theme](docs/screenshots/movies-light.jpg) |

<img src="docs/screenshots/mobile.jpg" alt="Mobile" width="280">

## Stack

React 19, TypeScript, MUI and Vite on the front end; a small Express API with JWT auth in [`server/`](server/), storing data in JSON files.

## Scripts

| Command | What it does |
|---|---|
| `npm start` | install and run everything |
| `npm test -- --run` | frontend tests |
| `npm test --workspace server` | API tests |
| `npm run lint` / `npm run typecheck` | static checks |
| `npm run build` | production build into `build/` |
| `npm run reset-data --workspace server` | restore the seed data |

Movie data comes from IMDb's non-commercial datasets, with summaries and posters from Wikipedia.

## Author

Created and hosted by **Martin Smolyanski** (Мартин Смолянски).
Contact: [msmolyanski@icloud.com](mailto:msmolyanski@icloud.com)
