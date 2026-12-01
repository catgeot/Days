import { readFileSync } from 'node:fs';

export function extractToolkitGuideFromInsertSql(sqlText) {
  const marker = '$guide$';
  const start = sqlText.indexOf(marker);
  if (start === -1) throw new Error('missing $guide$ block');
  const afterStart = sqlText.indexOf('\n', start) + 1;
  const end = sqlText.indexOf(`${marker}::jsonb`, afterStart);
  if (end === -1) throw new Error('missing $guide$::jsonb terminator');
  const json = sqlText.slice(afterStart, end).trim();
  return JSON.parse(json);
}

export function readToolkitGuideFromInsertFile(filePath) {
  return extractToolkitGuideFromInsertSql(readFileSync(filePath, 'utf8'));
}