<div align="center">

<p align="center">
  <img src="public/icon.svg" width="84" height="84" alt="SightLine app logo">
</p>

# SightLine

### See the alignment. Understand the perspective.

An interactive visual iron sight alignment simulator designed to make sight geometry easier to understand through synchronized side-profile and first-person perspectives.

<p align="center">
  <a href="https://davidmbk03.github.io/SightLine/">
    <strong>LAUNCH SIGHTLINE →</strong>
  </a>
</p>

</div>

---

## Screenshots

### Landscape Experience

<p align="center">
  <img src="screenshots/phone-landscape.png" width="90%" alt="SightLine running on a phone in landscape orientation">
</p>

### Portrait Experience

<p align="center">
  <img src="screenshots/phone-portrait.png" width="42%" alt="SightLine running on a phone in portrait orientation">
</p>

---

## Overview

SightLine provides an interactive educational experience for understanding iron sight geometry.

The application presents two synchronized visual perspectives:

- **Side Profile:** A technical representation of the visual components and their conceptual geometric relationships.
- **Shooter's Perspective:** A first-person representation of the same underlying geometry.

Both perspectives are rendered from a shared geometric model, maintaining visual consistency throughout the experience.

## Features

- **Dual Perspectives:** Side-profile and first-person views displayed simultaneously.
- **Interactive Visualization:** Explore the illustrations through touch and mouse interaction. On desktop, you can also use the arrow keys to adjust aim (hold **Shift** for bigger steps).
- **Synchronized Geometry:** Both perspectives share one underlying visual model.
- **Target in Focus:** An educational visual focus presentation.
- **Offline Ready (PWA):** Installable on phones, tablets, and desktops and works fully offline after the first online visit.
- **Responsive Design:** Layouts optimized for phone and tablet orientations.
- **Vector Graphics:** SVG-based illustrations for crisp rendering across screen sizes.

## Use Offline & Add to Home Screen

SightLine is a Progressive Web App (PWA) with no external services, no account required, and no cookies or tracking. After opening it once while connected to the internet, all core files are saved locally on your device so it launches and runs completely offline—at the range, in a classroom, or in airplane mode.

When your device reconnects online, SightLine automatically checks for and downloads newer versions.

<p align="center">
  <img src="public/icon.svg" width="112" height="112" alt="The SightLine app icon">
  <br>
  <strong>The SightLine app icon</strong><br>
  Once installed, SightLine appears on your home screen with this icon.
</p>

### iPhone & iPad (Safari)

1. Open [SightLine](https://davidmbk03.github.io/SightLine/) in **Safari**.
2. Tap the **Share** button.
3. Scroll down and tap **Add to Home Screen**.
4. Tap **Add**. Launch SightLine from your home screen anytime—even with no internet connection.

### Android (Chrome)

1. Open [SightLine](https://davidmbk03.github.io/SightLine/) in **Chrome**.
2. Tap the **⋮** menu button in the top-right corner.
3. Tap **Add to Home screen** or **Install app**.
4. Confirm to add SightLine to your home screen for full-screen offline use.

### Desktop (Chrome / Edge)

1. Open [SightLine](https://davidmbk03.github.io/SightLine/) in **Chrome** or **Edge**.
2. Click the **Install** icon on the right side of the address bar.
3. Confirm to install SightLine as a standalone desktop app.

### Mac (Safari)

On macOS Sonoma or later:

1. Open [SightLine](https://davidmbk03.github.io/SightLine/) in **Safari**.
2. Choose **File > Add to Dock** (or **Share > Add to Dock**).
3. Click **Add**.

## Technology Stack

- React
- TypeScript
- Vite
- Tailwind CSS
- SVG
- Progressive Web App (Web App Manifest + Service Worker)

## Live Demo

[Launch SightLine](https://davidmbk03.github.io/SightLine/)

## Running Locally

```bash
git clone https://github.com/DavidMBK03/SightLine.git
cd SightLine
npm install
npm run dev
```

To create a production build (including `dist/sw.js`):

```bash
npm run build
```

## Disclaimer

SightLine is an educational visual simulator. Its illustrations and reference geometry are conceptual and are not intended to provide real-world firearm aiming instructions, sight-adjustment guidance, ballistic calculations, or predictions of projectile behavior.

---

<p align="center">
  <strong>SightLine</strong><br>
  See the alignment. Understand the perspective.
</p>
