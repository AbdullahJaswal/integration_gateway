import { readFile } from "node:fs/promises";
import { Injectable } from "@nestjs/common";
import { PDFDocument, type PDFFont, rgb, StandardFonts } from "pdf-lib";
import { StorageService } from "../storage/storage.service";
import type { Attachment } from "./entities/attachment.entity";
import type { Job } from "./entities/job.entity";

const MARGIN = 50;
const LINE_HEIGHT = 18;
const TEXT_COLOR = rgb(0.15, 0.15, 0.15);

@Injectable()
export class ReportService {
	constructor(private readonly storage: StorageService) {}

	async generate(job: Job, attachments: Attachment[]): Promise<Uint8Array> {
		const pdf = await PDFDocument.create();
		pdf.setTitle(`Job Report ${job.id}`);
		const font = await pdf.embedFont(StandardFonts.Helvetica);
		const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

		const page = pdf.addPage();
		const maxWidth = page.getWidth() - MARGIN * 2;
		let cursorY = page.getHeight() - MARGIN;

		const line = (
			text: string,
			options?: { font?: PDFFont; size?: number },
		) => {
			if (cursorY < MARGIN) {
				return;
			}
			const lineFont = options?.font ?? font;
			const size = options?.size ?? 11;
			page.drawText(truncate(text, lineFont, size, maxWidth), {
				x: MARGIN,
				y: cursorY,
				font: lineFont,
				size,
				color: TEXT_COLOR,
			});
			cursorY -= LINE_HEIGHT;
		};

		line("Job Report", { font: bold, size: 22 });
		cursorY -= 8;
		line(`Job ID:    ${job.id}`);
		line(`Reference: ${job.reference}`);
		line(`Status:    ${job.status}`);
		line(`Submitted: ${job.createdAt.toISOString()}`);
		line(`Callback:  ${job.callbackUrl}`);
		cursorY -= 12;

		line("Metadata", { font: bold, size: 13 });
		for (const metaLine of JSON.stringify(job.metadata, null, 2).split("\n")) {
			line(metaLine);
		}
		cursorY -= 12;

		line(`Attachments (${attachments.length})`, { font: bold, size: 13 });
		for (const attachment of attachments) {
			line(
				`- ${attachment.filename} (${attachment.mimeType}, ${attachment.size} bytes)`,
			);
		}

		await this.embedPreview(pdf, bold, attachments[0]);

		return pdf.save();
	}

	private async embedPreview(
		pdf: PDFDocument,
		labelFont: PDFFont,
		attachment?: Attachment,
	): Promise<void> {
		if (!attachment) {
			return;
		}
		try {
			const bytes = await readFile(this.storage.resolve(attachment.storageKey));
			const page = pdf.addPage();
			const maxWidth = page.getWidth() - MARGIN * 2;
			const maxHeight = page.getHeight() - MARGIN * 2 - 30;
			const top = page.getHeight() - MARGIN;

			page.drawText("Attachment preview", {
				x: MARGIN,
				y: top,
				font: labelFont,
				size: 13,
				color: TEXT_COLOR,
			});

			if (attachment.mimeType === "application/pdf") {
				const [embedded] = await pdf.embedPdf(bytes, [0]);
				const { width, height } = fit(
					embedded.width,
					embedded.height,
					maxWidth,
					maxHeight,
				);
				page.drawPage(embedded, {
					x: MARGIN,
					y: top - 30 - height,
					width,
					height,
				});
				return;
			}

			const image =
				attachment.mimeType === "image/png"
					? await pdf.embedPng(bytes)
					: await pdf.embedJpg(bytes);
			const { width, height } = fit(
				image.width,
				image.height,
				maxWidth,
				maxHeight,
			);
			page.drawImage(image, { x: MARGIN, y: top - 30 - height, width, height });
		} catch {
			return;
		}
	}
}

function fit(
	width: number,
	height: number,
	maxWidth: number,
	maxHeight: number,
): { width: number; height: number } {
	const scale = Math.min(maxWidth / width, maxHeight / height, 1);
	return { width: width * scale, height: height * scale };
}

function truncate(
	text: string,
	font: PDFFont,
	size: number,
	maxWidth: number,
): string {
	const clean = text.replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");
	if (font.widthOfTextAtSize(clean, size) <= maxWidth) {
		return clean;
	}
	let result = clean;
	while (
		result.length > 1 &&
		font.widthOfTextAtSize(`${result}...`, size) > maxWidth
	) {
		result = result.slice(0, -1);
	}
	return `${result}...`;
}
