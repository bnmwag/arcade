import { spawnSync } from "node:child_process"

/** A program that puts its input on the system clipboard, with its arguments. */
type ClipboardCommand = readonly [string, readonly string[]]

/** The clipboard programs to try on a platform, most common first. */
export const getClipboardCommands = (platform: NodeJS.Platform): ClipboardCommand[] => {
	if (platform === "darwin") {
		return [["pbcopy", []]]
	}
	if (platform === "win32") {
		return [["clip", []]]
	}
	return [
		["wl-copy", []],
		["xclip", ["-selection", "clipboard"]],
		["xsel", ["--clipboard", "--input"]],
	]
}

/** Whether the app runs over SSH, where the system clipboard belongs to the other machine. */
const isRemote = () => Boolean(process.env.SSH_TTY || process.env.SSH_CONNECTION)

/**
 * Puts text on the system clipboard with the platform's own program. Returns false when none
 * worked, or over SSH, so the caller can fall back to asking the terminal.
 */
export const copyToClipboard = (text: string) => {
	if (isRemote()) {
		return false
	}
	for (const [command, args] of getClipboardCommands(process.platform)) {
		const result = spawnSync(command, args, { input: text, timeout: 2000 })
		if (!result.error && result.status === 0) {
			return true
		}
	}
	return false
}
