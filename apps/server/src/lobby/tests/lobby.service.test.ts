import assert from "node:assert/strict"
import { test } from "node:test"

import { createLobby, type IPlayer } from "../lobby.service.ts"

import type { ServerMessage } from "@arcade/core/protocol"

interface ITestPlayer extends IPlayer {
	inbox: ServerMessage[]
	last: () => ServerMessage | undefined
}

const createPlayer = (): ITestPlayer => {
	const inbox: ServerMessage[] = []
	return { name: "", inbox, send: (message) => inbox.push(message), last: () => inbox.at(-1) }
}

/** A lobby with a running race between two players, and the puzzle's clues. */
const startRace = () => {
	let clock = 1000
	const lobby = createLobby({ now: () => clock })
	const host = createPlayer()
	const guest = createPlayer()
	lobby.handleMessage(host, { type: "room/create", name: "host", difficulty: "easy" })
	const waiting = host.last()
	assert.equal(waiting?.type, "room/waiting")
	const code = waiting?.type === "room/waiting" ? waiting.code : ""
	lobby.handleMessage(guest, { type: "room/join", name: "guest", code: code.toLowerCase() })
	const start = guest.last()
	assert.equal(start?.type, "sudoku/start")
	const givens = start?.type === "sudoku/start" ? start.givens : []
	return { lobby, host, guest, givens, tick: (ms: number) => (clock += ms) }
}

/** Solves a puzzle from its clues by asking the server which digit raises the opponent's count. */
const solve = (lobby: ReturnType<typeof createLobby>, player: IPlayer, opponent: ITestPlayer, givens: number[]) => {
	const values = givens.slice()
	for (let index = 0; index < 81; index++) {
		if (values[index] !== 0) {
			continue
		}
		const before = values.filter((value) => value !== 0).length
		for (let digit = 1; digit <= 9; digit++) {
			values[index] = digit
			lobby.handleMessage(player, { type: "sudoku/board", values: values.slice() })
			const message = opponent.inbox.findLast((m) => m.type === "sudoku/progress")
			if (message?.type === "sudoku/progress" && message.correct > before) {
				break
			}
		}
	}
	return values
}

test("joining a room starts the race for both with the same clues", () => {
	const { host, givens } = startRace()
	const hostStart = host.last()
	assert.equal(hostStart?.type, "sudoku/start")
	if (hostStart?.type === "sudoku/start") {
		assert.deepEqual(hostStart.givens, givens)
		assert.equal(hostStart.opponent, "guest")
	}
	assert.equal(givens.length, 81)
})

test("unknown codes, malformed codes and empty names are refused", () => {
	const { lobby } = startRace()
	const late = createPlayer()
	lobby.handleMessage(late, { type: "room/join", name: "late", code: "ZZZZ" })
	assert.deepEqual(late.last(), { type: "error", message: "No room with the code ZZZZ." })
	lobby.handleMessage(late, { type: "room/join", name: "late", code: "AB" })
	assert.equal(late.last()?.type, "error")
	lobby.handleMessage(late, { type: "room/join", name: "  ", code: "ABCD" })
	assert.deepEqual(late.last(), { type: "error", message: "Pick a name first." })
})

test("boards that change clues are ignored", () => {
	const { lobby, host, guest, givens } = startRace()
	const clue = givens.findIndex((value) => value !== 0)
	const cheat = givens.slice()
	cheat[clue] = 0
	lobby.handleMessage(guest, { type: "sudoku/board", values: cheat })
	assert.equal(host.last()?.type, "sudoku/start")
})

test("the first to solve wins, and a rematch needs both players", () => {
	const { lobby, host, guest, givens, tick } = startRace()
	tick(65_000)
	solve(lobby, guest, host, givens)
	assert.deepEqual(guest.last(), { type: "sudoku/over", result: "won", reason: "solved", time: 65_000 })
	assert.deepEqual(host.last(), { type: "sudoku/over", result: "lost", reason: "solved", time: 65_000 })

	lobby.handleMessage(host, { type: "rematch" })
	assert.deepEqual(guest.last(), { type: "rematch/requested" })
	lobby.handleMessage(guest, { type: "rematch" })
	assert.equal(host.last()?.type, "sudoku/start")
	assert.equal(guest.last()?.type, "sudoku/start")
})

test("leaving mid-race hands the win to the other player and closes empty rooms", () => {
	const { lobby, host, guest } = startRace()
	lobby.handleDisconnect(guest)
	const over = host.last()
	assert.equal(over?.type === "sudoku/over" && over.result, "won")
	assert.equal(over?.type === "sudoku/over" && over.reason, "left")
	lobby.handleMessage(host, { type: "room/leave" })
	assert.equal(lobby.getRoomCount(), 0)
})

test("leaving after the race tells the other player", () => {
	const { lobby, host, guest, givens } = startRace()
	solve(lobby, host, guest, givens)
	lobby.handleMessage(guest, { type: "room/leave" })
	assert.deepEqual(host.last(), { type: "opponent/left" })
	lobby.handleMessage(host, { type: "rematch" })
	assert.deepEqual(host.last(), { type: "opponent/left" })
})
