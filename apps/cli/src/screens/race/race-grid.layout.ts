import { getIndex } from "@arcade/core/games/sudoku"

import type { Rect } from "tui"

/**
 * The board as a newspaper grid: cells 3 characters wide and 1 row tall, thin lines between
 * cells and heavy lines between boxes. Every cell column takes 4 characters (line + cell) and
 * every row takes 2 rows (line + cell), plus the closing border.
 */
export const gridColumns = 9 * 4 + 1
export const gridRows = 9 * 2 + 1

/** One line character of the grid, and whether it belongs to a heavy line. */
export interface IGridLine {
	char: string
	heavy: boolean
}

/** Screen column of a cell's first character. */
export const getCellLeft = (grid: Rect, column: number) => grid.x + 1 + column * 4

/** Screen row of a cell. */
export const getCellTop = (grid: Rect, row: number) => grid.y + 1 + row * 2

const isLineColumn = (offsetX: number) => offsetX % 4 === 0
const isLineRow = (offsetY: number) => offsetY % 2 === 0
const isHeavyColumn = (offsetX: number) => (offsetX / 4) % 3 === 0
const isHeavyRow = (offsetY: number) => (offsetY / 2) % 3 === 0

/** The cell at a position inside the grid, or -1 on a line. */
export const getCellAt = (offsetX: number, offsetY: number) => {
	if (isLineColumn(offsetX) || isLineRow(offsetY) || offsetX >= gridColumns || offsetY >= gridRows) {
		return -1
	}
	return getIndex((offsetY - 1) / 2, Math.floor(offsetX / 4))
}

/** The character where a vertical and a horizontal line meet. */
const getJunction = (offsetX: number, offsetY: number) => {
	const top = offsetY === 0
	const bottom = offsetY === gridRows - 1
	const left = offsetX === 0
	const right = offsetX === gridColumns - 1
	const verticalHeavy = isHeavyColumn(offsetX)
	const horizontalHeavy = isHeavyRow(offsetY)
	if (top) {
		return left ? "┏" : right ? "┓" : verticalHeavy ? "┳" : "┯"
	}
	if (bottom) {
		return left ? "┗" : right ? "┛" : verticalHeavy ? "┻" : "┷"
	}
	if (left) {
		return horizontalHeavy ? "┣" : "┠"
	}
	if (right) {
		return horizontalHeavy ? "┫" : "┨"
	}
	if (verticalHeavy) {
		return horizontalHeavy ? "╋" : "╂"
	}
	return horizontalHeavy ? "┿" : "┼"
}

/** The line character at a position inside the grid, or null inside a cell. */
export const getGridLine = (offsetX: number, offsetY: number): IGridLine | null => {
	const onColumn = isLineColumn(offsetX)
	const onRow = isLineRow(offsetY)
	if (onColumn && onRow) {
		return { char: getJunction(offsetX, offsetY), heavy: isHeavyColumn(offsetX) || isHeavyRow(offsetY) }
	}
	if (onColumn) {
		const heavy = isHeavyColumn(offsetX)
		return { char: heavy ? "┃" : "│", heavy }
	}
	if (onRow) {
		const heavy = isHeavyRow(offsetY)
		return { char: heavy ? "━" : "─", heavy }
	}
	return null
}

