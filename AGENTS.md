# ArenaSH development

- Follow [README.md](README.md#development) for setup, checks, and the desktop launcher.
- Edit `arenash.ts` for the canvas game and virtual filesystem, and `bash.ts` for the in-game shell parser and streams. Vite writes generated assets to the ignored `dist/` directory.
- Keep artwork in `assets/` and record its attribution and license in [NOTICE](NOTICE). The production build includes those notices.
- Follow the [managed preview commands](README.md#basaltwater-preview) and the Basaltwater project-development and web-gateway skills. Verify the route belongs to this checkout and serves a changed resource.
