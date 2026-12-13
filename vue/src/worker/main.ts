/**
 * This worker proxies requests to R2. Requests to /data/<path> are passed through to R2 and returned.
 *
 * Does not support things like range requests, etc.
 */
export default {
	async fetch(request, env, _ctx): Promise<Response> {
		const method = request.method
		if (method !== "GET" && method !== "HEAD") {
			return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } })
		}

		const path = new URL(request.url).pathname
		if (!path.startsWith("/data/")) return new Response("Bad request", { status: 400 })

		const r2Url = env.R2_DOMAIN
		const r2ClientId = env.R2_SERVICE_TOKEN_CLIENT_ID
		const r2ClientSecret = env.R2_SERVICE_TOKEN_CLIENT_SECRET

		if (!r2Url) {
			console.error("R2_DOMAIN is not set")
			return new Response("Internal server error", { status: 500 })
		}
		if (!r2ClientId) {
			console.error("R2_SERVICE_TOKEN_CLIENT_ID is not set")
			return new Response("Internal server error", { status: 500 })
		}
		if (!r2ClientSecret) {
			console.error("R2_SERVICE_TOKEN_CLIENT_SECRET is not set")
			return new Response("Internal server error", { status: 500 })
		}

		const filePath = path.replace(/^\/data\//, "")
		const fileUrl = `https://${r2Url}/${filePath}`
		const response = await fetch(fileUrl, {
			headers: {
				"CF-Access-Client-Id": r2ClientId,
				"CF-Access-Client-Secret": r2ClientSecret,
			},
			redirect: "manual",
			method: method,
		})

		if (response.ok) {
			const forwardedHeaders = [
				"Cache-Control",
				"Content-Disposition",
				"Content-Encoding",
				"Content-Language",
				"Content-Type",
				"ETag",
				"Expires",
				"Last-Modified",
			]

			const headers = new Headers()
			for (const header of forwardedHeaders) {
				const value = response.headers.get(header)
				if (value) headers.set(header, value)
			}

			return new Response(response.body, { headers })
		} else if (response.status === 404) {
			return new Response("Not found", { status: 404 })
		} else {
			// Anything but a successful response with the returned file is unexpected, and hence an internal error.
			console.error(`Failed to fetch file from R2 ${response.status}`)
			return new Response("Internal server error", { status: 500 })
		}
	},
} satisfies ExportedHandler<Env>
