# LeagueParty Project Guidelines

## Versioning (`1.X.X` SemVer)

- `package.json` (`version`) is the single source of truth for the LeagueParty app version, displayed in the top bar as `v{APP_VERSION}` (injected at build time via `vite.config.ts`).
- Always keep the version in strict `1.X.X` SemVer format (`1.MINOR.PATCH`):
  - Bump **`PATCH`** (`1.X.(Y+1)`) for bug fixes, UI tweaks, copy updates, or data refreshes.
  - Bump **`MINOR`** (`1.(X+1).0`) for new features, new game modes, or notable gameplay/UI additions.
- Whenever bumping `package.json`'s `version`, also update the root `"version"` and `packages[""].version` fields in `package-lock.json` so they stay in sync.
- Keep the Riot Games League of Legends patch version (`DDRAGON_VERSION`) in the footer Data Dragon credit (`Data Dragon (Patch {DDRAGON_VERSION})`), not in the top app header.
