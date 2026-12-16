import assert from "node:assert/strict"
import { test } from "node:test"

import { getInstallCommand, getInstallLine, isNewerVersion } from "../update.service.ts"

test("versions compare part by part", () => {
	assert.ok(isNewerVersion("0.2.0", "0.1.1"))
	assert.ok(isNewerVersion("0.10.0", "0.9.9"))
	assert.ok(isNewerVersion("1.0.0", "0.99.0"))
	assert.equal(isNewerVersion("0.1.1", "0.1.1"), false)
	assert.equal(isNewerVersion("0.1.0", "0.1.1"), false)
	assert.equal(isNewerVersion("0.2.0", "dev"), false)
	assert.equal(isNewerVersion("latest", "0.1.0"), false)
})

test("each platform updates with its own install line", () => {
	assert.equal(getInstallLine("darwin"), "curl -fsSL https://arcade.bnm.st/install.sh | sh")
	assert.equal(getInstallLine("win32"), "irm https://arcade.bnm.st/install.ps1 | iex")
	assert.deepEqual(getInstallCommand("linux"), ["sh", ["-c", getInstallLine("linux")]])
	assert.equal(getInstallCommand("win32")[0], "powershell")
})
