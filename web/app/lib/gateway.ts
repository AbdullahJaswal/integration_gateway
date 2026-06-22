import { cookies } from "next/headers";

const GATEWAY_URL = process.env.GATEWAY_URL ?? "http://localhost:3000/v1";

export const SESSION_COOKIE = "igw_key";

export function sessionCookieOptions() {
	return {
		httpOnly: true,
		sameSite: "lax" as const,
		secure: process.env.NODE_ENV === "production",
		path: "/",
		maxAge: 60 * 60 * 24 * 7,
	};
}

export async function gatewayFetch(
	path: string,
	init: RequestInit & { apiKey?: string } = {},
): Promise<Response> {
	const { apiKey, ...rest } = init;
	const key = apiKey ?? (await cookies()).get(SESSION_COOKIE)?.value;
	const headers = new Headers(rest.headers);
	if (key) {
		headers.set("x-api-key", key);
	}
	return fetch(`${GATEWAY_URL}${path}`, {
		...rest,
		headers,
		cache: "no-store",
	});
}
