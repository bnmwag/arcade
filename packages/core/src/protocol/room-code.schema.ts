/** Letters a room code is made of. No I, O or 0-like letters, so codes read out loud. */
export const roomCodeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ"
/** How many letters a room code has. */
export const roomCodeLength = 4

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
