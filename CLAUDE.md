# arcade

1v1 terminal games: pnpm monorepo with `packages/core` (rules, protocol), `apps/server` (WebSocket server on Fly) and `apps/cli` (tui client, shipped as native binaries). README.md has the layout and the file name suffixes; follow them.

- Every module gets a folder. Tests go in a `tests/` folder inside it and are named after the file they test.
- File names carry their role: `race.screen.ts`, `race.actions.ts`, `connection.service.ts`, `room-code.schema.ts`. See the suffix table in README.md.
- No build step: Node 24 runs the TypeScript directly. Keep `erasableSyntaxOnly` code (no enums, no namespaces) and import local files with their `.ts` extension.
- The client also compiles to a native binary with scriptc. After client changes, run `npx tui check src/main.ts` in `apps/cli`; it must stay fully static.
- Imports: Node built-ins, packages, `@arcade/*`, local files, then `import type` lines, each group separated by a blank line.
- No animation during play. The win confetti is the only exception.
- Protocol changes that break old clients: bump `protocolVersion` in core and `oldestProtocol` on the server, so old clients get the update screen.
- Before finishing: `pnpm typecheck` and `pnpm test` pass.
