"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { StatusBadge } from "@/app/components/StatusBadge";
import {
	getListJobsQueryKey,
	submitJob,
	useListJobs,
} from "@/app/lib/api/jobs/jobs";
import { useGetMe } from "@/app/lib/api/partners/partners";
import type { JobSummaryDto, SubmitJobBodyDto } from "@/app/lib/api/schemas";

export default function DashboardPage() {
	const router = useRouter();
	const me = useGetMe({ query: { retry: false } });
	const jobsQuery = useListJobs(
		{ limit: 50 },
		{ query: { refetchInterval: 3000 } },
	);
	const jobs = jobsQuery.data?.jobs ?? [];

	useEffect(() => {
		if (me.isError) {
			router.replace("/");
		}
	}, [me.isError, router]);

	async function logout() {
		await fetch("/api/session", { method: "DELETE" }).catch(() => {});
		router.replace("/");
	}

	if (!me.data) {
		return (
			<main className="flex min-h-screen items-center justify-center text-slate-400">
				Loading…
			</main>
		);
	}
	const partner = me.data;

	return (
		<main className="mx-auto w-full max-w-5xl p-6">
			<header className="flex items-center justify-between border-b border-slate-200 pb-4">
				<div>
					<h1 className="text-xl font-semibold">{partner.name}</h1>
					<p className="text-sm text-slate-500">Integration Gateway Console</p>
				</div>
				<button
					type="button"
					onClick={logout}
					className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100"
				>
					Sign out
				</button>
			</header>

			<section className="mt-4 rounded-lg border border-slate-200 bg-white p-4 text-sm shadow-sm">
				<h2 className="font-medium">Credentials</h2>
				<p className="mt-1 text-slate-500">
					Your API key is shown only once at registration (stored hashed). Use
					the webhook secret to verify the <code>X-Webhook-Signature</code>{" "}
					header.
				</p>
				<div className="mt-2">
					<span className="text-xs font-medium text-slate-500">
						Webhook secret
					</span>
					<code className="mt-1 block break-all rounded-md bg-slate-50 px-3 py-2 text-xs ring-1 ring-slate-200">
						{partner.webhookSecret}
					</code>
				</div>
			</section>

			<div className="mt-6 grid gap-6 md:grid-cols-[20rem_1fr]">
				<SubmitJob />
				<JobList jobs={jobs} />
			</div>
		</main>
	);
}

function SubmitJob() {
	const queryClient = useQueryClient();
	const [reference, setReference] = useState("");
	const [callbackUrl, setCallbackUrl] = useState("");
	const [extra, setExtra] = useState("");
	const [idempotencyKey, setIdempotencyKey] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [notice, setNotice] = useState<string | null>(null);
	const fileRef = useRef<HTMLInputElement>(null);

	// Written manually so each submission can send its own retry key. The generated helper only allows setting it once.
	const mutation = useMutation({
		mutationFn: (vars: { body: SubmitJobBodyDto; idempotencyKey?: string }) =>
			submitJob(
				vars.body,
				vars.idempotencyKey
					? { headers: { "idempotency-key": vars.idempotencyKey } }
					: undefined,
			),
		onSuccess: (result) => {
			setNotice(`Submitted job ${result.jobId}`);
			setReference("");
			setExtra("");
			setIdempotencyKey("");
			if (fileRef.current) {
				fileRef.current.value = "";
			}
			queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
		},
		onError: (err) => setError((err as Error).message),
	});

	function submit(event: FormEvent) {
		event.preventDefault();
		setError(null);
		setNotice(null);

		let extraMeta: Record<string, unknown> = {};
		if (extra.trim() !== "") {
			try {
				extraMeta = JSON.parse(extra);
			} catch {
				setError("Extra metadata must be valid JSON");
				return;
			}
		}
		const files = fileRef.current?.files;
		if (!files || files.length === 0) {
			setError("Attach at least one file");
			return;
		}

		mutation.mutate({
			body: {
				metadata: JSON.stringify({ callbackUrl, reference, ...extraMeta }),
				files: Array.from(files),
			},
			idempotencyKey: idempotencyKey.trim() || undefined,
		});
	}

	return (
		<form
			onSubmit={submit}
			className="h-fit rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
		>
			<h2 className="font-medium">Submit a job</h2>
			<Field label="Reference">
				<input
					value={reference}
					onChange={(e) => setReference(e.target.value)}
					required
					className="input"
					placeholder="order-1234"
				/>
			</Field>
			<Field label="Callback URL">
				<input
					value={callbackUrl}
					onChange={(e) => setCallbackUrl(e.target.value)}
					required
					type="url"
					className="input"
					placeholder="https://example.com/hook"
				/>
			</Field>
			<Field label="Attachments (png / jpeg / pdf)">
				<input
					ref={fileRef}
					type="file"
					multiple
					accept="image/png,image/jpeg,application/pdf"
					className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-white"
				/>
			</Field>
			<Field label="Extra metadata (JSON, optional)">
				<textarea
					value={extra}
					onChange={(e) => setExtra(e.target.value)}
					rows={3}
					className="input font-mono"
					placeholder='{"priority":"high"}'
				/>
			</Field>
			<Field label="Idempotency-Key (optional)">
				<input
					value={idempotencyKey}
					onChange={(e) => setIdempotencyKey(e.target.value)}
					className="input font-mono"
					placeholder="retry-safe-key"
				/>
			</Field>

			{error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
			{notice && <p className="mt-2 text-xs text-emerald-600">{notice}</p>}

			<button
				type="submit"
				disabled={mutation.isPending}
				className="mt-3 w-full rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
			>
				{mutation.isPending ? "Submitting…" : "Submit job"}
			</button>
		</form>
	);
}

function JobList({ jobs }: { jobs: JobSummaryDto[] }) {
	return (
		<div className="rounded-lg border border-slate-200 bg-white shadow-sm">
			<div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
				<h2 className="font-medium">Jobs</h2>
				<span className="text-xs text-slate-400">auto-refreshing</span>
			</div>
			{jobs.length === 0 ? (
				<p className="px-4 py-8 text-center text-sm text-slate-400">
					No jobs yet
				</p>
			) : (
				<table className="w-full text-sm">
					<thead className="text-left text-xs text-slate-500">
						<tr>
							<th className="px-4 py-2 font-medium">Reference</th>
							<th className="px-4 py-2 font-medium">Status</th>
							<th className="px-4 py-2 font-medium">Created</th>
						</tr>
					</thead>
					<tbody>
						{jobs.map((job) => (
							<tr key={job.id} className="border-t border-slate-100">
								<td className="px-4 py-2">
									<Link
										href={`/jobs/${job.id}`}
										className="font-medium text-slate-900 hover:underline"
									>
										{job.reference}
									</Link>
								</td>
								<td className="px-4 py-2">
									<StatusBadge status={job.status} />
								</td>
								<td className="px-4 py-2 text-slate-500">
									{new Date(job.createdAt).toLocaleString()}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			)}
		</div>
	);
}

function Field({
	label,
	children,
}: {
	label: string;
	children: React.ReactNode;
}) {
	return (
		<label className="mt-3 block">
			<span className="block text-sm text-slate-600">{label}</span>
			<span className="mt-1 block">{children}</span>
		</label>
	);
}
