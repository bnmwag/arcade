import assert from "node:assert/strict"
import { test } from "node:test"

import { parseClientMessage, parseServerMessage } from "../messages.schema.ts"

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
