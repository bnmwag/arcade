import { runApp } from "tui"

import { isRoomCode } from "@arcade/core/protocol"

import { handleConnectionClose, handleServerMessage, keys, view } from "./app/app.router.ts"
import { attachApp, appStore } from "./app/app.store.ts"
import { getLaunchCommand } from "./app/args.schema.ts"
import { version } from "./app/version.config.ts"
import { joinRoom } from "./screens/lobby/lobby.screen.ts"
import { isRaceClockRunning } from "./screens/race/race.store.ts"
import { disconnect, setConnectionHandlers } from "./services/connection.service.ts"
import { checkForUpdate, isReleaseBuild, runUpdate } from "./services/update.service.ts"
import { theme } from "./ui/palette.theme.ts"

/** Runs `arcade --version` and `arcade update`, which don't need the game screen. */
const runShellCommand = (type: "version" | "update") => {
	if (type === "version") {
		process.stdout.write(`arcade ${version}\n`)
		return 0
	}
	if (!isReleaseBuild()) {
		process.stderr.write("This is a dev build. Pull the repo and restart instead.\n")
		return 1
	}
	return runUpdate()
}

/** `arcade join <code>` skips the menu, after asking for a name on the first run. */
const joinFromCommandLine = (code: string) => {
	if (!isRoomCode(code)) {
		appStore.notice = code
			? `${code} isn't a room code. Codes are 4 letters, without I or O.`
			: "Add the room code: arcade join KQPX"
	} else if (!appStore.name) {
		appStore.pendingCode = code
	} else {
		joinRoom(code)
	}
}

const command = getLaunchCommand(process.argv)
if (command.type === "version" || command.type === "update") {
	process.exit(runShellCommand(command.type))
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

if (command.type === "join") {
	joinFromCommandLine(command.code)
	app.redraw()
}

checkForUpdate().then((latest) => {
	if (latest) {
		appStore.latestVersion = latest
		app.redraw()
	}
})

// The race clock only needs a frame when its seconds change.
const clock = setInterval(() => {
	if (appStore.screen === "race" && isRaceClockRunning()) {
		app.redraw()
	}
}, 250)

const code = await app.done()
clearInterval(clock)
disconnect()
// Updating runs after the game screen is gone, so the install line can use the terminal.
process.exit(appStore.updateRequested ? runUpdate() : code)
