import {
	center,
	createKeymap,
	Dialog,
	drawHelp,
	type Frame,
	inset,
	type Key,
	type KeyHelpEntry,
	Listbox,
	type ListboxItem,
	type Rect,
	text,
	truncate,
	widthOf,
} from "tui"

import { getColumn, getConflicts, getIndex, getRow, isComplete } from "@arcade/core/games/sudoku"
import type { ServerMessage } from "@arcade/core/protocol"

import { createConfetti, drawConfetti, type IConfettiPiece } from "../confetti.ts"
import { send } from "../connection.ts"
import { getPalette, type Hex, type IPalette } from "../palette.ts"
import {
	countClues,
	countLeft,
	createRace,
	type IRace,
	type IRaceEnd,
	isGiven,
	isRacing,
	redo,
	setValue,
	undo,
} from "../race.ts"
import { goTo } from "../store.ts"
import { getCellAt, getCellLeft, getGridLine, gridColumns, gridRows } from "./sudoku-grid.ts"

/** Where everything sits on the screen. */
interface ILayout {
	board: Rect
	header: Rect
	/** The row of digits under the board; the dots that count what's left sit one row lower. */
	tray: Rect
	opponent: Rect
}

interface IGlyph {
	char: string
	fg?: Hex
	bold?: boolean
}

/** Braille dots in reading order, so a count fills a 2 × 4 grid left to right, top to bottom. */
const brailleDots = [0x01, 0x08, 0x02, 0x10, 0x04, 0x20, 0x40, 0x80]

const blank: IGlyph = { char: " " }

const state = {
	race: null as IRace | null,
	cursor: 40,
	menuOpen: false,
	menuHighlight: "resume",
	resultHighlight: "rematch",
	keysOpen: false,
	/** Confetti for a win: null when there is none, empty until the next frame launches it. */
	confetti: null as IConfettiPiece[] | null,
	/** Frame time the confetti launched at. NaN until the next frame stamps it. */
	confettiAt: Number.NaN,
	layout: null as ILayout | null,
}

const canEdit = () => state.race !== null && isRacing(state.race)

const keymap = createKeymap([
	{ keys: ["up", "k"], action: "up" },
	{ keys: ["down", "j"], action: "down" },
	{ keys: ["left", "h"], action: "left" },
	{ keys: ["right", "l"], action: "right" },
	{ keys: "shift+up", action: "box-up" },
	{ keys: "shift+down", action: "box-down" },
	{ keys: "shift+left", action: "box-left" },
	{ keys: "shift+right", action: "box-right" },
	{ keys: ["w", "tab"], action: "next-empty", description: "next empty" },
	{ keys: ["b", "shift+tab"], action: "previous-empty", description: "previous empty" },
	...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => ({
		keys: String(digit),
		action: `place-${digit}`,
		when: canEdit,
	})),
	{ keys: ["backspace", "delete", "x", "0"], action: "erase", description: "erase", when: canEdit },
	{ keys: "u", action: "undo", description: "undo", when: canEdit },
	{ keys: "ctrl+r", action: "redo", description: "redo", when: canEdit },
	{ keys: "escape", action: "menu", description: "menu" },
	{ keys: ["?", "shift+?"], action: "keys", description: "keys" },
])

const keyLabels: Record<string, string | null> = {
	up: "↑",
	down: "↓",
	left: "←",
	right: "→",
	escape: "esc",
	backspace: "⌫",
	delete: "del",
	"shift+tab": "⇧tab",
	"shift+?": null,
}

/** Shortcut names as they read in help: arrows as arrows, duplicates and aliases left out. */
const formatKeys = (keys: readonly string[]) => {
	const labels = keys
		.map((key) => (key in keyLabels ? keyLabels[key] : key))
		.filter((label): label is string => Boolean(label))
	return [...new Set(labels)]
}

/** Every help entry that applies right now, grouped entries first. */
const getHelp = (): KeyHelpEntry[] => {
	const grouped: KeyHelpEntry[] = [
		{ action: "move", keys: ["←↑↓→", "hjkl"], description: "move" },
		{ action: "jump", keys: ["⇧ arrows"], description: "jump a box" },
	]
	if (canEdit()) {
		grouped.push({ action: "place", keys: ["1-9"], description: "place" })
	}
	return [...grouped, ...keymap.help()].map((entry) => ({ ...entry, keys: formatKeys(entry.keys) }))
}

const footerActions = ["place", "erase", "undo", "keys", "menu"]

/** Centers the board with the header above it and the tray under it, or null when it doesn't fit. */
const getLayout = (screen: Rect): ILayout | null => {
	// Header, gap, board, gap, digits, dots, gap, opponent.
	const stack = gridRows + 7
	if (gridColumns + 2 > screen.columns || stack + 2 > screen.rows) {
		return null
	}
	const x = screen.x + Math.floor((screen.columns - gridColumns) / 2)
	const top = screen.y + Math.floor((screen.rows - 1 - stack) / 2)
	const board = { x, y: top + 2, columns: gridColumns, rows: gridRows }
	const trayY = board.y + gridRows + 1
	return {
		board,
		header: { x, y: top, columns: gridColumns, rows: 1 },
		tray: { x, y: trayY, columns: gridColumns, rows: 2 },
		opponent: { x, y: trayY + 3, columns: gridColumns, rows: 1 },
	}
}

const contains = (rect: Rect, x: number, y: number) =>
	x >= rect.x && x < rect.x + rect.columns && y >= rect.y && y < rect.y + rect.rows

const formatTime = (milliseconds: number) => {
	const seconds = Math.floor(milliseconds / 1000)
	const minutes = Math.floor(seconds / 60)
	const pad = (n: number) => String(n).padStart(2, "0")
	if (minutes >= 60) {
		return `${Math.floor(minutes / 60)}:${pad(minutes % 60)}:${pad(seconds % 60)}`
	}
	return `${pad(minutes)}:${pad(seconds % 60)}`
}

/** Whether the race clock still ticks, so the app knows to redraw it. */
export const isRaceClockRunning = () => state.race !== null && state.race.endedAt === null

const moveCursor = (index: number) => {
	state.cursor = index
}

/** Moves by rows and columns, wrapping at the edges. */
const moveBy = (rows: number, columns: number) => {
	const row = (getRow(state.cursor) + rows + 9) % 9
	const column = (getColumn(state.cursor) + columns + 9) % 9
	moveCursor(getIndex(row, column))
}

/** Moves to the next empty cell in reading order, forward or back, wrapping around. */
const moveToEmpty = (direction: 1 | -1) => {
	const values = state.race?.values ?? []
	for (let step = 1; step < 81; step++) {
		const index = (state.cursor + step * direction + 81) % 81
		if (values[index] === 0) {
			moveCursor(index)
			return
		}
	}
}

/** Tells the server about the board after a change, and stops the clock once it's complete. */
const commitBoard = (race: IRace) => {
	send({ type: "sudoku/board", values: race.values.slice() })
	if (isComplete(race.values) && race.endedAt === null) {
		race.endedAt = performance.now()
	}
}

const place = (race: IRace, digit: number) => {
	if (setValue(race, state.cursor, digit)) {
		commitBoard(race)
	}
}

/** Starts a race, or a rematch, from the server's start message. */
export const startRace = (message: Extract<ServerMessage, { type: "sudoku/start" }>) => {
	state.race = createRace(message, performance.now())
	state.confetti = null
	state.menuOpen = false
	state.keysOpen = false
	state.resultHighlight = "rematch"
	moveCursor(40)
	goTo("race")
}

/** The opponent's count of correct cells changed. */
export const setOpponentProgress = (correct: number) => {
	if (state.race) {
		state.race.opponentCorrect = correct
	}
}

/** The server ended the race. */
export const endRace = (end: IRaceEnd) => {
	const { race } = state
	if (!race) {
		return
	}
	race.end = end
	race.endedAt ??= performance.now()
	race.opponentLeft = end.reason === "left"
	state.menuOpen = false
	state.keysOpen = false
	state.resultHighlight = race.opponentLeft ? "back" : "rematch"
	if (end.result === "won") {
		state.confetti = []
		state.confettiAt = Number.NaN
	}
}

/** The opponent asked for a rematch. */
export const offerRematch = () => {
	if (state.race && state.race.rematch === "none") {
		state.race.rematch = "offered"
	}
}

/** The opponent left after the race ended. */
export const markOpponentLeft = () => {
	if (state.race) {
		state.race.opponentLeft = true
		state.resultHighlight = "back"
	}
}

/** The connection to the server closed during the race. */
export const markDisconnected = () => {
	if (state.race) {
		state.race.disconnected = true
		state.race.endedAt ??= performance.now()
		state.menuOpen = false
		state.keysOpen = false
		state.resultHighlight = "back"
	}
}

/** Leaves the room and goes back to the game list. Mid-race, that hands the opponent the win. */
const leaveRace = () => {
	if (state.race && !state.race.disconnected) {
		send({ type: "room/leave" })
	}
	state.race = null
	state.menuOpen = false
	goTo("menu")
}

const runAction = (race: IRace, action: string) => {
	if (action.startsWith("place-")) {
		place(race, Number(action.slice(6)))
		return
	}
	switch (action) {
		case "up":
			return moveBy(-1, 0)
		case "down":
			return moveBy(1, 0)
		case "left":
			return moveBy(0, -1)
		case "right":
			return moveBy(0, 1)
		case "box-up":
			return moveBy(-3, 0)
		case "box-down":
			return moveBy(3, 0)
		case "box-left":
			return moveBy(0, -3)
		case "box-right":
			return moveBy(0, 3)
		case "next-empty":
			return moveToEmpty(1)
		case "previous-empty":
			return moveToEmpty(-1)
		case "erase":
			if (setValue(race, state.cursor, 0)) {
				commitBoard(race)
			}
			return
		case "undo":
		case "redo": {
			const index = action === "undo" ? undo(race) : redo(race)
			if (index >= 0) {
				moveCursor(index)
				commitBoard(race)
			}
			return
		}
		case "menu":
			state.menuOpen = true
			state.menuHighlight = "resume"
			return
		case "keys":
			state.keysOpen = true
			return
	}
}

const drawHeader = (frame: Frame, race: IRace, layout: ILayout, palette: IPalette) => {
	const { header } = layout
	let x = text(frame, header.x, header.y, "sudoku race", { fg: palette.blue, bold: true })
	text(frame, x, header.y, ` · ${race.difficulty}`, { fg: palette.muted })

	const elapsed = (race.endedAt ?? performance.now()) - race.startedAt
	const time = formatTime(elapsed)
	x = header.x + header.columns - widthOf(time)
	text(frame, x, header.y, time, { fg: race.end?.result === "won" ? palette.green : palette.ink })
}

/** What one character of a cell shows: its digit in the middle, blank otherwise. */
const getGlyph = (race: IRace, index: number, offsetX: number, palette: IPalette, conflicts: readonly boolean[]): IGlyph => {
	const value = race.values[index] ?? 0
	if (offsetX % 4 !== 2 || value === 0) {
		return blank
	}
	const fg = conflicts[index] ? palette.red : isGiven(race, index) ? palette.ink : palette.blue
	return { char: String(value), fg, bold: true }
}

const drawBoard = (frame: Frame, race: IRace, board: Rect, palette: IPalette) => {
	const conflicts = getConflicts(race.values)
	const focusDigit = race.values[state.cursor] ?? 0

	for (let offsetY = 0; offsetY < board.rows; offsetY++) {
		for (let offsetX = 0; offsetX < board.columns; offsetX++) {
			const x = board.x + offsetX
			const y = board.y + offsetY
			const line = getGridLine(offsetX, offsetY)
			if (line) {
				text(frame, x, y, line.char, { fg: line.heavy ? palette.lineStrong : palette.line })
				continue
			}
			const index = getCellAt(offsetX, offsetY)
			const glyph = getGlyph(race, index, offsetX, palette, conflicts)
			const isSame = focusDigit !== 0 && race.values[index] === focusDigit
			const bg = index === state.cursor ? palette.cursor : isSame ? palette.same : undefined
			text(frame, x, y, glyph.char, { fg: glyph.fg, bold: glyph.bold, bg })
		}
	}
}

/** A braille character with up to 8 dots lit: how many of a digit are left. */
const getDotsGlyph = (count: number) => {
	let bits = 0
	for (const dot of brailleDots.slice(0, Math.min(8, count))) {
		bits |= dot
	}
	return bits === 0 ? " " : String.fromCodePoint(0x2800 + bits)
}

/** The digits under the board, each with dots for how many are left. Finished ones fade. */
const drawTray = (frame: Frame, race: IRace, layout: ILayout, palette: IPalette) => {
	const focusDigit = race.values[state.cursor] ?? 0
	for (let digit = 1; digit <= 9; digit++) {
		const x = getCellLeft(layout.board, digit - 1) + 1
		const left = countLeft(race, digit)
		const focused = digit === focusDigit
		const fg = left === 0 ? palette.faint : focused ? palette.ink : palette.muted
		text(frame, x, layout.tray.y, String(digit), { fg, bold: focused })
		text(frame, x, layout.tray.y + 1, getDotsGlyph(left), { fg: focused ? palette.blue : palette.faint })
	}
}

/** The opponent's name and a bar of how much of the puzzle they have right. */
const drawOpponent = (frame: Frame, race: IRace, layout: ILayout, palette: IPalette) => {
	const { opponent } = layout
	const name = truncate(race.opponent, 10)
	const x = opponent.x
	const barX = x + widthOf(name) + 2
	text(frame, x, opponent.y, name, { fg: palette.ink, bold: true })
	if (race.opponentLeft) {
		text(frame, barX, opponent.y, "left the room", { fg: palette.muted })
		return
	}
	const clues = countClues(race)
	const share = Math.max(0, Math.min(1, (race.opponentCorrect - clues) / Math.max(1, 81 - clues)))
	const percent = `${Math.round(share * 100)}%`
	const barWidth = Math.max(4, opponent.x + opponent.columns - barX - widthOf(percent) - 2)
	const filled = Math.round(barWidth * share)
	text(frame, barX, opponent.y, "━".repeat(filled), { fg: palette.blue })
	text(frame, barX + filled, opponent.y, "─".repeat(barWidth - filled), { fg: palette.grid })
	text(frame, barX + barWidth + 2, opponent.y, percent, { fg: palette.muted })
}

const drawFooter = (frame: Frame, palette: IPalette) => {
	const footer = { x: frame.rect.x, y: frame.rect.y + frame.rect.rows - 1, columns: frame.rect.columns, rows: 1 }
	const entries = getHelp()
		.filter((entry) => footerActions.includes(entry.action))
		.map((entry) => ({ ...entry, keys: entry.keys.slice(0, 1) }))
	const line = entries.map((entry) => `${entry.keys.join(" / ")} ${entry.description}`).join(" · ")
	const width = Math.min(widthOf(line), footer.columns - 2)
	const x = footer.x + Math.max(1, (footer.columns - width) >> 1)
	drawHelp(frame, { ...footer, x, columns: width }, entries, { style: { fg: palette.faint } })
}

const getDialogTheme = (palette: IPalette) => ({
	border: { fg: palette.grid },
	heading: { fg: palette.ink, bold: true },
})

const getListTheme = (palette: IPalette) => ({
	highlight: { fg: palette.ink, bg: palette.cursor, bold: true, inverse: false },
})

const drawMenu = (frame: Frame, palette: IPalette) => {
	const items: ListboxItem[] = [
		{ value: "resume", label: "Resume" },
		{ value: "leave", label: "Leave the race (you lose)" },
	]
	const box = center(frame.rect, 34, items.length + 4)
	const surface = { bg: palette.overlay }

	Dialog.Root(
		frame,
		{
			id: "menu",
			label: "Menu",
			open: state.menuOpen,
			title: "menu",
			style: surface,
			theme: getDialogTheme(palette),
			onOpenChange: (open) => {
				if (!open) {
					state.menuOpen = false
				}
			},
		},
		(root) =>
			Dialog.Content(root, box, (content) => {
				Listbox.Root(
					frame,
					{
						id: "menu-items",
						label: "Menu items",
						items,
						highlighted: state.menuHighlight,
						style: surface,
						theme: getListTheme(palette),
						onHighlight: (value) => {
							state.menuHighlight = value
						},
						onValueChange: (value) => {
							state.menuOpen = false
							if (value === "leave") {
								leaveRace()
							}
						},
					},
					(listbox) => Listbox.Content(listbox, inset(content.rect, [1, 1])),
				)
			}),
	)
}

/** The result's title and the lines under it. */
const getResultText = (race: IRace) => {
	if (race.disconnected) {
		return { title: "connection lost", lines: ["The server went away mid-race."] }
	}
	const { end, opponent } = race
	if (!end) {
		return { title: "", lines: [] }
	}
	const lines: string[] = []
	if (end.reason === "left") {
		lines.push(`${opponent} left the race.`)
	} else if (end.result === "won") {
		lines.push(`Solved in ${formatTime(end.time)}.`)
	} else {
		lines.push(`${opponent} solved it in ${formatTime(end.time)}.`)
	}
	if (race.opponentLeft && end.reason !== "left") {
		lines.push(`${opponent} left the room.`)
	} else if (race.rematch === "asked") {
		lines.push(`Waiting for ${opponent}…`)
	} else if (race.rematch === "offered") {
		lines.push(`${opponent} wants a rematch.`)
	}
	return { title: end.result === "won" ? "you won" : "you lost", lines }
}

const getResultItems = (race: IRace): ListboxItem[] => {
	const items: ListboxItem[] = []
	if (!race.disconnected && !race.opponentLeft && race.rematch !== "asked") {
		items.push({ value: "rematch", label: race.rematch === "offered" ? "Accept the rematch" : "Rematch" })
	}
	items.push({ value: "back", label: "Back to the menu" })
	return items
}

const drawResult = (frame: Frame, race: IRace, palette: IPalette) => {
	const { title, lines } = getResultText(race)
	const items = getResultItems(race)
	if (!items.some((item) => item.value === state.resultHighlight)) {
		state.resultHighlight = items[0]?.value ?? "back"
	}
	const box = center(frame.rect, 38, lines.length + items.length + 5)
	const surface = { bg: palette.overlay }
	const open = Boolean(race.end) || race.disconnected

	Dialog.Root(
		frame,
		{
			id: "result",
			label: "Result",
			open,
			title,
			style: surface,
			theme: getDialogTheme(palette),
			// The result stays until the player picks what's next.
			onOpenChange: () => {},
		},
		(root) =>
			Dialog.Content(root, box, (content) => {
				const inner = inset(content.rect, [1, 1])
				lines.forEach((line, i) => {
					text(frame, inner.x + 1, inner.y + i, truncate(line, inner.columns - 2), { ...surface, fg: palette.muted })
				})
				const list = { ...inner, y: inner.y + lines.length + 1, rows: items.length }
				Listbox.Root(
					frame,
					{
						id: "result-items",
						label: "What next",
						items,
						highlighted: state.resultHighlight,
						style: surface,
						theme: getListTheme(palette),
						onHighlight: (value) => {
							state.resultHighlight = value
						},
						onValueChange: (value) => {
							if (value === "rematch") {
								race.rematch = "asked"
								send({ type: "rematch" })
							} else {
								leaveRace()
							}
						},
					},
					(listbox) => Listbox.Content(listbox, list),
				)
			}),
	)
}

const drawKeys = (frame: Frame, palette: IPalette) => {
	const entries = getHelp()
	const labels = entries.map((entry) => entry.keys.join("  "))
	const keyWidth = Math.max(...labels.map((label) => widthOf(label)))
	const descriptionWidth = Math.max(...entries.map((entry) => widthOf(entry.description)))
	const box = center(frame.rect, keyWidth + descriptionWidth + 9, entries.length + 4)
	const surface = { bg: palette.overlay }

	Dialog.Root(
		frame,
		{
			id: "keys",
			label: "Keys",
			open: state.keysOpen,
			title: "keys",
			style: surface,
			theme: getDialogTheme(palette),
			keys: (key) => {
				if (key.text === "?" || key.text === "q") {
					state.keysOpen = false
					return true
				}
				return false
			},
			onOpenChange: (open) => {
				if (!open) {
					state.keysOpen = false
				}
			},
		},
		(root) =>
			Dialog.Content(root, box, (content) => {
				const inner = inset(content.rect, [1, 3])
				entries.forEach((entry, i) => {
					const y = inner.y + i
					text(frame, inner.x, y, labels[i] ?? "", { ...surface, fg: palette.ink, bold: true })
					text(frame, inner.x + keyWidth + 3, y, entry.description, { ...surface, fg: palette.muted })
				})
			}),
	)
}

/** A click on a cell moves there; a click on a digit under the board places it. */
const handleMouse = (race: IRace, key: Key) => {
	const { layout } = state
	const mouse = key.mouse
	if (!layout || !mouse || mouse.action !== "press" || mouse.button !== "left") {
		return false
	}
	const { board, tray } = layout
	if (contains(board, mouse.x, mouse.y)) {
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
			place(race, digit)
			return true
		}
	}
	return false
}

/** Fires the win confetti on its first frame, and keeps asking for frames while it flies. */
const drawWinConfetti = (frame: Frame) => {
	if (!state.confetti) {
		return
	}
	if (Number.isNaN(state.confettiAt)) {
		state.confettiAt = frame.time
		state.confetti = createConfetti(frame.rect)
	}
	if (drawConfetti(frame, state.confetti, (frame.time - state.confettiAt) / 1000)) {
		frame.animate()
	} else {
		state.confetti = null
	}
}

export const drawRaceScreen = (frame: Frame) => {
	const { race } = state
	const palette = getPalette(frame.background)
	if (!race) {
		return
	}
	const layout = getLayout(frame.rect)
	state.layout = layout

	if (!layout) {
		const message = `Make the window at least ${gridColumns + 2} × ${gridRows + 10}`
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
	drawMenu(frame, palette)
	drawKeys(frame, palette)
	drawResult(frame, race, palette)
}

/** Keys and clicks no dialog took. Returns whether one was handled. */
export const handleRaceKey = (key: Key) => {
	const { race } = state
	if (!race) {
		return false
	}
	if (key.name === "mouse") {
		return handleMouse(race, key)
	}
	const action = keymap.handle(key)
	if (action === null) {
		return false
	}
	runAction(race, action)
	return true
}

