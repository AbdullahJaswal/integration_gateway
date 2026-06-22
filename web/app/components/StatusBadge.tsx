import type { JobStatus } from "@/app/lib/api/schemas";

const STYLES: Record<JobStatus, string> = {
	pending: "bg-slate-100 text-slate-700 ring-slate-200",
	processing: "bg-amber-100 text-amber-800 ring-amber-200",
	completed: "bg-emerald-100 text-emerald-800 ring-emerald-200",
	failed: "bg-rose-100 text-rose-800 ring-rose-200",
};

export function StatusBadge({ status }: { status: JobStatus }) {
	return (
		<span
			className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${STYLES[status]}`}
		>
			{status}
		</span>
	);
}
