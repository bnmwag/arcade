import { runApp } from "tui"

import { isRoomCode } from "@arcade/core/protocol"

import { disconnect, setConnectionHandlers } from "./connection.ts"
import { getJoinArgument } from "./launch.ts"
import { theme } from "./palette.ts"
import { handleConnectionClose, handleServerMessage, keys, view } from "./router.ts"
import { joinRoom } from "./screens/lobby-screen.ts"
import { isRaceClockRunning } from "./screens/race-screen.ts"
import { attachApp, store } from "./store.ts"
import { checkForUpdate, isReleaseBuild, runUpdate } from "./updates.ts"
import { version } from "./version.ts"

// `arcade --version` and `arcade update` don't need the game screen.
if (process.argv.includes("--version")) {
	process.stdout.write(`arcade ${version}\n`)
	process.exit(0)
}
if (process.argv.includes("update")) {
	if (!isReleaseBuild()) {
		process.stderr.write("This is a dev build. Pull the repo and restart instead.\n")
		process.exit(1)
	}
	process.exit(runUpdate())
}

const app = runApp({ view, keys, theme, mouse: { motion: false } })
attachApp(app)

setConnectionHandlers({
	onMessage: (message) => {
		handleServerMessage(message)
		app.redraw()
	},
	onClose: (wasOpen) => {
		handleConnectionClose(wasOpen)
		app.redraw()
	},
})

// `arcade join <code>` skips the menu, after asking for a name on the first run.
const joinCode = getJoinArgument(process.argv)
if (joinCode !== null && !isRoomCode(joinCode)) {
	store.notice = joinCode ? `${joinCode} isn't a room code. Codes are 4 letters, without I or O.` : "Add the room code: arcade join KQPX"
} else if (joinCode && !store.name) {
	store.pendingCode = joinCode
} else if (joinCode) {
	joinRoom(joinCode)
}
app.redraw()

checkForUpdate().then((latest) => {
	if (latest) {
		store.latestVersion = latest
		app.redraw()
	}
})

// The race clock only needs a frame when its seconds change.
const clock = setInterval(() => {
	if (store.screen === "race" && isRaceClockRunning()) {
		app.redraw()
	}
}, 250)

const code = await app.done()
clearInterval(clock)
disconnect()
// Updating runs after the game screen is gone, so the install line can use the terminal.
process.exit(store.updateRequested ? runUpdate() : code)
