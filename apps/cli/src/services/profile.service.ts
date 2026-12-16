import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join } from "node:path"

import { formatName } from "@arcade/core/protocol"

/** Where settings live: %APPDATA% on Windows, $XDG_CONFIG_HOME or ~/.config elsewhere. */
const getConfigFolder = () => {
	if (process.env.XDG_CONFIG_HOME) {
		return process.env.XDG_CONFIG_HOME
	}
	if (process.platform === "win32" && process.env.APPDATA) {
		return process.env.APPDATA
	}
	return join(homedir(), ".config")
}

const profilePath = join(getConfigFolder(), "arcade", "profile.json")

/** A name to suggest on the first run: the login name, when there is one. Windows calls it USERNAME. */
export const getDefaultName = () => formatName(process.env.USER ?? process.env.USERNAME ?? "")

/** The saved player name, or null when there is none yet or it can't be read. */
export const loadName = (): string | null => {
	let raw: string
	try {
		raw = readFileSync(profilePath, "utf8")
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
			process.stderr.write(`Could not read the profile: ${String(error)}\n`)
		}
		return null
	}
	try {
		const data = JSON.parse(raw) as { name?: unknown }
		const name = typeof data.name === "string" ? formatName(data.name) : ""
		return name || null
	} catch (error) {
		process.stderr.write(`Ignoring an unreadable profile: ${String(error)}\n`)
		return null
	}
}

/** Saves the player name. Returns the error message when it fails, or null. */
export const saveName = (name: string) => {
	try {
		mkdirSync(dirname(profilePath), { recursive: true })
		writeFileSync(profilePath, JSON.stringify({ name }))
		return null
	} catch (error) {
		return error instanceof Error ? error.message : String(error)
	}
}
