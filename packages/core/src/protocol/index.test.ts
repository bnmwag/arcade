import assert from "node:assert/strict"
import { test } from "node:test"

import { isRoomCode, parseClientMessage, parseRoomCode, parseServerMessage } from "./index.ts"

test("client messages parse only with the right fields", () => {
	assert.deepEqual(parseClientMessage('{"type":"room/join","name":"ben","code":"ABCD"}'), {
		type: "room/join",
		name: "ben",
		code: "ABCD",
	})
	assert.equal(parseClientMessage('{"type":"room/create","name":"ben","difficulty":"insane"}'), null)
	assert.equal(parseClientMessage('{"type":"sudoku/board","values":[1,2,3]}'), null)
	assert.equal(parseClientMessage('{"type":"nope"}'), null)
	assert.equal(parseClientMessage("not json"), null)
	assert.equal(parseClientMessage("[]"), null)
})

test("server messages drop unknown fields", () => {
	const message = parseServerMessage('{"type":"sudoku/progress","correct":40,"extra":true}')
	assert.deepEqual(message, { type: "sudoku/progress", correct: 40 })
	assert.equal(parseServerMessage('{"type":"sudoku/over","result":"draw","reason":"solved","time":1}'), null)
})

test("room codes come out of messy pastes", () => {
	const pastes = [
		"KQPX",
		"kqpx",
		" KQPX\n",
		"K Q P X",
		"K   Q   P   X",
		"KQ-PX",
		"`KQPX`",
		"Room code: KQPX",
		"Room code\n K   Q   P   X",
		"join kqpx please",
		"ＫＱＰＸ",
		"​KQPX ",
	]
	for (const paste of pastes) {
		assert.equal(parseRoomCode(paste), "KQPX", JSON.stringify(paste))
	}
	assert.equal(parseRoomCode("kq"), "KQ")
	assert.equal(parseRoomCode("12"), "")
})

test("errors carry the update flag only when it's set", () => {
	assert.deepEqual(parseServerMessage('{"type":"error","message":"Too old","update":true}'), {
		type: "error",
		message: "Too old",
		update: true,
	})
	assert.deepEqual(parseServerMessage('{"type":"error","message":"Nope","update":"yes"}'), {
		type: "error",
		message: "Nope",
	})
})

test("room codes use the readable alphabet", () => {
	assert.ok(isRoomCode("KQPX"))
	assert.equal(isRoomCode("KQP"), false)
	assert.equal(isRoomCode("KQPO"), false)
	assert.equal(isRoomCode("kqpx"), false)
})
