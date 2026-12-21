// Run when the nightly review's Claude step failed: reads its execution file, says why in one error annotation and in the job
// summary (where the owner reads it without opening the log). The decision is classifyFailure in nightly-review-lib.mjs.
import { appendFileSync, readFileSync } from 'node:fs';
import { classifyFailure } from './nightly-review-lib.mjs';

let exec = null;
try { exec = JSON.parse(readFileSync(process.env.EXECUTION_FILE ?? '', 'utf8')); } catch { /* no file, or not JSON: classified as unknown */ }
const { kind, message } = classifyFailure(exec);
console.log(`::error title=Nightly review (${kind})::${message}`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Nightly review failed: ${kind}\n\n${message}\n`);
