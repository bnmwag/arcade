import { getColumn, getIndex, getRow, isComplete } from "@arcade/core/games/sudoku"

import { goTo } from "../../app/app.store.ts"
import { send } from "../../services/connection.service.ts"
import { createRace, type IRace, type IRaceEnd, redo, setValue, undo } from "./race.model.ts"
import { raceStore } from "./race.store.ts"

import type { ServerMessage } from "@arcade/core/protocol"

/** Puts the cursor on a cell. */
export const moveCursor = (index: number) => {
	raceStore.cursor = index
}

/** Moves by rows and columns, wrapping at the edges. */
export const moveCursorBy = (rows: number, columns: number) => {
	const row = (getRow(raceStore.cursor) + rows + 9) % 9
	const column = (getColumn(raceStore.cursor) + columns + 9) % 9
	moveCursor(getIndex(row, column))
}

/** Moves to the next empty cell in reading order, forward or back, wrapping around. */
export const moveCursorToEmpty = (direction: 1 | -1) => {
	const values = raceStore.race?.values ?? []
	for (let step = 1; step < 81; step++) {
		const index = (raceStore.cursor + step * direction + 81) % 81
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

/** Writes a digit under the cursor, or 0 to erase it. */
export const placeDigit = (race: IRace, digit: number) => {
	if (setValue(race, raceStore.cursor, digit)) {
		commitBoard(race)
	}
}

/** Steps back or forward one change, and puts the cursor where it happened. */
export const stepHistory = (race: IRace, direction: "undo" | "redo") => {
	const index = direction === "undo" ? undo(race) : redo(race)
	if (index >= 0) {
		moveCursor(index)
		commitBoard(race)
	}
}

/** Starts a race, or a rematch, from the server's start message. */
export const startRace = (message: Extract<ServerMessage, { type: "sudoku/start" }>) => {
	raceStore.race = createRace(message, performance.now())
	raceStore.confetti = null
	raceStore.menuOpen = false
	raceStore.keysOpen = false
	raceStore.resultHighlight = "rematch"
	moveCursor(40)
	goTo("race")
}

/** The opponent's count of correct cells changed. */
export const setOpponentProgress = (correct: number) => {
	if (raceStore.race) {
		raceStore.race.opponentCorrect = correct
	}
}

/** The server ended the race. A win fires the confetti. */
export const endRace = (end: IRaceEnd) => {
	const { race } = raceStore
	if (!race) {
		return
	}
	race.end = end
	race.endedAt ??= performance.now()
	race.opponentLeft = end.reason === "left"
	raceStore.menuOpen = false
	raceStore.keysOpen = false
	raceStore.resultHighlight = race.opponentLeft ? "back" : "rematch"
	if (end.result === "won") {
		raceStore.confetti = []
		raceStore.confettiAt = Number.NaN
	}
}

/** The opponent asked for a rematch. */
export const offerRematch = () => {
	if (raceStore.race?.rematch === "none") {
		raceStore.race.rematch = "offered"
	}
}

/** Asks the server for a rematch; it starts once both players asked. */
export const requestRematch = (race: IRace) => {
	race.rematch = "asked"
	send({ type: "rematch" })
}

/** The opponent left after the race ended. */
export const markOpponentLeft = () => {
	if (raceStore.race) {
		raceStore.race.opponentLeft = true
		raceStore.resultHighlight = "back"
	}
}

/** The connection to the server closed during the race. */
export const markDisconnected = () => {
	if (raceStore.race) {
		raceStore.race.disconnected = true
		raceStore.race.endedAt ??= performance.now()
		raceStore.menuOpen = false
		raceStore.keysOpen = false
		raceStore.resultHighlight = "back"
	}
}

/** Leaves the room and goes back to the game list. Mid-race, that hands the opponent the win. */
export const leaveRace = () => {
	if (raceStore.race && !raceStore.race.disconnected) {
		send({ type: "room/leave" })
	}
	raceStore.race = null
	raceStore.menuOpen = false
	goTo("menu")
}
