"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { getMe } from "@/app/lib/api/partners/partners";
import type { RegisterPartnerResponseDto } from "@/app/lib/api/schemas";

async function postJson<T>(url: string, body: unknown): Promise<T> {
	const res = await fetch(url, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
	const data = await res.json().catch(() => null);
	if (!res.ok) {
		const message = data?.message;
		throw new Error(
			Array.isArray(message)
				? message.join(", ")
				: typeof message === "string"
					? message
					: `Request failed (${res.status})`,
		);
	}
	return data as T;
}

export default function HomePage() {
	const router = useRouter();
	const [checking, setChecking] = useState(true);
	const [apiKey, setApiKey] = useState("");
	const [name, setName] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const [registered, setRegistered] =
		useState<RegisterPartnerResponseDto | null>(null);

	useEffect(() => {
		getMe()
			.then(() => router.replace("/dashboard"))
			.catch(() => setChecking(false));
	}, [router]);

	async function signIn(event: FormEvent) {
		event.preventDefault();
		setBusy(true);
		setError(null);
		try {
			await postJson("/api/session", { apiKey: apiKey.trim() });
			router.replace("/dashboard");
		} catch (err) {
			setError((err as Error).message);
			setBusy(false);
		}
	}

	async function register(event: FormEvent) {
		event.preventDefault();
		setBusy(true);
		setError(null);
		try {
			const result = await postJson<RegisterPartnerResponseDto>(
				"/api/partners",
				{ name: name.trim() },
			);
			setRegistered(result);
		} catch (err) {
			setError((err as Error).message);
		} finally {
			setBusy(false);
		}
	}

	if (checking) {
		return (
			<main className="flex min-h-screen items-center justify-center text-slate-400">
				Loading…
			</main>
		);
	}

	return (
		<main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-6 p-6">
			<div>
				<h1 className="text-2xl font-semibold">Integration Gateway</h1>
				<p className="text-sm text-slate-500">Developer Console</p>
			</div>

			{error && (
				<p className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200">
					{error}
				</p>
			)}

			{registered ? (
				<div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
					<h2 className="font-medium">Save these credentials now</h2>
					<p className="mt-1 text-sm text-slate-500">
						The API key is shown only once. The webhook secret is used to verify
						webhook signatures.
					</p>
					<Secret label="API key" value={registered.apiKey} />
					<Secret label="Webhook secret" value={registered.webhookSecret} />
					<button
						type="button"
						onClick={() => router.replace("/dashboard")}
						className="mt-4 w-full rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700"
					>
						Continue to console
					</button>
				</div>
			) : (
				<>
					<form
						onSubmit={signIn}
						className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
					>
						<h2 className="font-medium">Sign in</h2>
						<label
							className="mt-3 block text-sm text-slate-600"
							htmlFor="apiKey"
						>
							API key
						</label>
						<input
							id="apiKey"
							value={apiKey}
							onChange={(e) => setApiKey(e.target.value)}
							placeholder="igw_…"
							className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-slate-500 focus:outline-none"
							autoComplete="off"
						/>
						<button
							type="submit"
							disabled={busy || apiKey.trim() === ""}
							className="mt-4 w-full rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
						>
							Sign in
						</button>
					</form>

					<form
						onSubmit={register}
						className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
					>
						<h2 className="font-medium">Register a new partner</h2>
						<label className="mt-3 block text-sm text-slate-600" htmlFor="name">
							Partner name
						</label>
						<input
							id="name"
							value={name}
							onChange={(e) => setName(e.target.value)}
							placeholder="Acme Integrations"
							className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
						/>
						<button
							type="submit"
							disabled={busy || name.trim() === ""}
							className="mt-4 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
						>
							Create account
						</button>
					</form>
				</>
			)}
		</main>
	);
}

function Secret({ label, value }: { label: string; value: string }) {
	return (
		<div className="mt-3">
			<span className="text-xs font-medium text-slate-500">{label}</span>
			<code className="mt-1 block break-all rounded-md bg-slate-50 px-3 py-2 text-xs ring-1 ring-slate-200">
				{value}
			</code>
		</div>
	);
}
