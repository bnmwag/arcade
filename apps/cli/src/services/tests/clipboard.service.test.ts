import assert from "node:assert/strict"
import { test } from "node:test"

import { getClipboardCommands } from "../clipboard.service.ts"

test("each platform gets its own clipboard program", () => {
	assert.deepEqual(getClipboardCommands("darwin"), [["pbcopy", []]])
	assert.deepEqual(getClipboardCommands("win32"), [["clip", []]])
	assert.deepEqual(
		getClipboardCommands("linux").map(([command]) => command),
		["wl-copy", "xclip", "xsel"],
	)
})
