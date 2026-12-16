import type { Key } from "tui"

/** The printable text a key typed or pasted, or "" for every other key. */
export const getTypedText = (key: Key) => {
	if ((key.name !== "char" && key.name !== "paste") || key.ctrl || key.alt) {
		return ""
	}
	return [...key.text].filter((char) => char >= " " && char !== "\u007f").join("")
}
