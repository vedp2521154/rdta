import { readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import nextEnv from '@next/env';
import { sqlStatements, withoutLeadingComments } from './lib/sql-statements.mjs';

// Explicit development-only test command. Every fixture, extension and assertion
// runs inside one transaction which ends in ROLLBACK. Never resets a database.
nextEnv.loadEnvConfig(process.cwd());
const cli = resolve('node_modules/supabase/dist/supabase.js');
const run = args => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', maxBuffer: 8_000_000 });
const parse = output => { const first = output.indexOf('{'), last = output.lastIndexOf('}'); return JSON.parse(output.slice(first, last + 1)); };
const projects = run(['projects', 'list', '--output', 'json']);
if (projects.status !== 0) throw new Error('Cannot verify linked development project');
const list = JSON.parse(projects.stdout);
const ref = readFileSync('supabase/.temp/project-ref', 'utf8').trim();
const project = list.find(p => p.id === ref);
const configuredRef = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname.split('.')[0];
if (ref !== configuredRef || project?.name !== 'rdta-website-dev') throw new Error('Refusing fixtures outside the verified RDTA development project');

const seed = sqlStatements(readFileSync('supabase/seed.sql', 'utf8')).filter(s => !/^(begin|commit|rollback)$/i.test(withoutLeadingComments(s))).join(';\n');
const chosen = process.argv.slice(2);
const files = readdirSync('supabase/tests/database').filter(f => f.endsWith('.sql') && (!chosen.length || chosen.includes(f))).sort();
if (!files.length) throw new Error('No matching database tests');
mkdirSync('supabase/.temp', { recursive: true });
const results = [];
for (const file of files) {
  // The staff suite creates its own fixtures and can run alongside published site settings.
  const seedStatements = file === 'staff_authorization_test.sql' ? '' : `${seed};`;
  const test = sqlStatements(readFileSync(`supabase/tests/database/${file}`, 'utf8'));
  const body = [];
  for (const sql of test) {
    const clean = withoutLeadingComments(sql);
    if (!clean || /^(begin|commit|rollback)$/i.test(clean)) continue;
    if (/^select\b/i.test(clean)) {
      body.push(`insert into pg_temp.rdta_test_output select to_jsonb(q)::text from (${clean}) q;`);
      if (/^select\s+(?:no_plan|plan)\(/i.test(clean)) body.push('grant all on all tables in schema pg_temp to anon, authenticated; grant all on all sequences in schema pg_temp to anon, authenticated;');
    } else body.push(sql + ';');
  }
  const script = `begin;
set local statement_timeout='90s';
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
create temporary table rdta_test_output(result text);
grant insert,select on pg_temp.rdta_test_output to anon,authenticated;
${seedStatements}
select set_config('rdta.seed_mode','off',true);
${body.join('\n')}
reset role;
do $check$ declare failures text; passed integer; begin
 select string_agg(result,E'\n') into failures from pg_temp.rdta_test_output where result ~ '(not ok [0-9]|Looks like you|No tests run)';
 select count(*) into passed from pg_temp.rdta_test_output where result ~ '"ok [0-9]';
 if failures is not null then raise exception 'RDTA test failures: %', failures; end if;
 if passed=0 then raise exception 'No passing assertions were captured'; end if;
end $check$;
rollback;`;
  const path = resolve('supabase/.temp/rollback-tests.sql');
  writeFileSync(path, script);
  const outcome = run(['db', 'query', '--linked', '--file', path, '--output', 'json']);
  rmSync(path, { force: true });
  const passed = outcome.status === 0;
  const assertionCount = test.filter(sql => /^select\s+(?:has_function|has_table|has_column|ok|is|isnt|alike|throws_ok|lives_ok)\s*\(/i.test(withoutLeadingComments(sql))).length;
  results.push({ file, passed, assertionCount, rollbackOnly: true });
  console.log(`${passed ? 'PASS' : 'FAIL'} ${file} (rollback-only)`);
  if (!passed) {
    // SQL contains only synthetic fixtures, never operator credentials.
    const safeError = (outcome.stderr || outcome.stdout).replace(/https?:\/\/\S+/g, '[URL omitted]');
    console.error(safeError.slice(-14000));
  } else { parse(outcome.stdout); }
}
const reportPath = resolve(process.env.RDTA_DATABASE_TEST_REPORT || 'docs/verification/DATABASE_WORKFLOWS_2026-10-22.json');
mkdirSync(dirname(reportPath), { recursive: true });
writeFileSync(reportPath, JSON.stringify({ date: new Date().toISOString().slice(0, 10), environment: 'verified development project', rollbackOnly: true, providerLoginVerified: false, results }, null, 2) + '\n');
process.exitCode = results.every(r => r.passed) ? 0 : 1;
