# arcade

1v1 games in the terminal. One player creates a room, sends the 4-letter code to the other, and the game starts when they join.

Only sudoku race works so far: both players get the same puzzle, see each other's progress, and the first to solve it wins.

## Install

macOS and Linux:

```console
$ curl -fsSL https://arcade.bnm.st/install.sh | sh
```

Windows (PowerShell):

```console
> irm https://arcade.bnm.st/install.ps1 | iex
```

Then run `arcade`, or `arcade join KQPX` with a code from a friend. Running the install line again updates it.

## Develop

Needs Node.js 24 or later and pnpm.

```console
$ pnpm install
$ pnpm dev:server
$ pnpm dev:cli        # in a second terminal, and a third for the opponent
```

Both restart on their own when a file changes, packages included. A restart drops you back on the menu, so a race in progress ends.

In development the client talks to `ws://localhost:4791` (set in `apps/cli/dev.env`). Release builds talk to `wss://arcade.bnm.st`. `ARCADE_SERVER` overrides either, and `PORT` moves the server.

To join a room straight from the shell, add the code: `pnpm dev:cli join KQPX`. The waiting screen copies that command for you with `j`, written as `arcade join KQPX`, which is what the native binary takes.

For a native binary of the client, run `pnpm --filter cli build`, then `apps/cli/arcade`.

## Layout

| Folder          | What's in it                                                        |
| --------------- | ------------------------------------------------------------------- |
| `packages/core` | Game rules and the message protocol, shared by client and server    |
| `apps/server`   | WebSocket server. Holds the rooms and the solutions                 |
| `apps/cli`      | The terminal client, built on [tui](https://tui-sdk.dev)            |

The server never sends the solution. Clients send their board after every change, and the server answers with the opponent's count of correct cells.

Inside each package, every module has its own folder, and its tests sit in a `tests/` folder next to it:

```
apps/cli/src/
  main.ts                 entry: command line, app start, update after quit
  app/                    router, shared store, launch arguments, version
  screens/
    menu/ name/ lobby/ update/
    race/                 screen, actions, store, keymap, layout, views, model
  services/               connection, clipboard, profile, updates
  ui/                     palette, panel helpers, key input, confetti
apps/server/src/
  main.ts                 entry: HTTP server with sockets attached
  http/                   install page and scripts, /version, /health
  sockets/                handshake and message routing
  lobby/                  rooms and races
packages/core/src/
  games/sudoku/           puzzle generation and rules
  protocol/               messages, room codes, player names
```

File names say what a file does:

| Suffix | For |
| --- | --- |
| `.screen.ts` | One screen: draws it and handles its keys |
| `.view.ts` | Drawing pieces a screen is made of |
| `.actions.ts` | What a screen does: start a race, place a digit, leave |
| `.store.ts` | Mutable state that several files share |
| `.model.ts`, `.engine.ts` | Data and rules without any I/O |
| `.service.ts` | Anything that talks to the outside: network, disk, clipboard, processes |
| `.schema.ts` | Turns outside data into trusted values: messages, room codes, arguments |
| `.router.ts` | Hands messages, keys or requests to whoever handles them |
| `.layout.ts`, `.theme.ts`, `.keymap.ts`, `.config.ts` | Positions, colors, key bindings, fixed values |
| `.test.ts` | Tests, in the module's `tests/` folder |

```console
$ pnpm test
$ pnpm typecheck
```

## Release

- Client: push a tag like `v0.2.0`. GitHub Actions builds macOS (Apple Silicon and Intel), Windows and Linux binaries and attaches them to the release, where the install scripts find them.
- Server: `fly deploy --ha=false`. It has to stay one machine, because rooms live in memory.
