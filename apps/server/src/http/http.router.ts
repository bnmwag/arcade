import { readFileSync } from "node:fs"

import { getLatestVersion } from "./release.service.ts"

import type { IncomingMessage, ServerResponse } from "node:http"

/** Files the server hands out over plain HTTP: the install page and the install scripts. */
const publicFiles = [
	{ path: "/", file: "index.html", type: "text/html; charset=utf-8" },
	{ path: "/install.sh", file: "install.sh", type: "text/plain; charset=utf-8" },
	{ path: "/install.ps1", file: "install.ps1", type: "text/plain; charset=utf-8" },
]

const pages = new Map(
	publicFiles.map(({ path, file, type }) => [
		path,
		{ body: readFileSync(new URL(`../../public/${file}`, import.meta.url)), type },
	]),
)

/** Answers plain HTTP requests: the public files, the latest version, and a health check. */
export const handleHttpRequest = async (request: IncomingMessage, response: ServerResponse) => {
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
}
