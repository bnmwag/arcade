/** A release tag like "v0.2.0" as a plain version, or null when it isn't one. */
export const parseReleaseTag = (tag: unknown) => {
	if (typeof tag !== "string") {
		return null
	}
	const version = tag.replace(/^v/, "")
	return /^\d+\.\d+\.\d+$/.test(version) ? version : null
}
