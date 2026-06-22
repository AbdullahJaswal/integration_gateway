import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/app/lib/gateway";

// The incoming path already includes /v1, so remove it from the base address to avoid repeating it.
const GATEWAY_ORIGIN = (
	process.env.GATEWAY_URL ?? "http://localhost:3000/v1"
).replace(/\/v1\/?$/, "");

async function proxy(
	request: NextRequest,
	context: { params: Promise<{ path: string[] }> },
): Promise<Response> {
	const { path } = await context.params;
	const search = new URL(request.url).search;
	const target = `${GATEWAY_ORIGIN}/${path.join("/")}${search}`;

	const headers = new Headers();
	const contentType = request.headers.get("content-type");
	if (contentType) {
		headers.set("content-type", contentType);
	}
	const idempotencyKey = request.headers.get("idempotency-key");
	if (idempotencyKey) {
		headers.set("idempotency-key", idempotencyKey);
	}
	const key = (await cookies()).get(SESSION_COOKIE)?.value;
	if (key) {
		headers.set("x-api-key", key);
	}

	const init: RequestInit = {
		method: request.method,
		headers,
		cache: "no-store",
	};
	if (request.method !== "GET" && request.method !== "HEAD") {
		init.body = await request.arrayBuffer();
	}

	const upstream = await fetch(target, init);
	const body = await upstream.arrayBuffer();
	const responseHeaders = new Headers();
	const upstreamType = upstream.headers.get("content-type");
	if (upstreamType) {
		responseHeaders.set("content-type", upstreamType);
	}
	return new Response(body, {
		status: upstream.status,
		headers: responseHeaders,
	});
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
