import { type Frame, type Key, text, truncate, wrap } from "tui"

import { type Difficulty, difficulties } from "@arcade/core/games/sudoku"
import { isRoomCode, parseRoomCode } from "@arcade/core/protocol"

import { drawHints, drawRight, getPanel } from "../chrome.ts"
import { games } from "../games.ts"
import { getPalette, type IPalette } from "../palette.ts"
import { store } from "../store.ts"
import { createRoom, joinRoom, openJoin } from "./lobby-screen.ts"
import { version } from "../version.ts"
import { openNameScreen } from "./name-screen.ts"
import { requestUpdate } from "./update-screen.ts"

/** Every row the highlight can land on: the games, then joining. */
const items = [...games.map((game) => game.id), "join"]

const joinDescription = "Got a code from a friend? You can also paste it anywhere here."

const state = {
	highlight: 0,
	difficulty: 0,
}

const getDifficulty = (): Difficulty => difficulties[state.difficulty] ?? "easy"

const getHighlighted = () => items[state.highlight] ?? ""

const moveHighlight = (step: number) => {
	state.highlight = (state.highlight + step + items.length) % items.length
}

/** One full-width row, lit when it has the highlight. Returns its background. */
const drawRow = (frame: Frame, x: number, y: number, columns: number, highlighted: boolean, palette: IPalette) => {
	const bg = highlighted ? palette.cursor : undefined
	if (bg) {
		text(frame, x, y, " ".repeat(columns), { bg })
	}
	return bg
}

export const drawMenuScreen = (frame: Frame) => {
	const palette = getPalette(frame.background)
	const panel = getPanel(frame, games.length + 12)
	const titleEnd = text(frame, panel.x, panel.y, "arcade", { fg: palette.blue, bold: true })
	text(frame, titleEnd + 1, panel.y, version === "dev" ? "dev" : `v${version}`, { fg: palette.faint })
	drawRight(frame, panel, panel.y, store.name, palette.muted)

	text(frame, panel.x + 1, panel.y + 2, "New game", { fg: palette.muted })
	games.forEach((game, index) => {
		const y = panel.y + 3 + index
		const highlighted = getHighlighted() === game.id
		const bg = drawRow(frame, panel.x, y, panel.columns, highlighted, palette)
		const fg = game.available ? palette.ink : palette.faint
		text(frame, panel.x + 1, y, game.title, { fg, bg, bold: highlighted && game.available })

		let extra = "soon"
		if (game.id === "sudoku") {
			extra = highlighted ? `‹ ${getDifficulty()} ›` : getDifficulty()
		}
		const extraFg = !game.available ? palette.faint : highlighted ? palette.ink : palette.muted
		text(frame, panel.x + panel.columns - extra.length - 1, y, extra, { fg: extraFg, bg })
	})

	const joinY = panel.y + 4 + games.length
	const joinHighlighted = getHighlighted() === "join"
	const joinBg = drawRow(frame, panel.x, joinY, panel.columns, joinHighlighted, palette)
	text(frame, panel.x + 1, joinY, "Join with a code", { fg: palette.ink, bg: joinBg, bold: joinHighlighted })

	const game = games.find((entry) => entry.id === getHighlighted())
	const description = game?.description ?? joinDescription
	text(frame, panel.x + 1, joinY + 2, truncate(description, panel.columns - 1), { fg: palette.muted })
	if (store.notice) {
		wrap(store.notice, panel.columns - 1).forEach((line, i) => {
			text(frame, panel.x + 1, joinY + 4 + i, line, { fg: palette.red })
		})
	} else if (store.latestVersion) {
		text(frame, panel.x + 1, joinY + 4, `v${store.latestVersion} is out. Press u to update.`, { fg: palette.blue })
	}

	const hints = getHighlighted() === "sudoku" ? ["↑↓ move", "←→ difficulty", "enter start"] : ["↑↓ move", "enter select"]
	const update = store.latestVersion ? ["u update"] : []
	drawHints(frame, palette, [...hints, ...update, "n rename", "q quit"])
}

const select = () => {
	const highlighted = getHighlighted()
	if (highlighted === "join") {
		openJoin()
		return
	}
	if (highlighted === "sudoku") {
		createRoom(getDifficulty())
	}
}

export const handleMenuKey = (key: Key) => {
	store.notice = ""
	if (key.name === "paste") {
		const code = parseRoomCode(key.text)
		if (isRoomCode(code)) {
			joinRoom(code)
		} else {
			store.notice = "That paste doesn't look like a room code."
		}
		return true
	}
	if (key.name === "up" || key.text === "k") {
		moveHighlight(-1)
		return true
	}
	if (key.name === "down" || key.text === "j") {
		moveHighlight(1)
		return true
	}
	if (getHighlighted() === "sudoku" && (key.name === "left" || key.name === "right")) {
		const step = key.name === "left" ? -1 : 1
		state.difficulty = Math.min(difficulties.length - 1, Math.max(0, state.difficulty + step))
		return true
	}
	if (key.name === "enter") {
		select()
		return true
	}
	if (key.text === "n") {
		openNameScreen()
		return true
	}
	if (key.text === "u" && store.latestVersion) {
		return requestUpdate()
	}
	if (key.text === "q") {
		store.app.stop()
		return true
	}
	return false
}
