import { defineConfig } from "orval";

export default defineConfig({
	gateway: {
		input: "./openapi.json",
		output: {
			target: "app/lib/api",
			schemas: "app/lib/api/schemas",
			client: "react-query",
			httpClient: "fetch",
			mode: "tags-split",
			clean: true,
			override: {
				mutator: {
					path: "./app/lib/bff-fetch.ts",
					name: "bffFetch",
				},
				fetch: {
					includeHttpResponseReturnType: false,
				},
				query: {
					signal: true,
				},
			},
		},
	},
});
