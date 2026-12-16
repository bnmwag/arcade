import { readFileSync } from "node:fs"
import { createServer } from "node:http"

import { type WebSocket, WebSocketServer } from "ws"

import { parseClientMessage } from "@arcade/core/protocol"

import { getClientProtocol, isSupportedProtocol, parseReleaseTag } from "./handshake.ts"
import { createLobby, type IPlayer } from "./lobby.ts"

const port = Number(process.env.PORT ?? 4791)
const heartbeatInterval = 30_000
const releaseUrl = "https://api.github.com/repos/bnmwag/arcade/releases/latest"
const releaseCacheTime = 10 * 60_000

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

/** The newest client release, asked of GitHub at most every 10 minutes. */
const latestRelease = { version: null as string | null, checkedAt: 0 }

const getLatestVersion = async () => {
	if (Date.now() - latestRelease.checkedAt < releaseCacheTime) {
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

const httpServer = createServer(async (request, response) => {
	const path = (request.url ?? "/").split("?")[0] ?? "/"
	if (path === "/version") {
		const latest = await getLatestVersion()
		response.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" })
		response.end(JSON.stringify({ latest }))
		return
	}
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

server.on("connection", (socket, request) => {
	if (!isSupportedProtocol(getClientProtocol(request.url ?? "/"))) {
		// v0.1.1 clients show this as a plain error, newer ones as the update screen.
		const message = "This arcade is too old for the server. Update it with arcade update, or get it again at arcade.bnm.st."
		socket.send(JSON.stringify({ type: "error", message, update: true }))
		socket.close(4000, "update required")
		return
	}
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
