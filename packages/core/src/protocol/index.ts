import { type Difficulty, difficulties } from "../games/sudoku.ts"

/**
 * The version of the messages below. Bump it when a change would break older clients: the
 * server then turns them away with a message to update instead of failing silently.
 */
export const protocolVersion = 1

/** Letters a room code is made of. No I, O or 0-like letters, so codes read out loud. */
export const roomCodeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ"
export const roomCodeLength = 4
export const nameMaxLength = 16

/** Who finished a race first, and how it ended. */
export type RaceResult = "won" | "lost"
export type RaceEndReason = "solved" | "left"

/** What a client sends to the server. */
export type ClientMessage =
	| { type: "room/create"; name: string; difficulty: Difficulty }
	| { type: "room/join"; name: string; code: string }
	| { type: "room/leave" }
	| { type: "sudoku/board"; values: number[] }
	| { type: "rematch" }

/** What the server sends to a client. */
export type ServerMessage =
	| {
			type: "error"
			message: string
			/** Set when the client is too old for the server and has to update. */
			update?: boolean
	  }
	| { type: "room/waiting"; code: string; difficulty: Difficulty }
	| {
			type: "sudoku/start"
			code: string
			difficulty: Difficulty
			givens: number[]
			opponent: string
	  }
	| { type: "sudoku/progress"; correct: number }
	| { type: "sudoku/over"; result: RaceResult; reason: RaceEndReason; time: number }
	| { type: "rematch/requested" }
	| { type: "opponent/left" }

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value)

const isDifficulty = (value: unknown): value is Difficulty =>
	difficulties.includes(value as Difficulty)

const isCellList = (value: unknown): value is number[] =>
	Array.isArray(value) && value.length === 81 && value.every((cell) => Number.isInteger(cell))

/** Trims a player name and cuts it to the allowed length. Empty means invalid. */
export const formatName = (name: string) => name.trim().slice(0, nameMaxLength)

/** Whether a string is a well-formed room code. */
export const isRoomCode = (code: string) =>
	code.length === roomCodeLength && [...code].every((letter) => roomCodeAlphabet.includes(letter))

/**
 * The room code in whatever a player typed or pasted: "kqpx", "K Q P X", "KQ-PX",
 * "Room code: KQPX", full-width letters, stray newlines. Returns up to `roomCodeLength` letters,
 * so a half-typed code comes back as it is.
 */
export const parseRoomCode = (input: string) => {
	const normalized = input.normalize("NFKC").toUpperCase()
	const letters = normalized.replace(/[^A-Z]/g, "")
	if (letters.length <= roomCodeLength) {
		return letters
	}
	// Longer pastes carry words around the code. "ROOM", "CODE" and "JOIN" never pass as codes,
	// because the alphabet has no I or O.
	const words = normalized.split(/[^A-Z]+/).filter(Boolean)
	const word = words.findLast((candidate) => isRoomCode(candidate))
	if (word) {
		return word
	}
	const spaced = words.filter((candidate) => candidate.length === 1).join("")
	if (isRoomCode(spaced)) {
		return spaced
	}
	return letters.slice(-roomCodeLength)
}

/** Reads JSON text, or null when it isn't valid JSON. */
const readJson = (text: string): unknown => {
	try {
		return JSON.parse(text)
	} catch {
		return null
	}
}

/** A client message from raw text, or null when it isn't one the server understands. */
export const parseClientMessage = (text: string): ClientMessage | null => {
	const data = readJson(text)
	if (!isRecord(data)) {
		return null
	}
	switch (data.type) {
		case "room/create":
			return typeof data.name === "string" && isDifficulty(data.difficulty)
				? { type: "room/create", name: data.name, difficulty: data.difficulty }
				: null
		case "room/join":
			return typeof data.name === "string" && typeof data.code === "string"
				? { type: "room/join", name: data.name, code: data.code }
				: null
		case "room/leave":
			return { type: "room/leave" }
		case "sudoku/board":
			return isCellList(data.values) ? { type: "sudoku/board", values: data.values } : null
		case "rematch":
			return { type: "rematch" }
		default:
			return null
	}
}

/** A server message from raw text, or null when it isn't one the client understands. */
export const parseServerMessage = (text: string): ServerMessage | null => {
	const data = readJson(text)
	if (!isRecord(data)) {
		return null
	}
	switch (data.type) {
		case "error":
			if (typeof data.message !== "string") {
				return null
			}
			return data.update === true
				? { type: "error", message: data.message, update: true }
				: { type: "error", message: data.message }
		case "room/waiting":
			return typeof data.code === "string" && isDifficulty(data.difficulty)
				? { type: "room/waiting", code: data.code, difficulty: data.difficulty }
				: null
		case "sudoku/start":
			return typeof data.code === "string" &&
				isDifficulty(data.difficulty) &&
				isCellList(data.givens) &&
				typeof data.opponent === "string"
				? {
						type: "sudoku/start",
						code: data.code,
						difficulty: data.difficulty,
						givens: data.givens,
						opponent: data.opponent,
					}
				: null
		case "sudoku/progress":
			return typeof data.correct === "number"
				? { type: "sudoku/progress", correct: data.correct }
				: null
		case "sudoku/over":
			return (data.result === "won" || data.result === "lost") &&
				(data.reason === "solved" || data.reason === "left") &&
				typeof data.time === "number"
				? { type: "sudoku/over", result: data.result, reason: data.reason, time: data.time }
				: null
		case "rematch/requested":
			return { type: "rematch/requested" }
		case "opponent/left":
			return { type: "opponent/left" }
		default:
			return null
	}
}
