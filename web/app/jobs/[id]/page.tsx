"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { StatusBadge } from "@/app/components/StatusBadge";
import { useGetJob, useRedeliverJob } from "@/app/lib/api/jobs/jobs";
import { JobStatus } from "@/app/lib/api/schemas";

const TERMINAL: JobStatus[] = [JobStatus.completed, JobStatus.failed];

export default function JobDetailPage() {
	const params = useParams<{ id: string }>();
	const id = params.id;
	const [notice, setNotice] = useState<string | null>(null);

	const jobQuery = useGetJob(id, {
		query: {
			refetchInterval: (query) => {
				const status = query.state.data?.status;
				return status && TERMINAL.includes(status) ? false : 3000;
			},
		},
	});
	const job = jobQuery.data;
	const redeliver = useRedeliverJob();

	function onRedeliver() {
		setNotice(null);
		redeliver.mutate(
			{ id },
			{
				onSuccess: (result) =>
					setNotice(`Queued webhook delivery ${result.deliveryId}`),
				onError: (err) => setNotice((err as Error).message),
			},
		);
	}

	return (
		<main className="mx-auto w-full max-w-3xl p-6">
			<Link
				href="/dashboard"
				className="text-sm text-slate-500 hover:underline"
			>
				← Back to console
			</Link>

			{jobQuery.isError && (
				<p className="mt-4 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200">
					{(jobQuery.error as Error).message}
				</p>
			)}

			{job && (
				<>
					<header className="mt-3 flex items-center justify-between">
						<div>
							<h1 className="text-xl font-semibold">{job.reference}</h1>
							<p className="font-mono text-xs text-slate-400">{job.id}</p>
						</div>
						<StatusBadge status={job.status} />
					</header>

					{job.failureReason && (
						<p className="mt-4 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200">
							{job.failureReason}
						</p>
					)}

					<Card title="Report">
						{job.report ? (
							<div className="flex items-center justify-between gap-4">
								<div className="text-sm">
									<p className="font-medium">{job.report.filename}</p>
									<p className="text-slate-500">
										{job.report.size} bytes · expires{" "}
										{new Date(job.report.expiresAt).toLocaleTimeString()}
									</p>
								</div>
								<a
									href={job.report.downloadUrl}
									target="_blank"
									rel="noopener noreferrer"
									className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700"
								>
									Download PDF
								</a>
							</div>
						) : (
							<p className="text-sm text-slate-400">
								No report yet — {job.status}.
							</p>
						)}
					</Card>

					<Card title="Metadata">
						<pre className="overflow-x-auto rounded-md bg-slate-50 p-3 text-xs ring-1 ring-slate-200">
							{JSON.stringify(job.metadata, null, 2)}
						</pre>
					</Card>

					<Card title={`Attachments (${job.attachments.length})`}>
						<ul className="space-y-2 text-sm">
							{job.attachments.map((attachment) => (
								<li
									key={attachment.id}
									className="flex items-center justify-between gap-4"
								>
									<span className="font-medium">{attachment.filename}</span>
									<span className="text-xs text-slate-500">
										{attachment.mimeType} · {attachment.size} bytes
									</span>
								</li>
							))}
						</ul>
					</Card>

					{TERMINAL.includes(job.status) && (
						<div className="mt-6 flex items-center gap-3">
							<button
								type="button"
								onClick={onRedeliver}
								disabled={redeliver.isPending}
								className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-100 disabled:opacity-50"
							>
								{redeliver.isPending ? "Queuing…" : "Re-trigger webhook"}
							</button>
							{notice && (
								<span className="text-sm text-slate-500">{notice}</span>
							)}
						</div>
					)}
				</>
			)}
		</main>
	);
}

function Card({
	title,
	children,
}: {
	title: string;
	children: React.ReactNode;
}) {
	return (
		<section className="mt-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
			<h2 className="mb-2 text-sm font-medium text-slate-700">{title}</h2>
			{children}
		</section>
	);
}
