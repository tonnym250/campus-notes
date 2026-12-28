'use strict';

const fs = require('node:fs');

const MAX = {
  ERROR: Number(process.env.MAX_ERROR ?? 0),
  WARNING: Number(process.env.MAX_WARNING ?? 5)
};

const report = JSON.parse(
  fs.readFileSync(process.argv[2] || 'semgrep-report.json', 'utf8')
);

if ((report.errors || []).length) {
  console.error('GATE: Semgrep scan errors detected. Failing closed.');
  process.exit(2);
}

const count = { ERROR: 0, WARNING: 0, INFO: 0 };

for (const finding of report.results || []) {
  const severity = finding.extra?.severity || 'INFO';
  count[severity] = (count[severity] || 0) + 1;

  console.log(
    `${severity.padEnd(7)} ${finding.check_id} ${finding.path}:${finding.start?.line}`
  );
}

console.log(`ERROR: ${count.ERROR} (maximum ${MAX.ERROR})`);
console.log(`WARNING: ${count.WARNING} (maximum ${MAX.WARNING})`);

const failed =
  count.ERROR > MAX.ERROR ||
  count.WARNING > MAX.WARNING;

console.log(failed ? 'GATE: FAILED' : 'GATE: PASSED');

process.exit(failed ? 1 : 0);
