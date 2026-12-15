# MakerLens

**[makerlens.kokoroou.com](https://makerlens.kokoroou.com/)** — free browser tools that look inside RPG Maker games. Files are read locally and never uploaded.

| Path | Tool | Source |
|---|---|---|
| `/` | Landing page | this repo (`site/`) |
| `/assets/` | MakerLens Assets — view images and audio (MV, MZ, XP, VX, VX Ace, 2000, 2003) | [Kokoroou/rpgmaker-assets-viewer](https://github.com/Kokoroou/rpgmaker-assets-viewer) |
| `/events/` | MakerLens Events — event flow graph and scene player (MV, MZ, VX Ace, VX, XP, 2000, 2003) | [Kokoroou/rpgmaker-events-viewer](https://github.com/Kokoroou/rpgmaker-events-viewer) |

![The MakerLens home page on a desktop browser](docs/screenshots/landing-desktop.png)

## Principles

Free, no account, no upload: game files are read in the browser and never leave the device. The tools only read games; they never edit, repackage or redistribute them.

This repo holds the landing page and builds/deploys the whole site to one Cloudflare Worker (static assets).

## Local preview

```bash
npm ci
ASSETS_SRC=../rpgmaker-assets-viewer EVENTS_SRC=../rpgmaker-events-viewer npm run build
npm run check
npm test
npm run dev      # http://localhost:8787/
```

## Deploy

`.github/workflows/deploy.yml` deploys on a push to `main`, when a tool repo pushes to its `main` (`repository_dispatch: tool-updated`), or by hand (Actions → Deploy, optionally with other tool refs). It needs the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

## License

[MIT](LICENSE)
