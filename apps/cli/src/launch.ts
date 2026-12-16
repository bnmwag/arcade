import { parseRoomCode } from "@arcade/core/protocol"

/** What the opponent types to join a room. */
export const joinCommand = "arcade join"

/** The full command to join a room, for sharing. */
export const formatJoinCommand = (code: string) => `${joinCommand} ${code}`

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
