import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

let raw = '';
process.stdin.on('data', (chunk) => (raw += chunk));
process.stdin.on('end', () => {
	try {
		const input = JSON.parse(raw);
		const dir = join(input.cwd ?? process.cwd(), 'logs');
		mkdirSync(dir, { recursive: true });
		appendFileSync(
			join(dir, 'prompts.jsonl'),
			JSON.stringify({
				ts: new Date().toISOString(),
				session: input.session_id,
				prompt: input.prompt,
			}) + '\n'
		);
	} catch {
		// логирование не должно блокировать работу агента
	}
	process.exit(0);
});
