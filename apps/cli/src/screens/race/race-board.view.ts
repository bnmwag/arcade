import { type Frame, type Rect, text } from "tui"

import { getConflicts } from "@arcade/core/games/sudoku"

import { getCellAt, getGridLine } from "./race-grid.layout.ts"
import { type IRace, isGiven } from "./race.model.ts"
import { raceStore } from "./race.store.ts"

import type { Hex, IPalette } from "../../ui/palette.theme.ts"

interface IGlyph {
	char: string
	fg?: Hex
	bold?: boolean
}

const blank: IGlyph = { char: " " }

/** What one character of a cell shows: its digit in the middle, blank otherwise. */
const getGlyph = (race: IRace, index: number, offsetX: number, palette: IPalette, conflicts: readonly boolean[]): IGlyph => {
	const value = race.values[index] ?? 0
	if (offsetX % 4 !== 2 || value === 0) {
		return blank
	}
	const fg = conflicts[index] ? palette.red : isGiven(race, index) ? palette.ink : palette.blue
	return { char: String(value), fg, bold: true }
}

/**
 * Draws the grid and its digits. Clues are plain, the player's digits blue, clashing ones red.
 * The cursor's cell and every cell with the same digit get a fill.
 */
export const drawBoard = (frame: Frame, race: IRace, board: Rect, palette: IPalette) => {
	const conflicts = getConflicts(race.values)
	const focusDigit = race.values[raceStore.cursor] ?? 0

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
			const bg = index === raceStore.cursor ? palette.cursor : isSame ? palette.same : undefined
			text(frame, x, y, glyph.char, { fg: glyph.fg, bold: glyph.bold, bg })
		}
	}
}
