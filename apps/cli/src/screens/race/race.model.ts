import { type Difficulty, isComplete } from "@arcade/core/games/sudoku"

import type { RaceEndReason, RaceResult } from "@arcade/core/protocol"

/** The board as it was before one change, and the cell the change was in. */
interface ISnapshot {
	values: number[]
	index: number
}

/** How a race ended, as the server said. `time` is the winner's time in milliseconds. */
export interface IRaceEnd {
	result: RaceResult
	reason: RaceEndReason
	time: number
}

/**
 * One race in progress, as this player sees it. The client never gets the solution: it only
 * knows the clues, its own board, and how many cells the opponent has right.
 */
export interface IRace {
	code: string
	difficulty: Difficulty
	opponent: string
	/** The clues, 0 where the player fills in. */
	givens: number[]
	/** Every digit on the board, clues included. 0 is empty. */
	values: number[]
	/** Cells the opponent has right, clues included. */
	opponentCorrect: number
	/** When the race started and ended, in `performance.now()` time. */
	startedAt: number
	endedAt: number | null
	end: IRaceEnd | null
	/** "asked" when this player wants a rematch, "offered" when the opponent does. */
	rematch: "none" | "asked" | "offered"
	opponentLeft: boolean
	disconnected: boolean
	past: ISnapshot[]
	future: ISnapshot[]
}

interface IRaceStart {
	code: string
	difficulty: Difficulty
	opponent: string
	givens: number[]
}

/** A fresh race from the server's start message. */
export const createRace = ({ code, difficulty, opponent, givens }: IRaceStart, now: number): IRace => ({
	code,
	difficulty,
	opponent,
	givens,
	values: givens.slice(),
	opponentCorrect: countClues({ givens }),
	startedAt: now,
	endedAt: null,
	end: null,
	rematch: "none",
	opponentLeft: false,
	disconnected: false,
	past: [],
	future: [],
})

export const countClues = (race: Pick<IRace, "givens">) => race.givens.filter((value) => value !== 0).length

export const isGiven = (race: IRace, index: number) => race.givens[index] !== 0

/** Whether the race is still on: not ended, and this board isn't complete yet. */
export const isRacing = (race: IRace) => !race.end && !race.disconnected && !isComplete(race.values)

/** How many times a digit sits on the board. */
export const countDigit = (race: IRace, digit: number) =>
	race.values.filter((value) => value === digit).length

/** How many of a digit are still to place: 9 minus the ones on the board, never below 0. */
export const countLeft = (race: IRace, digit: number) => Math.max(0, 9 - countDigit(race, digit))

/**
 * Writes a digit into a cell. The same digit again empties the cell, and 0 erases it.
 * Returns whether the board changed.
 */
export const setValue = (race: IRace, index: number, digit: number) => {
	if (isGiven(race, index)) {
		return false
	}
	const current = race.values[index] ?? 0
	const next = current === digit ? 0 : digit
	if (next === current) {
		return false
	}
	race.past.push({ values: race.values.slice(), index })
	race.future = []
	race.values[index] = next
	return true
}

/** Steps back one change. Returns the cell it touched, or -1 when there is nothing to undo. */
export const undo = (race: IRace) => {
	const snapshot = race.past.pop()
	if (!snapshot) {
		return -1
	}
	race.future.push({ values: race.values, index: snapshot.index })
	race.values = snapshot.values
	return snapshot.index
}

/** Steps forward one undone change. Returns the cell it touched, or -1. */
export const redo = (race: IRace) => {
	const snapshot = race.future.pop()
	if (!snapshot) {
		return -1
	}
	race.past.push({ values: race.values, index: snapshot.index })
	race.values = snapshot.values
	return snapshot.index
}
