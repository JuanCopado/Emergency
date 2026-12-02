// Operator-controlled, opt-in QA output. Never imported by the application.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function writeFinalTextEvidence(payload, filename = 'APP_PAYLOAD.json') {
  const directory = process.env.EMERGENCY_FINAL_TEXT_EVIDENCE_DIR;
  if (!directory) return;
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, filename), JSON.stringify(payload, null, 2) + '\n');
}
