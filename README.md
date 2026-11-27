# ArenaSH

ArenaSH is a Canvas 2D arena prototype with a Bash-inspired in-game shell. The
shell works with a virtual filesystem stored in browser local storage or the
Electron app profile.

- Choose a ship with `2`, `3`, `Z`, `X`, or `C`. After choosing a ship, `1`
  equips the Pewgun card.
- Move with `WASD`, aim with the mouse, fire with the left mouse button, and
  reload with `R`.
- Open the shell with Enter or the backtick key and close it with Escape. Try
  `ls` or `echo hello | cat`. Use `save` to persist the virtual filesystem and
  command history while keeping the shell open.

## Development

Use Node.js 24 and npm. With nvm, run `nvm install` and `nvm use` from the
checkout. Debian is the primary development environment. The demo targets
current desktop browsers and uses a keyboard and mouse.

```sh
npm ci
npm run dev
```

Open the loopback URL Vite prints. Run `npm run check` for the TypeScript,
Oxlint, Oxfmt, shell tests, and production-build checks. Use `npm run format`
to format source and project configuration.

`npm run build` produces a static site in `dist/`. Use `npm run preview` to
serve that output locally. Run `npm run desktop` to build and open the same
demo in Electron. Electron downloads its runtime on first use.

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
