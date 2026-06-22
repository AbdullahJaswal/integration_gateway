import { NextResponse } from "next/server";
import {
	gatewayFetch,
	SESSION_COOKIE,
	sessionCookieOptions,
} from "@/app/lib/gateway";

export async function POST(request: Request) {
	const { apiKey } = await request.json().catch(() => ({}));
	if (typeof apiKey !== "string" || apiKey.trim() === "") {
		return NextResponse.json(
			{ message: "apiKey is required" },
			{ status: 400 },
		);
	}
	const res = await gatewayFetch("/partners/me", { apiKey });
	if (!res.ok) {
		return NextResponse.json({ message: "invalid API key" }, { status: 401 });
	}
	const partner = await res.json();
	const response = NextResponse.json(partner);
	response.cookies.set(SESSION_COOKIE, apiKey, sessionCookieOptions());
	return response;
}

export async function DELETE() {
	const response = NextResponse.json({ ok: true });
	response.cookies.set(SESSION_COOKIE, "", {
		...sessionCookieOptions(),
		maxAge: 0,
	});
	return response;
}
