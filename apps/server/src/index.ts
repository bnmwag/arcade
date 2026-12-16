import { readFileSync } from "node:fs"
import { createServer } from "node:http"

import { type WebSocket, WebSocketServer } from "ws"

import { parseClientMessage } from "@arcade/core/protocol"

import { createLobby, type IPlayer } from "./lobby.ts"

const port = Number(process.env.PORT ?? 4791)
const heartbeatInterval = 30_000

/** Files the server hands out over plain HTTP: the install page and the install scripts. */
const publicFiles = [
	{ path: "/", file: "index.html", type: "text/html; charset=utf-8" },
	{ path: "/install.sh", file: "install.sh", type: "text/plain; charset=utf-8" },
	{ path: "/install.ps1", file: "install.ps1", type: "text/plain; charset=utf-8" },
]

const pages = new Map(
	publicFiles.map(({ path, file, type }) => [
		path,
		{ body: readFileSync(new URL(`../public/${file}`, import.meta.url)), type },
	]),
)

const httpServer = createServer((request, response) => {
	const path = (request.url ?? "/").split("?")[0] ?? "/"
	if (path === "/health") {
		response.writeHead(200, { "content-type": "text/plain" })
		response.end("ok")
		return
	}
	const page = pages.get(path)
	if (!page) {
		response.writeHead(404, { "content-type": "text/plain" })
		response.end("Not found")
		return
	}
	response.writeHead(200, { "content-type": page.type, "cache-control": "public, max-age=300" })
	response.end(page.body)
})

const server = new WebSocketServer({ server: httpServer, maxPayload: 4096 })
const lobby = createLobby()
const alive = new WeakMap<WebSocket, boolean>()

server.on("connection", (socket) => {
	alive.set(socket, true)
	socket.on("pong", () => alive.set(socket, true))

	const player: IPlayer = {
		name: "",
		send: (message) => {
			if (socket.readyState === socket.OPEN) {
				socket.send(JSON.stringify(message))
			}
		},
	}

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

// Drops connections that stopped answering pings, so their rooms don't linger.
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
httpServer.listen(port, () => console.info(`arcade server listening on port ${port}`))
