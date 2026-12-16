import assert from "node:assert/strict"
import { test } from "node:test"

import { parseRoomCode } from "@arcade/core/protocol"

import { formatJoinCommand, getJoinArgument, getLaunchCommand } from "../args.schema.ts"

test("join arguments work from Node and from a native build", () => {
	assert.equal(getJoinArgument(["node", "src/app.ts", "join", "KQPX"]), "KQPX")
	assert.equal(getJoinArgument(["./arcade", "join", "kqpx"]), "KQPX")
	assert.equal(getJoinArgument(["./arcade", "join", "kq", "px"]), "KQPX")
	assert.equal(getJoinArgument(["./arcade", "join"]), "")
	assert.equal(getJoinArgument(["node", "src/app.ts"]), null)
})

test("a pasted join command still yields the code", () => {
	assert.equal(parseRoomCode(formatJoinCommand("KQPX")), "KQPX")
	assert.equal(parseRoomCode(`$ ${formatJoinCommand("kqpx")}\n`), "KQPX")
})

test("the command line picks one thing to do", () => {
	assert.deepEqual(getLaunchCommand(["./arcade"]), { type: "play" })
	assert.deepEqual(getLaunchCommand(["./arcade", "--version"]), { type: "version" })
	assert.deepEqual(getLaunchCommand(["node", "src/main.ts", "update"]), { type: "update" })
	assert.deepEqual(getLaunchCommand(["./arcade", "join", "kq-px"]), { type: "join", code: "KQPX" })
})
