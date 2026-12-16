import assert from "node:assert/strict"
import { test } from "node:test"

import { getCellAt, getGridLine, gridColumns, gridRows } from "../race-grid.layout.ts"

/** One row of the grid as text, with cells left blank. */
const getRowText = (offsetY: number) =>
	Array.from({ length: gridColumns }, (_, offsetX) => getGridLine(offsetX, offsetY)?.char ?? " ").join("")

test("the grid draws thin lines between cells and heavy ones between boxes", () => {
	assert.equal(getRowText(0), "┏━━━┯━━━┯━━━┳━━━┯━━━┯━━━┳━━━┯━━━┯━━━┓")
	assert.equal(getRowText(1), "┃   │   │   ┃   │   │   ┃   │   │   ┃")
	assert.equal(getRowText(2), "┠───┼───┼───╂───┼───┼───╂───┼───┼───┨")
	assert.equal(getRowText(6), "┣━━━┿━━━┿━━━╋━━━┿━━━┿━━━╋━━━┿━━━┿━━━┫")
	assert.equal(getRowText(gridRows - 1), "┗━━━┷━━━┷━━━┻━━━┷━━━┷━━━┻━━━┷━━━┷━━━┛")
})

test("positions map to cells, and lines to no cell", () => {
	assert.equal(getCellAt(1, 1), 0)
	assert.equal(getCellAt(3, 1), 0)
	assert.equal(getCellAt(4, 1), -1)
	assert.equal(getCellAt(35, 17), 80)
})
