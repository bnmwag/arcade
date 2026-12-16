import { center, type Frame, type Key, text, widthOf } from "tui"

import { createConfetti, drawConfetti } from "../../ui/confetti.view.ts"
import { getPalette } from "../../ui/palette.theme.ts"
import { drawBoard } from "./race-board.view.ts"
import { drawKeysDialog, drawMenuDialog, drawResultDialog } from "./race-dialogs.view.ts"
import { getCellAt } from "./race-grid.layout.ts"
import { drawFooter, drawHeader, drawOpponent, drawTray } from "./race-hud.view.ts"
import {
	moveCursor,
	moveCursorBy,
	moveCursorToEmpty,
	placeDigit,
	stepHistory,
} from "./race.actions.ts"
import { raceKeymap } from "./race.keymap.ts"
import { getRaceLayout, isInside, minimumSize } from "./race.layout.ts"
import { canEdit, raceStore } from "./race.store.ts"

import type { IRace } from "./race.model.ts"

/** Moves the cursor for the arrow keys and their jumps, by rows and columns. */
const moves: Record<string, [number, number]> = {
	up: [-1, 0],
	down: [1, 0],
	left: [0, -1],
	right: [0, 1],
	"box-up": [-3, 0],
	"box-down": [3, 0],
	"box-left": [0, -3],
	"box-right": [0, 3],
}

/** Does what a keymap action asks for. */
const runKeyAction = (race: IRace, action: string) => {
	const move = moves[action]
	if (move) {
		moveCursorBy(move[0], move[1])
		return
	}
	if (action.startsWith("place-")) {
		placeDigit(race, Number(action.slice(6)))
		return
	}
	switch (action) {
		case "next-empty":
			return moveCursorToEmpty(1)
		case "previous-empty":
			return moveCursorToEmpty(-1)
		case "erase":
			return placeDigit(race, 0)
		case "undo":
		case "redo":
			return stepHistory(race, action)
		case "menu":
			raceStore.menuOpen = true
			raceStore.menuHighlight = "resume"
			return
		case "keys":
			raceStore.keysOpen = true
			return
	}
}

/** A click on a cell moves there; a click on a digit under the board places it. */
const handleMouse = (race: IRace, key: Key) => {
	const { layout } = raceStore
	const mouse = key.mouse
	if (!layout || !mouse || mouse.action !== "press" || mouse.button !== "left") {
		return false
	}
	const { board, tray } = layout
	if (isInside(board, mouse.x, mouse.y)) {
		const index = getCellAt(mouse.x - board.x, mouse.y - board.y)
		if (index >= 0) {
			moveCursor(index)
			return true
		}
		return false
	}
	if ((mouse.y === tray.y || mouse.y === tray.y + 1) && canEdit()) {
		const digit = Math.floor((mouse.x - board.x) / 4) + 1
		if (digit >= 1 && digit <= 9) {
			placeDigit(race, digit)
			return true
		}
	}
	return false
}

/** Fires the win confetti on its first frame, and keeps asking for frames while it flies. */
const drawWinConfetti = (frame: Frame) => {
	if (!raceStore.confetti) {
		return
	}
	if (Number.isNaN(raceStore.confettiAt)) {
		raceStore.confettiAt = frame.time
		raceStore.confetti = createConfetti(frame.rect)
	}
	if (drawConfetti(frame, raceStore.confetti, (frame.time - raceStore.confettiAt) / 1000)) {
		frame.animate()
	} else {
		raceStore.confetti = null
	}
}

export const drawRaceScreen = (frame: Frame) => {
	const { race } = raceStore
	if (!race) {
		return
	}
	const palette = getPalette(frame.background)
	const layout = getRaceLayout(frame.rect)
	raceStore.layout = layout

	if (!layout) {
		const message = `Make the window at least ${minimumSize.columns} × ${minimumSize.rows}`
		const box = center(frame.rect, Math.min(widthOf(message), frame.rect.columns), 1)
		text(frame, box.x, box.y, message, { fg: palette.muted })
		return
	}

	drawHeader(frame, race, layout, palette)
	drawBoard(frame, race, layout.board, palette)
	drawTray(frame, race, layout, palette)
	drawOpponent(frame, race, layout, palette)
	drawFooter(frame, palette)
	drawWinConfetti(frame)
	drawMenuDialog(frame, palette)
	drawKeysDialog(frame, palette)
	drawResultDialog(frame, race, palette)
}

/** Keys and clicks no dialog took. Returns whether one was handled. */
export const handleRaceKey = (key: Key) => {
	const { race } = raceStore
	if (!race) {
		return false
	}
	if (key.name === "mouse") {
		return handleMouse(race, key)
	}
	const action = raceKeymap.handle(key)
	if (action === null) {
		return false
	}
	runKeyAction(race, action)
	return true
}
