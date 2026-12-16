import assert from "node:assert/strict"
import { test } from "node:test"

import {
	countCorrect,
	countSolutions,
	createPuzzle,
	difficulties,
	getConflicts,
	isBoardOf,
	isComplete,
} from "../sudoku.engine.ts"

/** A seeded random source, so failures can be replayed. */
const createRandom = (seed: number) => {
	let value = seed
	return () => {
		value = (value * 1664525 + 1013904223) % 2 ** 32
		return value / 2 ** 32
	}
}

test("every difficulty makes a puzzle with exactly one solution", () => {
	for (const difficulty of difficulties) {
		for (let seed = 1; seed <= 5; seed++) {
			const { givens, solution } = createPuzzle(difficulty, createRandom(seed))
			assert.equal(countSolutions(givens, 2), 1, `${difficulty} seed ${seed}`)
			assert.ok(givens.every((value, i) => value === 0 || value === solution[i]))
			assert.ok(getConflicts(solution).every((conflict) => !conflict))
		}
	}
})

test("harder puzzles keep fewer clues", () => {
	const clues = difficulties.map((difficulty) => {
		const { givens } = createPuzzle(difficulty, createRandom(7))
		return givens.filter((value) => value !== 0).length
	})
	assert.deepEqual(clues, clues.toSorted((a, b) => b - a))
})

test("a board must keep the clues and hold only digits", () => {
	const { givens, solution } = createPuzzle("easy", createRandom(3))
	assert.ok(isBoardOf(givens, givens))
	assert.ok(isBoardOf(solution, givens))

	const clue = givens.findIndex((value) => value !== 0)
	const changed = givens.slice()
	changed[clue] = ((givens[clue] ?? 0) % 9) + 1
	assert.equal(isBoardOf(changed, givens), false)

	const empty = givens.indexOf(0)
	const outOfRange = givens.slice()
	outOfRange[empty] = 10
	assert.equal(isBoardOf(outOfRange, givens), false)
	assert.equal(isBoardOf(givens.slice(1), givens), false)
	assert.equal(isBoardOf([...givens.slice(0, 80), "5"], givens), false)
})

test("progress counts correct cells and completion needs a full, clean board", () => {
	const { givens, solution } = createPuzzle("medium", createRandom(11))
	const clues = givens.filter((value) => value !== 0).length
	assert.equal(countCorrect(givens, solution), clues)
	assert.equal(countCorrect(solution, solution), 81)
	assert.equal(isComplete(givens), false)
	assert.ok(isComplete(solution))

	const broken = solution.slice()
	const empty = givens.indexOf(0)
	broken[empty] = ((solution[empty] ?? 0) % 9) + 1
	assert.equal(isComplete(broken), false)
})
