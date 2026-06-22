import type { Metadata } from "next";
import { Providers } from "./providers";
import "./globals.css";

export const metadata: Metadata = {
	title: "Integration Gateway Console",
	description: "Developer console for the Integration Gateway",
};

export default function RootLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return (
		<html lang="en" className="h-full antialiased">
			<body className="min-h-full bg-slate-50 text-slate-900">
				<Providers>{children}</Providers>
			</body>
		</html>
	);
}
