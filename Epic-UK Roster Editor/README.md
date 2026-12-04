# Epic UK Roster Editor

A package-free, GitHub Pages-compatible roster builder for Epic UK army data.

## Run locally

Because the app loads JSON catalogs with `fetch`, serve the folder over HTTP rather than opening `index.html` directly.

```powershell
python -m http.server 8080
```

Open `http://localhost:8080`.

## Data

Place catalog files in `data/` using the `_versions.json` format:

- `*_formations_versions.json`
- `*_units_versions.json`

Each file contains a `versions` object keyed by codex version. The app currently ships with Necron formation and unit data for `og` and `wip_v1`.

## Roster storage

- Rosters autosave to browser localStorage.
- Use **Export JSON** to download a roster JSON file.
- Use **Export XML** to download a roster XML file.
- Use **Import** to load JSON or XML.

## GitHub Pages

Push the repository to GitHub, enable Pages for the repository's main branch, and choose the root folder as the publishing source.
