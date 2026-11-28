# ArenaSH

ArenaSH is a 2015 Canvas 2D arena prototype with a Bash-inspired in-game shell.
It runs in a desktop browser or Electron using a keyboard and mouse. The shell
supports commands such as `ls`, `cd`, `echo`, and `cat`, plus pipelines and
redirection. It operates on a virtual filesystem and saves data locally in the
current browser or Electron profile.

[Play ArenaSH on GitHub Pages](https://bluehexagons.github.io/arenash/).

## Controls

- Choose a ship with `2`, `3`, `Z`, `X`, or `C`. After choosing a ship, `1`
  equips the Pewgun card.
- Move with `WASD`, aim with the mouse, fire with the left mouse button, and
  reload with `R`.
- Open the shell with Enter or the backtick key and close it with Escape. Try
  `ls` or `echo hello | cat`. Use `save` to persist the virtual filesystem and
  command history while keeping the shell open.

## Development

Use Node.js 24 and npm. With nvm, run `nvm install` and `nvm use` from the
checkout. Debian is the primary development environment.

```sh
npm ci
npm run dev
```

Open the loopback URL Vite prints. Run `npm run check` for the TypeScript,
Oxlint, Oxfmt, shell tests, and production-build checks. Run `npm test` for the
shell tests alone and `npm run format` to apply formatting.

`npm run build` produces a static site in `dist/` with the project licenses
and bundled dependency notices. Serve the entire directory to keep those
notices with the build. Use `npm run preview` to serve it locally or
`npm run desktop` to build and open it in Electron. Electron downloads its
runtime on first use.

## Contributing

The canvas game and browser integration live in [arenash.ts](arenash.ts). The
shell parser and streams live in [bash.ts](bash.ts). The cursor and mesh data
live under [assets/](assets/).

Run `npm run check` before submitting a change. For gameplay or shell fixes,
include steps to reproduce the behavior. Include attribution and licensing
details with any proposed artwork.

## GitHub Pages

The [Pages workflow](.github/workflows/pages.yml) runs `npm run check` on
`main` and publishes the resulting `dist/` directory after the checks pass.
Re-run it from the Actions tab to republish `main`. Vite uses relative asset
URLs so the build works under the `/arenash/` path and in Electron.

## Basaltwater preview

After installing dependencies, start a LAN preview from the intended checkout
on a VM with the Basaltwater HTTPS gateway configured.

```sh
basaltwater-web preview start arenash --project .
basaltwater-web preview status arenash --json
basaltwater-web preview url arenash
```

Confirm the status names your checkout. Vite serves source edits as they land.
If the saved dev command must rerun, use
`basaltwater-web preview restart arenash --wait 60 --json`. Open the exact URL
and check a changed asset or behavior. LAN clients need to trust the gateway
CA shown by `basaltwater-web ca`.

## Licenses

- The software, documentation, and configuration are licensed under
  [Apache License 2.0](LICENSE).
- The cursor and model meshes are licensed under
  [Creative Commons Attribution-NonCommercial 4.0 International](LICENSES/CC-BY-NC-4.0.txt).
  The default browser build includes both assets. Keep their attribution and
  license notice when sharing them, and indicate any changes.
- Third-party dependencies retain their own licenses. See [NOTICE](NOTICE)
  for credits and `dist/THIRD-PARTY-LICENSES.md` for licenses bundled into the
  browser build.
