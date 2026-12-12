export default {
	async fetch(request, env, ctx): Promise<Response> {
		return new Response(`Hello World: ${env.CLOUDFLARE_API_TOKEN}`);
	},
} satisfies ExportedHandler<Env>;
