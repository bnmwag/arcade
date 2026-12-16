import assert from "node:assert/strict"
import { test } from "node:test"

import { parseReleaseTag } from "../release.schema.ts"

test("release tags turn into plain versions", () => {
	assert.equal(parseReleaseTag("v0.2.0"), "0.2.0")
	assert.equal(parseReleaseTag("0.2.0"), "0.2.0")
	assert.equal(parseReleaseTag("nightly"), null)
	assert.equal(parseReleaseTag(undefined), null)
})
