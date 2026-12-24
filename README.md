# Christmas with Pivy

A mobile-first Three.js Christmas experience prepared for **GitHub Pages**.

## Deploy on GitHub Pages
1. Extract this ZIP.
2. Upload the **contents inside** the `Christmas-with-Pivy` folder to the root of your new GitHub repository (so `index.html` is at the repository root).
3. In GitHub, open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Choose branch `main` and folder `/(root)`, then Save.
6. Wait for GitHub Pages to publish the site.

The site uses relative asset paths (`./css/style.css`, `./js/main.js`) and a browser import map for Three.js, so it does not require VS Code or Live Server after deployment. An internet connection is required to load Three.js and Google Fonts from their CDNs.

## Controls
- Drag horizontally to rotate the tree. Vertical tilt is intentionally locked.
- Pinch with two fingers or use the mouse wheel to zoom.
- Toggle lights, snow, and auto-rotation.
- Replay the tree growth animation.
- Tap the gift to play the opening sequence and read the letter.
- Switch Thai / English using the top-right language control.

## Notes
- The tree is rendered with 12,000 particles plus lightweight branch, light, ornament, and snow geometry.
- This is a static front-end project. No build step is required.
- Best results require a modern browser with WebGL enabled.
- Three.js and Google Fonts are loaded from CDNs, so internet access is required.
