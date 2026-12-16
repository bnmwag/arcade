import { parseReleaseTag } from "./release.schema.ts"

const releaseUrl = "https://api.github.com/repos/bnmwag/arcade/releases/latest"
const cacheTime = 10 * 60_000

/** The newest client release, asked of GitHub at most every 10 minutes. */
const latestRelease = { version: null as string | null, checkedAt: 0 }

/**
 * The newest client release as "x.y.z", or null before the first one is known. Keeps the last
 * answer when GitHub is unreachable.
 */
export const getLatestVersion = async () => {
	if (Date.now() - latestRelease.checkedAt < cacheTime) {
		return latestRelease.version
	}
	latestRelease.checkedAt = Date.now()
	try {
		const response = await fetch(releaseUrl, { headers: { accept: "application/vnd.github+json" } })
		if (!response.ok) {
			throw new Error(`GitHub answered ${response.status}`)
		}
		const release = (await response.json()) as { tag_name?: unknown }
		latestRelease.version = parseReleaseTag(release.tag_name) ?? latestRelease.version
	} catch (error) {
		console.error(`Could not check the latest release: ${error instanceof Error ? error.message : String(error)}`)
	}
	return latestRelease.version
}
