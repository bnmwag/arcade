import assert from "node:assert/strict"
import { test } from "node:test"

import { createPuzzle } from "@arcade/core/games/sudoku"

import { countClues, countLeft, createRace, isRacing, redo, setValue, undo } from "../race.model.ts"

const createTestRace = () => {
	const { givens, solution } = createPuzzle("easy")
	const race = createRace({ code: "ABCD", difficulty: "easy", opponent: "anna", givens }, 0)
	return { race, solution }
}

test("a new race starts from the clues, with the opponent at the clue count", () => {
	const { race } = createTestRace()
	assert.deepEqual(race.values, race.givens)
	assert.equal(race.opponentCorrect, countClues(race))
	assert.ok(isRacing(race))
})

test("undo and redo step through placed digits", () => {
	const { race, solution } = createTestRace()
	const empty = race.values.indexOf(0)
	const digit = solution[empty] ?? 1
	setValue(race, empty, digit)
	assert.equal(race.values[empty], digit)
	assert.equal(undo(race), empty)
	assert.equal(race.values[empty], 0)
	assert.equal(redo(race), empty)
	assert.equal(race.values[empty], digit)
	assert.equal(redo(race), -1)
})

test("clues can't be changed and the same digit twice erases", () => {
	const { race } = createTestRace()
	const clue = race.givens.findIndex((value) => value !== 0)
	assert.equal(setValue(race, clue, 0), false)
	const empty = race.values.indexOf(0)
	setValue(race, empty, 5)
	setValue(race, empty, 5)
	assert.equal(race.values[empty], 0)
	assert.equal(setValue(race, empty, 0), false)
})

test("digits left count down as they're placed", () => {
	const { race, solution } = createTestRace()
	const empty = race.values.indexOf(0)
	const digit = solution[empty] ?? 1
	const before = countLeft(race, digit)
	setValue(race, empty, digit)
	assert.equal(countLeft(race, digit), before - 1)
	solution.forEach((value, index) => {
		if (race.values[index] !== value) {
			setValue(race, index, value)
		}
	})
	assert.equal(countLeft(race, digit), 0)
})

test("a full, clean board stops the race", () => {
	const { race, solution } = createTestRace()
	solution.forEach((digit, index) => setValue(race, index, digit))
	assert.equal(isRacing(race), false)
})
