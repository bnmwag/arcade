import assert from "node:assert/strict"
import { test } from "node:test"

import { protocolVersion } from "@arcade/core/protocol"

import { getClientProtocol, isSupportedProtocol, parseReleaseTag } from "./handshake.ts"

test("clients without a protocol are treated as the first one", () => {
	assert.equal(getClientProtocol("/"), 1)
	assert.equal(getClientProtocol("/?protocol=3&version=0.3.0"), 3)
	assert.equal(getClientProtocol("/?protocol=abc"), 0)
})

test("only protocols between the oldest and the current one are supported", () => {
	assert.ok(isSupportedProtocol(protocolVersion))
	assert.equal(isSupportedProtocol(0), false)
	assert.equal(isSupportedProtocol(protocolVersion + 1), false)
})

test("release tags turn into plain versions", () => {
	assert.equal(parseReleaseTag("v0.2.0"), "0.2.0")
	assert.equal(parseReleaseTag("0.2.0"), "0.2.0")
	assert.equal(parseReleaseTag("nightly"), null)
	assert.equal(parseReleaseTag(undefined), null)
})
