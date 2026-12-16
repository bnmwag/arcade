import { protocolVersion } from "@arcade/core/protocol"

/**
 * The oldest protocol this server still speaks. Raise it together with `protocolVersion` when
 * older clients can't play anymore.
 */
export const oldestProtocol = 1

/** The protocol a client speaks, from its connection URL. v0.1.1 sent none and speaks 1. */
export const getClientProtocol = (url: string) => {
	const value = new URL(url, "http://localhost").searchParams.get("protocol")
	const protocol = Number(value ?? 1)
	return Number.isInteger(protocol) ? protocol : 0
}

/** Whether the server can play with a client that speaks this protocol. */
export const isSupportedProtocol = (protocol: number) => protocol >= oldestProtocol && protocol <= protocolVersion

/** A release tag like "v0.2.0" as a plain version, or null when it isn't one. */
export const parseReleaseTag = (tag: unknown) => {
	if (typeof tag !== "string") {
		return null
	}
	const version = tag.replace(/^v/, "")
	return /^\d+\.\d+\.\d+$/.test(version) ? version : null
}
