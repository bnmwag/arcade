import { type Frame, type Key, text, wrap } from "tui"

import { isRoomCode, parseRoomCode, roomCodeLength } from "@arcade/core/protocol"

import { goTo, appStore } from "../../app/app.store.ts"
import { formatJoinCommand } from "../../app/args.schema.ts"
import { copyToClipboard } from "../../services/clipboard.service.ts"
import { send, serverUrl } from "../../services/connection.service.ts"
import { getTypedText } from "../../ui/key-input.schema.ts"
import { getPalette, type IPalette } from "../../ui/palette.theme.ts"
import { drawHints, drawTitle, getPanel } from "../../ui/panel.view.ts"

import type { Difficulty } from "@arcade/core/games/sudoku"

type LobbyMode = "join" | "pending" | "waiting"

const state = {
	mode: "join" as LobbyMode,
	difficulty: "easy" as Difficulty,
	/** The code being typed on the join screen. */
	code: "",
	/** The code of the room this player created and waits in. */
	roomCode: "",
	/** What the player copied last on the waiting screen. */
	copied: "" as "" | "code" | "command",
	/** Whether the system clipboard took it, or only the terminal was asked to. */
	copiedVia: "system" as "system" | "terminal",
	pending: "",
	/** What the player tried last, so an error lands on the right screen. */
	lastAction: "create" as "create" | "join",
	error: "",
}

/** Asks the server for a new sudoku room and waits for it. */
export const createRoom = (difficulty: Difficulty) => {
	state.lastAction = "create"
	state.difficulty = difficulty
	state.mode = "pending"
	state.pending = `Opening a ${difficulty} room…`
	state.error = ""
	goTo("lobby")
	send({ type: "room/create", name: appStore.name, difficulty })
}

/** Opens the screen to type or paste a room code. */
export const openJoin = () => {
	state.mode = "join"
	state.code = ""
	state.error = ""
	goTo("lobby")
}

/** Joins the room with a complete code. */
export const joinRoom = (code: string) => {
	state.lastAction = "join"
	state.code = code
	state.mode = "pending"
	state.pending = `Joining ${code}…`
	state.error = ""
	goTo("lobby")
	send({ type: "room/join", name: appStore.name, code })
}

/** Shows an error where the player came from: the join screen, or the menu for a new room. */
const showError = (message: string) => {
	if (state.lastAction === "join") {
		state.mode = "join"
		state.error = message
		goTo("lobby")
		return
	}
	appStore.notice = message
	goTo("menu")
}

/** The server opened a room for this player. */
export const showWaiting = (code: string) => {
	if (state.mode !== "pending") {
		return
	}
	state.mode = "waiting"
	state.roomCode = code
	state.copied = ""
}

/** The server refused to create or join a room. */
export const showLobbyError = (message: string) => showError(message)

/** The connection closed while the player was in the lobby. */
export const showConnectionLost = (wasOpen: boolean) =>
	showError(wasOpen ? "Lost the connection to the server." : `Can't reach the server at ${serverUrl}. Is it running?`)

const leave = () => {
	if (state.mode === "pending" || state.mode === "waiting") {
		send({ type: "room/leave" })
	}
	goTo("menu")
}

/** Draws a code as letter slots, with the next empty slot lit when typing. */
const drawCode = (frame: Frame, x: number, y: number, code: string, palette: IPalette, typing: boolean) => {
	for (let i = 0; i < roomCodeLength; i++) {
		const letter = code[i] ?? (typing ? "_" : " ")
		const isNext = typing && i === code.length
		const bg = isNext ? palette.cursor : palette.overlay
		text(frame, x + i * 4, y, ` ${letter} `, { fg: code[i] ? palette.ink : palette.faint, bg, bold: true })
	}
}

const drawJoin = (frame: Frame, palette: IPalette) => {
	const panel = getPanel(frame, 8)
	drawTitle(frame, panel, palette, "join a game")
	text(frame, panel.x, panel.y + 2, "Room code", { fg: palette.muted })
	drawCode(frame, panel.x, panel.y + 4, state.code, palette, true)
	wrap(state.error, panel.columns).forEach((line, i) => {
		text(frame, panel.x, panel.y + 6 + i, line, { fg: palette.red })
	})
	drawHints(frame, palette, ["type or paste the code", "enter join", "esc back"])
}

const drawPending = (frame: Frame, palette: IPalette) => {
	const panel = getPanel(frame, 3)
	drawTitle(frame, panel, palette, "sudoku race")
	text(frame, panel.x, panel.y + 2, state.pending, { fg: palette.muted })
	drawHints(frame, palette, ["esc cancel"])
}

/** "Copied" when the system clipboard took it. The terminal never says whether it did. */
const drawCopied = (frame: Frame, x: number, y: number, palette: IPalette) => {
	if (state.copiedVia === "system") {
		text(frame, x, y, "Copied", { fg: palette.green })
	} else {
		text(frame, x, y, "Asked the terminal to copy", { fg: palette.muted })
	}
}

/** Copies with the system clipboard, or asks the terminal when that isn't there (over SSH). */
const copy = (frame: Frame, value: string, what: "code" | "command") => {
	state.copied = what
	if (copyToClipboard(value)) {
		state.copiedVia = "system"
		return
	}
	frame.copy(value)
	state.copiedVia = "terminal"
}

const drawWaiting = (frame: Frame, palette: IPalette) => {
	const panel = getPanel(frame, 13)
	drawTitle(frame, panel, palette, `sudoku race · ${state.difficulty}`)
	text(frame, panel.x, panel.y + 2, "Room code", { fg: palette.muted })
	drawCode(frame, panel.x, panel.y + 4, state.roomCode, palette, false)
	if (state.copied === "code") {
		drawCopied(frame, panel.x + roomCodeLength * 4 + 1, panel.y + 4, palette)
	}
	text(frame, panel.x, panel.y + 6, "Or the command to join it", { fg: palette.muted })
	const x = text(frame, panel.x, panel.y + 7, formatJoinCommand(state.roomCode), { fg: palette.ink, bold: true })
	if (state.copied === "command") {
		drawCopied(frame, x + 2, panel.y + 7, palette)
	}
	text(frame, panel.x, panel.y + 9, "Send either to your opponent.", { fg: palette.ink })
	text(frame, panel.x, panel.y + 10, "The race starts when they join.", { fg: palette.muted })
	text(frame, panel.x, panel.y + 12, "No arcade yet? They get it at arcade.bnm.st", { fg: palette.muted })
	drawHints(frame, palette, ["c copy the code", "j copy the command", "esc close the room"])
}

export const drawLobbyScreen = (frame: Frame) => {
	const palette = getPalette(frame.background)
	switch (state.mode) {
		case "join":
			return drawJoin(frame, palette)
		case "pending":
			return drawPending(frame, palette)
		case "waiting":
			return drawWaiting(frame, palette)
	}
}

const handleJoinKey = (key: Key) => {
	if (key.name === "enter") {
		if (isRoomCode(state.code)) {
			joinRoom(state.code)
		} else {
			state.error = `Room codes are ${roomCodeLength} letters, without I or O.`
		}
		return true
	}
	if (key.name === "escape") {
		goTo("menu")
		return true
	}
	if (key.name === "backspace") {
		state.code = state.code.slice(0, -1)
		state.error = ""
		return true
	}
	if (key.name === "paste") {
		state.code = parseRoomCode(key.text)
		state.error = ""
		if (isRoomCode(state.code)) {
			joinRoom(state.code)
		}
		return true
	}
	const letters = parseRoomCode(getTypedText(key))
	if (!letters) {
		return false
	}
	state.code = (state.code + letters).slice(0, roomCodeLength)
	state.error = ""
	return true
}

export const handleLobbyKey = (key: Key, frame: Frame) => {
	if (state.mode === "join") {
		return handleJoinKey(key)
	}
	if (key.name === "escape") {
		leave()
		return true
	}
	if (state.mode === "waiting" && key.text === "c") {
		copy(frame, state.roomCode, "code")
		return true
	}
	if (state.mode === "waiting" && key.text === "j") {
		copy(frame, formatJoinCommand(state.roomCode), "command")
		return true
	}
	return false
}
