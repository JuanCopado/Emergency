"""Run from an isolated checkout of the audited SHA. Only temporary test/config files are materialized."""
import pathlib,subprocess,sys,unittest
root=pathlib.Path.cwd()
out=root/'evidence/c47'
audit='53419e57b327042b8c969a48f01453be94f3e185'
new=['app/c46.audit.config.ts','app/src/clinical-note/integration/demographicFill.c46.test.ts','app/src/test/c46-demographics-provenance.test.tsx','app/src/treatment-plans/episodePlanFacts.c46.test.ts','app/src/treatment-plans/episodePlanFacts.c46-final.test.ts','clinical/tests/test_c46_integrity_regressions.py']
created=[]
try:
 for f in new:
  p=root/f
  with p.open('xb') as dest:
   created.append(p)
   dest.write(subprocess.check_output(['git','show',audit+':'+f]))
 p=root/'app/src/test/c47-additional.test.tsx'
 with p.open('xb') as dest:
  created.append(p);dest.write((out/'additional.test.tsx.txt').read_bytes())
 ui=['src/test/c47-additional.test.tsx','src/test/f4-demographics-fill.test.tsx','src/clinical-note/integration/demographicFill.test.ts','src/treatment-plans/episodePlanFacts.f3.test.ts','src/treatment-plans/episodePlanFacts.reconciliation.test.ts','src/treatment-plans/evidenceRefs.test.ts','src/test/clinical-note-therapy.test.tsx',*(f[4:] for f in new if f.startswith('app/src'))]
 with (out/'frontend.txt').open('w',encoding='utf-8') as log:
  front=subprocess.run(['node','app/node_modules/vitest/vitest.mjs','run',*ui,'--root','app','--config','c46.audit.config.ts','--maxWorkers=2'],stdout=log,stderr=subprocess.STDOUT).returncode
 sys.path[:0]=[str(root/'clinical/tests'),str(root/'clinical/scripts')]
 names=['test_canonical_references','test_clinical_note_demographics_provenance','test_privacy_document_guardrails','test_therapeutic_plan_workflow','test_c46_integrity_regressions']
 with (out/'backend.txt').open('w',encoding='utf-8') as log:
  result=unittest.TextTestRunner(stream=log,verbosity=2).run(unittest.defaultTestLoader.loadTestsFromNames(names))
 print('vitest exit',front,'backend failures',len(result.failures),'backend errors',len(result.errors))
 sys.exit(int(bool(front or not result.wasSuccessful())))
finally:
 for p in created:p.unlink()
