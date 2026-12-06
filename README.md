# Lampa Stremio Plugin

A plugin for the **Lampa** media center that adds an **"Open in Stremio"** button to movie and TV show detail pages. When clicked, it passes content metadata via a deep link directly to the **Stremio** app on Android / Android TV.

## Features

* **Seamless Card Integration:** Adds a dedicated button alongside standard actions on the movie or series detail screen.
* **Direct IMDb ID Lookup:** If `imdb_id` is available in Lampa's metadata, the plugin opens the exact movie or series page directly in Stremio (`stremio:///detail/...`).
* **Fallback Title Search:** If no IMDb ID is found, it automatically falls back to searching by the original or localized title (`stremio:///search?search=...`).
* **Android TV Optimized:** Supports launching external apps via Android Intents / custom URL schemes.

## Requirements

* **Lampa** installed (Android / Android TV version recommended).
* **Stremio** installed on the same device.

## Installation

1. Open **Lampa** and go to **Settings** → **Extensions** (Plugins).
2. Click **Add plugin**.
3. Enter the direct URL to the plugin's JS file:
   ```text
   https://<your-username>.github.io/<repo-name>/stremio.js
