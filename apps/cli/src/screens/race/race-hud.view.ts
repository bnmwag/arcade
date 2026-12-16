import { drawHelp, type Frame, text, truncate, widthOf } from "tui"

import { getCellLeft } from "./race-grid.layout.ts"
import { footerActions, getRaceHelp } from "./race.keymap.ts"
import { countClues, countLeft, type IRace } from "./race.model.ts"
import { raceStore } from "./race.store.ts"

import type { IPalette } from "../../ui/palette.theme.ts"
import type { IRaceLayout } from "./race.layout.ts"

/** Braille dots in reading order, so a count fills a 2 × 4 grid left to right, top to bottom. */
const brailleDots = [0x01, 0x08, 0x02, 0x10, 0x04, 0x20, 0x40, 0x80]

/** A duration as "mm:ss", or "h:mm:ss" from an hour on. */
export const formatTime = (milliseconds: number) => {
	const seconds = Math.floor(milliseconds / 1000)
	const minutes = Math.floor(seconds / 60)
	const pad = (n: number) => String(n).padStart(2, "0")
	if (minutes >= 60) {
		return `${Math.floor(minutes / 60)}:${pad(minutes % 60)}:${pad(seconds % 60)}`
	}
	return `${pad(minutes)}:${pad(seconds % 60)}`
}

/** The game's name and difficulty on the left, the clock on the right. */
export const drawHeader = (frame: Frame, race: IRace, layout: IRaceLayout, palette: IPalette) => {
	const { header } = layout
	let x = text(frame, header.x, header.y, "sudoku race", { fg: palette.blue, bold: true })
	text(frame, x, header.y, ` · ${race.difficulty}`, { fg: palette.muted })

	const time = formatTime((race.endedAt ?? performance.now()) - race.startedAt)
	x = header.x + header.columns - widthOf(time)
	text(frame, x, header.y, time, { fg: race.end?.result === "won" ? palette.green : palette.ink })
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
export const drawTray = (frame: Frame, race: IRace, layout: IRaceLayout, palette: IPalette) => {
	const focusDigit = race.values[raceStore.cursor] ?? 0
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
export const drawOpponent = (frame: Frame, race: IRace, layout: IRaceLayout, palette: IPalette) => {
	const { opponent } = layout
	const name = truncate(race.opponent, 10)
	const barX = opponent.x + widthOf(name) + 2
	text(frame, opponent.x, opponent.y, name, { fg: palette.ink, bold: true })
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

/** The most used keys, centered on the bottom row. */
export const drawFooter = (frame: Frame, palette: IPalette) => {
	const footer = { x: frame.rect.x, y: frame.rect.y + frame.rect.rows - 1, columns: frame.rect.columns, rows: 1 }
	const entries = getRaceHelp()
		.filter((entry) => footerActions.includes(entry.action))
		.map((entry) => ({ ...entry, keys: entry.keys.slice(0, 1) }))
	const line = entries.map((entry) => `${entry.keys.join(" / ")} ${entry.description}`).join(" · ")
	const width = Math.min(widthOf(line), footer.columns - 2)
	const x = footer.x + Math.max(1, (footer.columns - width) >> 1)
	drawHelp(frame, { ...footer, x, columns: width }, entries, { style: { fg: palette.faint } })
}
