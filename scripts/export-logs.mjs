// Экспорт сессий Claude Code этого проекта для сдачи (скилл .claude/skills/release).
// Без зависимостей: node scripts/export-logs.mjs [--until=ISO-время] [папка-транскриптов]
// --until — граница PROMPTS.md: запросы после неё (обсуждение после упаковки) не включаются.
// Пишет logs/sessions/*.md, logs/prompts.export.json, logs/usage.json и PROMPTS.md.
// Персональные данные заменяются пометками [REDACTED:…].
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { basename, join } from 'node:path';

const ROOT = process.cwd();
const SLUG = ROOT.replace(/[^a-zA-Z0-9]/g, '-');
const ARGS = process.argv.slice(2);
const UNTIL = ARGS.find((a) => a.startsWith('--until='))?.slice('--until='.length) ?? null;
const SRC = ARGS.find((a) => !a.startsWith('--')) ?? join(homedir(), '.claude', 'projects', SLUG);
const OUT = join(ROOT, 'logs', 'sessions');
const CLIP = 1500;

// ---- вычистка

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const HOME = homedir();
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
/** Служебные адреса — не персональные данные (noreply в Co-Authored-By, git@github.com в SSH-адресе). */
const NOT_PERSONAL = ['noreply', 'git'];
const USER_RE = new RegExp(escapeRe(userInfo().username), 'gi');

/** Части имени из локальной части git-email (например, имя и фамилия) — тоже персональные данные. */
const NAME_RES = (() => {
	try {
		const local = execSync('git config user.email', { encoding: 'utf8' }).trim().split('@')[0];
		return local
			.split(/[._+-]/)
			.filter((p) => p.length >= 4)
			.map((p) => new RegExp(escapeRe(p), 'gi'));
	} catch {
		return [];
	}
})();

/** Порядок важен: сначала целые значения (каталог, email, логин), потом части имени внутри остатка. */
function redact(text) {
	const base = text
		.replaceAll(HOME, '[REDACTED:home]')
		.replace(EMAIL, (m) => (NOT_PERSONAL.includes(m.split('@')[0]) ? m : '[REDACTED:email]'))
		.replace(USER_RE, '[REDACTED:user]');
	return NAME_RES.reduce((t, re) => t.replace(re, '[REDACTED:name]'), base);
}

// ---- время: локальное, с явным смещением

function localTime(iso) {
	const d = new Date(iso);
	const off = -d.getTimezoneOffset();
	const p = (n) => String(n).padStart(2, '0');
	const sign = off >= 0 ? '+' : '-';
	const tz = `UTC${sign}${Math.floor(Math.abs(off) / 60)}${off % 60 ? `:${p(Math.abs(off) % 60)}` : ''}`;
	return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())} (${tz})`;
}

// ---- чтение транскриптов

function readJsonl(file) {
	return readFileSync(file, 'utf8')
		.split('\n')
		.filter(Boolean)
		.map((line) => {
			try {
				return JSON.parse(line);
			} catch {
				return null;
			}
		})
		.filter(Boolean);
}

function clip(text, max = CLIP) {
	return text.length > max ? `${text.slice(0, max)}\n… [обрезано: ещё ${text.length - max} символов]` : text;
}

function blockText(content) {
	if (typeof content === 'string') return content;
	if (!Array.isArray(content)) return JSON.stringify(content);
	return content
		.map((b) => (b.type === 'text' ? b.text : b.type === 'image' ? '[изображение]' : JSON.stringify(b)))
		.join('\n');
}

const SYSTEM_PREFIXES = ['<task-notification>', '<agent-message', '<local-command-caveat>', '<system-reminder>'];

/** Markdown-экспорт одной сессии или субагента. */
function renderSession(entries, title, meta = '') {
	const out = [`# ${title}`, ''];
	if (meta) out.push(meta, '');
	const first = entries.find((e) => e.timestamp);
	const last = [...entries].reverse().find((e) => e.timestamp);
	if (first) out.push(`Начало: ${localTime(first.timestamp)} · конец: ${localTime(last.timestamp)}`, '');
	for (const e of entries) {
		if (!e.timestamp || e.isMeta) continue;
		const ts = localTime(e.timestamp);
		if (e.type === 'user') {
			const c = e.message?.content;
			if (typeof c === 'string') {
				const label = c.startsWith('<command-name>')
					? 'Команда'
					: c.startsWith('<local-command-stdout>')
						? 'Вывод команды'
						: SYSTEM_PREFIXES.some((p) => c.startsWith(p))
							? 'Системное уведомление'
							: 'Пользователь';
				out.push(`## ${ts} · ${label}`, '', '~~~~text', c, '~~~~', '');
			} else if (Array.isArray(c)) {
				for (const b of c) {
					if (b.type === 'tool_result') {
						out.push(`### ${ts} · ↳ результат инструмента`, '', '~~~~text', clip(blockText(b.content)), '~~~~', '');
					} else if (b.type === 'text') {
						out.push(`## ${ts} · Пользователь`, '', '~~~~text', b.text, '~~~~', '');
					}
				}
			}
		} else if (e.type === 'assistant') {
			const model = e.message?.model ?? '?';
			for (const b of e.message?.content ?? []) {
				if (b.type === 'text' && b.text.trim()) {
					out.push(`## ${ts} · Claude (${model})`, '', b.text, '');
				} else if (b.type === 'tool_use') {
					out.push(`### ${ts} · → ${b.name}`, '', '~~~~json', clip(JSON.stringify(b.input, null, 1)), '~~~~', '');
				}
			}
		}
	}
	return redact(out.join('\n'));
}

// ---- запросы пользователя

function between(text, start, end) {
	const i = text.indexOf(start);
	if (i < 0) return null;
	const rest = text.slice(i + start.length);
	const j = end ? rest.indexOf(end) : -1;
	return (j >= 0 ? rest.slice(0, j) : rest).trim();
}

/** Инструменты, чей результат содержит ответ пользователя. */
const USER_REPLY_TOOLS = ['AskUserQuestion', 'ExitPlanMode'];

function collectPrompts(entries, session) {
	const prompts = [];
	const toolNames = new Map();
	for (const e of entries) {
		if (e.type !== 'assistant') continue;
		for (const b of e.message?.content ?? []) if (b.type === 'tool_use') toolNames.set(b.id, b.name);
	}
	const nextModel = (idx) => entries.slice(idx + 1).find((e) => e.type === 'assistant' && e.message?.model !== '<synthetic>')?.message?.model ?? null;
	entries.forEach((e, idx) => {
		if (e.type !== 'user' || e.isMeta || e.isSidechain) return;
		const c = e.message?.content;
		const base = { ts: e.timestamp, local: localTime(e.timestamp), session, version: e.version ?? null };
		if (typeof c === 'string') {
			if (c.startsWith('<command-name>')) {
				const name = between(c, '<command-name>', '</command-name>');
				const args = between(c, '<command-args>', '</command-args>') ?? '';
				const stdoutEntry = entries.slice(idx + 1, idx + 3).find((x) => typeof x.message?.content === 'string' && x.message.content.startsWith('<local-command-stdout>'));
				const stdout = stdoutEntry ? between(stdoutEntry.message.content, '<local-command-stdout>', '</local-command-stdout>') : '';
				prompts.push({ ...base, kind: 'command', model: null, text: `${name}${args ? ` ${args}` : ''}`, note: stdout });
				return;
			}
			if (c.startsWith('<local-command-stdout>') || SYSTEM_PREFIXES.some((p) => c.startsWith(p))) return;
			prompts.push({ ...base, kind: 'prompt', model: nextModel(idx), text: c });
		} else if (Array.isArray(c)) {
			for (const b of c) {
				if (b.type !== 'tool_result' || !USER_REPLY_TOOLS.includes(toolNames.get(b.tool_use_id))) continue;
				const t = blockText(b.content);
				const answer = between(t, 'Your questions have been answered: ', '. You can now continue');
				const feedback = between(t, 'To tell you how to proceed, the user said:\n', '\n\nNote:');
				if (answer) prompts.push({ ...base, kind: 'answer', model: nextModel(idx), text: answer });
				else if (feedback) prompts.push({ ...base, kind: 'plan-feedback', model: nextModel(idx), text: feedback });
			}
		}
	});
	return prompts;
}

// ---- токены

function addUsage(totals, entries) {
	const seen = new Set();
	for (const e of entries) {
		if (e.type !== 'assistant' || !e.message?.usage) continue;
		const model = e.message.model;
		if (!model || model === '<synthetic>') continue;
		const key = e.requestId ?? e.message.id;
		if (seen.has(key)) continue;
		seen.add(key);
		const u = e.message.usage;
		const t = (totals[model] ??= { input: 0, output: 0, cacheCreation: 0, cacheRead: 0, requests: 0 });
		t.input += u.input_tokens ?? 0;
		t.output += u.output_tokens ?? 0;
		t.cacheCreation += u.cache_creation_input_tokens ?? 0;
		t.cacheRead += u.cache_read_input_tokens ?? 0;
		t.requests += 1;
	}
}

// ---- ручные записи (claude.ai, Claude Design)

function manualPrompts(file) {
	if (!existsSync(file)) return [];
	return readFileSync(file, 'utf8')
		.split(/^## /m)
		.filter((chunk) => chunk.trim())
		.map((chunk) => {
			const [head, ...body] = chunk.split('\n');
			const [when, tool, model] = head.split(' · ').map((s) => s.trim());
			return {
				ts: new Date(when.replace(' ', 'T')).toISOString(),
				local: localTime(new Date(when.replace(' ', 'T')).toISOString()),
				session: '—',
				version: null,
				kind: 'manual',
				tool,
				model: (model ?? '').replace(/^модель:\s*/, ''),
				text: body.join('\n').trim(),
			};
		});
}

const KIND = {
	prompt: 'запрос',
	command: 'команда Claude Code',
	answer: 'ответ на уточняющие вопросы (AskUserQuestion)',
	'plan-feedback': 'правки к плану (ответ на ExitPlanMode)',
	manual: 'запрос (перенесён вручную из logs/prompts-manual.md)',
};

function renderPrompts(prompts) {
	const out = [
		'# PROMPTS — Dream-driver',
		'',
		'Все запросы, которые я отправлял ИИ, в порядке отправки. Текст дословный, переносы строк сохранены.',
		'Сгенерировано `node scripts/export-logs.mjs` из транскриптов Claude Code (`logs/sessions/`) и ручных записей',
		'`logs/prompts-manual.md` (claude.ai / Claude Design — их транскриптов нет в локальных логах).',
		'',
		'- Время — локальное (UTC+6). Модель — та, что ответила на запрос (из транскрипта).',
		...(UNTIL ? [`- Включены запросы до упаковки результата (${localTime(new Date(UNTIL).toISOString())}); последующее обсуждение отправки не включено.`] : []),
		'- Персональные данные заменены пометками `[REDACTED:email|home|user|name]`, остальной текст не менялся.',
		'- Системные уведомления (`<task-notification>`, `<agent-message>` — отчёты субагентов и фоновых задач)',
		'  не являются запросами пользователя и сюда не включены; они есть в экспорте сессий.',
		'- Передаваемые файлы и инструкции: Claude Code сам подгружает `CLAUDE.md`; в запросах упоминаются',
		'  `docs/brief.md`, `TASK.md`, `docs/PLAN.md`, `docs/design/` — все лежат в архиве по этим путям.',
		'  Брифинги субагентам — первые сообщения в `logs/sessions/<сессия>/agent-*.md`.',
		'',
	];
	prompts.forEach((p, i) => {
		const tool = p.kind === 'manual' ? p.tool : `Claude Code ${p.version ?? ''}`.trim();
		const model = p.model ?? '—';
		out.push(`## ${i + 1}. ${p.local}`, '');
		out.push(`- Инструмент: ${tool}`, `- Модель: ${model}`, `- Сессия: ${p.session}`, `- Вид: ${KIND[p.kind]}`, '');
		out.push('~~~~text', p.text, '~~~~', '');
		if (p.note) out.push(`Ответ CLI: \`${p.note}\``, '');
	});
	return redact(out.join('\n'));
}

// ---- main

mkdirSync(OUT, { recursive: true });
const sessions = readdirSync(SRC).filter((f) => f.endsWith('.jsonl'));
const usage = {};
let prompts = [];

for (const file of sessions) {
	const id = basename(file, '.jsonl');
	const entries = readJsonl(join(SRC, file));
	writeFileSync(join(OUT, `${id}.md`), renderSession(entries, `Сессия ${id}`));
	addUsage(usage, entries);
	prompts = prompts.concat(collectPrompts(entries, id));

	const subDir = join(SRC, id, 'subagents');
	if (!existsSync(subDir)) continue;
	mkdirSync(join(OUT, id), { recursive: true });
	for (const sub of readdirSync(subDir).filter((f) => f.endsWith('.jsonl'))) {
		const agentId = basename(sub, '.jsonl');
		const metaFile = join(subDir, `${agentId}.meta.json`);
		const meta = existsSync(metaFile) ? JSON.parse(readFileSync(metaFile, 'utf8')) : {};
		const subEntries = readJsonl(join(subDir, sub));
		const metaLine = `Тип: ${meta.agentType ?? '?'} · задача: ${meta.description ?? '?'} · модель: ${meta.model ?? 'по умолчанию'} · effort: ${meta.effort ?? 'по умолчанию'}`;
		writeFileSync(join(OUT, id, `${agentId}.md`), renderSession(subEntries, `Субагент ${agentId}`, metaLine));
		addUsage(usage, subEntries);
	}
}

// Сырые логи хуков тоже идут в архив — вычищаем их на месте.
for (const raw of ['prompts.jsonl', 'events.jsonl']) {
	const file = join(ROOT, 'logs', raw);
	if (existsSync(file)) writeFileSync(file, redact(readFileSync(file, 'utf8')));
}

prompts = prompts.concat(manualPrompts(join(ROOT, 'logs', 'prompts-manual.md')));
prompts.sort((a, b) => a.ts.localeCompare(b.ts));
if (UNTIL) prompts = prompts.filter((p) => p.ts <= new Date(UNTIL).toISOString());

writeFileSync(join(ROOT, 'logs', 'prompts.export.json'), redact(JSON.stringify(prompts, null, 2)) + '\n');
writeFileSync(join(ROOT, 'logs', 'usage.json'), JSON.stringify(usage, null, 2) + '\n');
writeFileSync(join(ROOT, 'PROMPTS.md'), renderPrompts(prompts));

console.log(`sessions: ${sessions.length}, prompts: ${prompts.length}, models: ${Object.keys(usage).join(', ')}`);
