import assert from "node:assert/strict"
import { test } from "node:test"

import { confettiDuration, createConfetti, getPiecePosition } from "../confetti.view.ts"

const screen = { x: 0, y: 0, columns: 100, rows: 40 }

test("confetti launches from the bottom corners and flies toward the middle", () => {
	const pieces = createConfetti(screen)
	for (const piece of pieces) {
		assert.equal(piece.y, 39)
		assert.ok(piece.x === 0 || piece.x === 99)
		assert.ok(piece.x === 0 ? piece.speedX > 0 : piece.speedX < 0)
	}
})

test("confetti rises into the upper half, then falls off the screen in time", () => {
	const pieces = createConfetti(screen)
	const highest = Math.min(...pieces.flatMap((piece) => [0.5, 0.8, 1, 1.3].map((t) => getPiecePosition(piece, t).y)))
	assert.ok(highest < 20, `highest point ${highest}`)
	for (const piece of pieces) {
		assert.ok(getPiecePosition(piece, confettiDuration).y > screen.rows, "every piece lands before the end")
	}
})
