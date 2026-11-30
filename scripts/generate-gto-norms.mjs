#!/usr/bin/env node
/**
 * Одноразовый генератор `src/lib/gto/norms.json` из официальной таблицы
 * нормативов ГТО-М (XLSX).
 *
 * Использование:
 *   node scripts/generate-gto-norms.mjs "/path/to/Нормативы ГТО-М новые.xlsx"
 *
 * Скрипт нужен только для обновления нормативов. В рантайме приложение
 * читает уже сгенерированный JSON и не зависит от XLSX.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as XLSX from 'xlsx';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = resolve(__dirname, '../src/lib/gto/norms.json');

const sourcePath = process.argv[2];
if (!sourcePath) {
	console.error('Укажите путь к XLSX с нормативами');
	process.exit(1);
}

const workbook = XLSX.read(readFileSync(sourcePath), { type: 'buffer' });
const sheet = workbook.Sheets[workbook.SheetNames[0]];
const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, blankrows: false });

/** Число из ячейки: пустое, «-» и мусор → null. */
function num(value) {
	if (value === null || value === undefined || value === '') return null;
	if (typeof value === 'string' && value.trim() === '-') return null;
	const parsed = Number(String(value).replace(',', '.'));
	if (!Number.isFinite(parsed)) return null;
	return Math.round(parsed * 1e6) / 1e6;
}

function text(value) {
	return value === null || value === undefined ? '' : String(value).trim();
}

const norms = [];

for (let i = 1; i < rows.length; i++) {
	const row = rows[i];
	if (!Array.isArray(row) || row.length < 21) continue;

	const medal = text(row[2]).toUpperCase();
	const sex = text(row[3]);
	const age = text(row[1]);
	if (!medal || !sex || !age) continue;

	norms.push({
		step: num(row[0]),
		age,
		sex,
		medal,
		conflictTime: num(row[4]),
		conflictAccuracy: num(row[5]),
		decisionTime: num(row[6]),
		decisionAccuracy: num(row[7]),
		shortTime: num(row[8]),
		shortAccuracy: num(row[9]),
		figuresTime: num(row[12]),
		figuresAccuracy: num(row[13]),
		munsterberg: num(row[14]),
		motorRight: num(row[15]),
		motorLeft: num(row[16]),
		balance: num(row[17]),
		maze: num(row[18]),
		delayed: num(row[19]),
		logic: num(row[20])
	});
}

if (norms.length === 0) {
	console.error('Не удалось прочитать ни одной строки нормативов');
	process.exit(1);
}

writeFileSync(OUT_PATH, `${JSON.stringify(norms, null, '\t')}\n`, 'utf8');
console.log(`Записано ${norms.length} строк в ${OUT_PATH}`);
