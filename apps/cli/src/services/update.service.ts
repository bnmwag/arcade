import { spawnSync } from "node:child_process"
import { dirname } from "node:path"

import { version } from "../app/version.config.ts"
import { serverUrl } from "./connection.service.ts"

const installHost = "https://arcade.bnm.st"

/** Whether this is a release build that can update itself. Local runs through Node can't. */
export const isReleaseBuild = () => version !== "dev"

/** Whether `candidate` is a newer "x.y.z" version than `current`. Never true for dev builds. */
export const isNewerVersion = (candidate: string, current: string) => {
	const parse = (value: string) => value.split(".").map((part) => Number(part))
	const next = parse(candidate)
	const now = parse(current)
	if (next.length !== 3 || now.length !== 3 || [...next, ...now].some((part) => !Number.isInteger(part))) {
		return false
	}
	for (let i = 0; i < 3; i++) {
		const difference = (next[i] ?? 0) - (now[i] ?? 0)
		if (difference !== 0) {
			return difference > 0
		}
	}
	return false
}

/** The line that installs or updates arcade on a platform, as people would type it. */
export const getInstallLine = (platform: NodeJS.Platform) =>
	platform === "win32" ? `irm ${installHost}/install.ps1 | iex` : `curl -fsSL ${installHost}/install.sh | sh`

/** The program and arguments that run the install line on a platform. */
export const getInstallCommand = (platform: NodeJS.Platform): [string, string[]] =>
	platform === "win32"
		? ["powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", getInstallLine(platform)]]
		: ["sh", ["-c", getInstallLine(platform)]]

/** The server's HTTP address, from its WebSocket address. */
const getHttpUrl = () => serverUrl.replace(/^ws/, "http").replace(/\/$/, "")

/**
 * The newest release when it's newer than this build, or null. Gives up after 3 seconds and
 * when offline: a missing update notice is better than a slow start.
 */
export const checkForUpdate = async () => {
	if (!isReleaseBuild()) {
		return null
	}
	try {
		const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000))
		const response = await Promise.race([fetch(`${getHttpUrl()}/version`), timeout])
		if (!response?.ok) {
			return null
		}
		const { latest } = (await response.json()) as { latest?: unknown }
		return typeof latest === "string" && isNewerVersion(latest, version) ? latest : null
	} catch {
		// Offline or the server is down. The game still works, so the check just stays quiet.
		return null
	}
}

/**
 * Runs the install line in this terminal, writing the new build over this one. Windows can't
 * overwrite a running program, so its script renames this one out of the way first.
 */
export const runUpdate = () => {
	const [command, args] = getInstallCommand(process.platform)
	const result = spawnSync(command, args, {
		stdio: "inherit",
		env: { ...process.env, ARCADE_INSTALL_DIR: dirname(process.execPath) },
	})
	if (result.error) {
		process.stderr.write(`Could not start the update: ${result.error.message}\n`)
		return 1
	}
	return result.status ?? 1
}
