import { NextResponse } from "next/server";
import {
	gatewayFetch,
	SESSION_COOKIE,
	sessionCookieOptions,
} from "@/app/lib/gateway";

export async function POST(request: Request) {
	const body = await request.json().catch(() => ({}));
	const res = await gatewayFetch("/partners", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ name: body?.name }),
	});
	const data = await res.json().catch(() => ({}));
	if (!res.ok) {
		return NextResponse.json(data, { status: res.status });
	}
	const response = NextResponse.json(data);
	response.cookies.set(SESSION_COOKIE, data.apiKey, sessionCookieOptions());
	return response;
}
