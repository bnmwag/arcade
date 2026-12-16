import { type WebSocket, WebSocketServer } from "ws"

import { parseClientMessage } from "@arcade/core/protocol"

import { getClientProtocol, isSupportedProtocol } from "./handshake.schema.ts"

import type { ILobby, IPlayer } from "../lobby/lobby.service.ts"
import type { Server } from "node:http"

const heartbeatInterval = 30_000

const updateMessage =
	"This arcade is too old for the server. Update it with arcade update, or get it again at arcade.bnm.st."

/** A player that talks through one socket. */
const createSocketPlayer = (socket: WebSocket): IPlayer => ({
	name: "",
	send: (message) => {
		if (socket.readyState === socket.OPEN) {
			socket.send(JSON.stringify(message))
		}
	},
})

/**
 * Accepts game connections on an HTTP server and hands their messages to the lobby. Turns away
 * clients whose protocol is no longer supported, and drops connections that stop answering.
 */
export const attachSockets = (httpServer: Server, lobby: ILobby) => {
	const server = new WebSocketServer({ server: httpServer, maxPayload: 4096 })
	const alive = new WeakMap<WebSocket, boolean>()

	server.on("connection", (socket, request) => {
		if (!isSupportedProtocol(getClientProtocol(request.url ?? "/"))) {
			// v0.1.1 clients show this as a plain error, newer ones as the update screen.
			socket.send(JSON.stringify({ type: "error", message: updateMessage, update: true }))
			socket.close(4000, "update required")
			return
		}
		alive.set(socket, true)
		socket.on("pong", () => alive.set(socket, true))

		const player = createSocketPlayer(socket)
		socket.on("message", (data) => {
			const message = parseClientMessage(String(data))
			if (!message) {
				player.send({ type: "error", message: "The server didn't understand that message." })
				return
			}
			lobby.handleMessage(player, message)
		})
		socket.on("close", () => lobby.handleDisconnect(player))
		socket.on("error", (error) => console.error(`Socket error: ${error.message}`))
	})

	const heartbeat = setInterval(() => {
		for (const socket of server.clients) {
			if (!alive.get(socket)) {
				socket.terminate()
				continue
			}
			alive.set(socket, false)
			socket.ping()
		}
	}, heartbeatInterval)
	server.on("close", () => clearInterval(heartbeat))
}
