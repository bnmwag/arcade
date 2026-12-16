import { parseRoomCode } from "@arcade/core/protocol"

/** What the opponent types to join a room. */
export const joinCommand = "arcade join"

/** The full command to join a room, for sharing. */
export const formatJoinCommand = (code: string) => `${joinCommand} ${code}`

/** What the command line asks for: print the version, update, join a room, or just play. */
export type LaunchCommand =
	| { type: "version" }
	| { type: "update" }
	| { type: "join"; code: string }
	| { type: "play" }

/**
 * The room code from arguments like `arcade join KQPX` or `arcade join kq-px`. Null when the
 * arguments don't ask to join, "" when they do but carry no letters. Looks for "join" anywhere,
 * because Node puts two paths before the arguments and a native build puts one.
 */
export const getJoinArgument = (argv: readonly string[]) => {
	const at = argv.indexOf("join")
	if (at === -1) {
		return null
	}
	return parseRoomCode(argv.slice(at + 1).join(" "))
}

/** What `arcade`, `arcade --version`, `arcade update` or `arcade join <code>` asks for. */
export const getLaunchCommand = (argv: readonly string[]): LaunchCommand => {
	if (argv.includes("--version")) {
		return { type: "version" }
	}
	if (argv.includes("update")) {
		return { type: "update" }
	}
	const code = getJoinArgument(argv)
	return code === null ? { type: "play" } : { type: "join", code }
}
