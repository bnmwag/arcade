import { gridColumns, gridRows } from "./race-grid.layout.ts"

import type { Rect } from "tui"

/** Where everything sits on the race screen. */
export interface IRaceLayout {
	board: Rect
	header: Rect
	/** The row of digits under the board; the dots that count what's left sit one row lower. */
	tray: Rect
	opponent: Rect
}

/** Header, gap, board, gap, digits, dots, gap, opponent. */
const stackRows = gridRows + 7

/** The smallest window the race fits in: a column of margin on each side, the footer below. */
export const minimumSize = { columns: gridColumns + 2, rows: stackRows + 2 }

/** Centers the board with the header above it and the tray under it, or null when it doesn't fit. */
export const getRaceLayout = (screen: Rect): IRaceLayout | null => {
	if (screen.columns < minimumSize.columns || screen.rows < minimumSize.rows) {
		return null
	}
	const x = screen.x + Math.floor((screen.columns - gridColumns) / 2)
	const top = screen.y + Math.floor((screen.rows - 1 - stackRows) / 2)
	const board = { x, y: top + 2, columns: gridColumns, rows: gridRows }
	const trayY = board.y + gridRows + 1
	return {
		board,
		header: { x, y: top, columns: gridColumns, rows: 1 },
		tray: { x, y: trayY, columns: gridColumns, rows: 2 },
		opponent: { x, y: trayY + 3, columns: gridColumns, rows: 1 },
	}
}

/** Whether a screen position lies inside a rectangle. */
export const isInside = (rect: Rect, x: number, y: number) =>
	x >= rect.x && x < rect.x + rect.columns && y >= rect.y && y < rect.y + rect.rows
