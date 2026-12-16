import { type ClientMessage, parseServerMessage, protocolVersion, type ServerMessage } from "@arcade/core/protocol"

import { version } from "../app/version.config.ts"

/** The game server. Release builds use the public one; `pnpm dev:cli` sets ARCADE_SERVER to localhost. */
export const serverUrl = process.env.ARCADE_SERVER ?? "wss://arcade.bnm.st"

interface IConnectionHandlers {
	onMessage: (message: ServerMessage) => void
	/** The socket closed. `wasOpen` is false when it never connected at all. */
	onClose: (wasOpen: boolean) => void
}

let socket: WebSocket | null = null
let isOpen = false
let queue: ClientMessage[] = []
let handlers: IConnectionHandlers = { onMessage: () => {}, onClose: () => {} }

/** Sets who hears about messages and a closed connection. */
export const setConnectionHandlers = (next: IConnectionHandlers) => {
	handlers = next
}

const connect = () => {
	// The server turns away clients whose protocol it no longer speaks, with a note to update.
	const next = new WebSocket(`${serverUrl.replace(/\/$/, "")}/?protocol=${protocolVersion}&version=${version}`)
	socket = next
	isOpen = false
	next.addEventListener("open", () => {
		isOpen = true
		for (const message of queue) {
			next.send(JSON.stringify(message))
		}
		queue = []
	})
	next.addEventListener("message", (event) => {
		const message = parseServerMessage(String(event.data))
		if (message) {
			handlers.onMessage(message)
		}
	})
	next.addEventListener("close", () => {
		if (socket !== next) {
			return
		}
		const wasOpen = isOpen
		socket = null
		isOpen = false
		queue = []
		handlers.onClose(wasOpen)
	})
	// A failed connect is followed by "close", which reports it.
	next.addEventListener("error", () => {})
}

/** Sends a message, connecting first when there's no connection yet. */
export const send = (message: ClientMessage) => {
	if (socket && isOpen) {
		socket.send(JSON.stringify(message))
		return
	}
	queue.push(message)
	if (!socket) {
		connect()
	}
}

/** Closes the connection without reporting it, for quitting. */
export const disconnect = () => {
	const current = socket
	socket = null
	isOpen = false
	queue = []
	current?.close()
}
