import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

// Пишет таймлайн сессий и субагентов в logs/events.jsonl.
// Ничего не печатает в stdout: у SessionStart stdout попадает в контекст агента.
let raw = '';
process.stdin.on('data', (chunk) => (raw += chunk));
process.stdin.on('end', () => {
	try {
		const input = JSON.parse(raw);
		const dir = join(input.cwd ?? process.cwd(), 'logs');
		mkdirSync(dir, { recursive: true });
		appendFileSync(
			join(dir, 'events.jsonl'),
			JSON.stringify({
				ts: new Date().toISOString(),
				event: input.hook_event_name,
				session: input.session_id,
				agent_type: input.agent_type ?? null,
				agent_id: input.agent_id ?? null,
				effort: input.effort?.level ?? null,
				model: input.model ?? null,
				source: input.source ?? null,
			}) + '\n'
		);
	} catch {
		// логирование не должно блокировать работу агента
	}
	process.exit(0);
});
