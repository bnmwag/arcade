import assert from "node:assert/strict"
import { test } from "node:test"

import { isRoomCode, parseRoomCode } from "../room-code.schema.ts"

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

test("room codes use the readable alphabet", () => {
	assert.ok(isRoomCode("KQPX"))
	assert.equal(isRoomCode("KQP"), false)
	assert.equal(isRoomCode("KQPO"), false)
	assert.equal(isRoomCode("kqpx"), false)
})
