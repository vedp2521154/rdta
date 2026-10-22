// Split only at top-level semicolons; quoted SQL and function bodies are retained.
export function sqlStatements(sql) {
  const statements = []; let start = 0, quote = null, dollar = null, line = false, block = 0;
  for (let i = 0; i < sql.length; i++) {
    const c = sql[i], n = sql[i + 1];
    if (line) { if (c === '\n') line = false; continue; }
    if (block) { if (c === '/' && n === '*') { block++; i++; } else if (c === '*' && n === '/') { block--; i++; } continue; }
    if (dollar) { if (sql.startsWith(dollar, i)) { i += dollar.length - 1; dollar = null; } continue; }
    if (quote) { if (c === quote) { if (n === quote) i++; else quote = null; } continue; }
    if (c === '-' && n === '-') { line = true; i++; continue; }
    if (c === '/' && n === '*') { block = 1; i++; continue; }
    if (c === "'" || c === '"') { quote = c; continue; }
    if (c === '$') { const match = sql.slice(i).match(/^\$(?:[A-Za-z_][A-Za-z_0-9]*)?\$/); if (match) { dollar = match[0]; i += dollar.length - 1; continue; } }
    if (c === ';') { statements.push(sql.slice(start, i).trim()); start = i + 1; }
  }
  if (quote || dollar || block) throw new Error('Unterminated SQL input');
  const tail = sql.slice(start).trim(); if (tail) statements.push(tail);
  return statements.filter(Boolean);
}
export const withoutLeadingComments = sql => sql.replace(/^(?:\s|--[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)+/, '').trim();
