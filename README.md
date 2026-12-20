# ASCII Winter — Winter Night 🎄

A tiny procedural Christmas scene, entirely in Canvas 2D and native JavaScript. No images, fonts, video, frameworks, build step or runtime dependencies.

- A rotating three-dimensional tree built from overlapping branch whorls and a text-cell z-buffer.
- A helical garland, glowing ornaments and a crown of golden stars.
- Layered snowy woodland, gift boxes, a snowman on wide screens and continuous snowfall.
- A scene which grows and decorates itself in the opening 14 seconds, then keeps moving.
- Mouse parallax, click-to-sparkle, pause and replay. Reduced-motion mode starts with the completed scene paused.

## Run locally

```sh
python3 -m http.server 8080
```

Open http://localhost:8080. The distributed website uses relative asset URLs, so it works under a GitHub Pages project subpath.

## Deploy on GitHub Pages

Create a repository, push the contents of the downloadable project (including `.github` and `.nojekyll`) to `main`, then open **Settings → Pages** and choose **GitHub Actions** as the source. The included workflow uploads and deploys the static files. Alternatively, deploy from the root of `main`.

## Controls

- **Space:** pause/resume.
- **R:** replay.
- **F:** fullscreen (supported browsers).
- Click the scene for a burst of light.
