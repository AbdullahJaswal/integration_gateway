import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";

async function bootstrap() {
	const app = await NestFactory.create<NestExpressApplication>(AppModule);
	app.setGlobalPrefix("v1");
	app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

	const config = new DocumentBuilder()
		.setTitle("Integration Gateway API")
		.setDescription(
			"Programmatic API for partners to submit jobs, receive signed report webhooks, and download generated reports.",
		)
		.setVersion("1.0")
		.addApiKey({ type: "apiKey", name: "x-api-key", in: "header" }, "api-key")
		.build();
	const document = SwaggerModule.createDocument(app, config);
	SwaggerModule.setup("docs", app, document, { jsonDocumentUrl: "docs-json" });

	await app.listen(process.env.PORT || 3000);
}
bootstrap();
