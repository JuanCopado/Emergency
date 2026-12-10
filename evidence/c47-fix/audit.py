"""Run from an isolated checkout. Write audit evidence outside that checkout."""
import argparse,hashlib,json,pathlib,subprocess,sys,unittest
P=argparse.ArgumentParser()
P.add_argument('--sha',required=True)
P.add_argument('--out',required=True,type=pathlib.Path)
args=P.parse_args()
root=pathlib.Path.cwd()
out=args.out.resolve()
assert not out.is_relative_to(root)
out.mkdir(parents=True,exist_ok=True)
def git(*args):
    return subprocess.check_output(['git',*args],text=True).strip()
def verify():
    if git('rev-parse','HEAD')!=args.sha or git('status','--porcelain','--untracked-files=no'):
        raise RuntimeError('Audited SHA or tracked files changed')
verify()
src=['test/c47-additional.test.tsx','test/f4-demographics-fill.test.tsx','test/c46-demographics-provenance.test.tsx','test/clinical-note-therapy.test.tsx','clinical-note/integration/demographicFill.test.ts','clinical-note/integration/demographicFill.c46.test.ts','treatment-plans/episodePlanFacts.f3.test.ts','treatment-plans/episodePlanFacts.c46.test.ts','treatment-plans/episodePlanFacts.c46-final.test.ts','treatment-plans/episodePlanFacts.reconciliation.test.ts','treatment-plans/evidenceRefs.test.ts','clinical-note/integration/engine.test.ts','clinical-note/integration/engine.defects.test.ts','clinical-note/integration/engine.c43.test.ts','treatment-plans/hcPlanSimulation.test.ts']
commands={
 'frontend':['node','app/node_modules/vitest/vitest.mjs','run',*['src/'+s for s in src],'--root','app','--config','c46.audit.config.ts','--maxWorkers=2'],
 'types':['node','app/node_modules/typescript/bin/tsc','-b','app','--noEmit'],
 'export':[sys.executable,'evidence/c46-final/audit_export_guards.py']}
codes={}
for name,cmd in commands.items():
    with (out/(name+'.txt')).open('wb') as log:
        codes[name]=subprocess.run(cmd,stdout=log,stderr=subprocess.STDOUT).returncode
sys.path[:0]=[str(root/'clinical/scripts'),str(root/'clinical/tests')]
names=['test_c46_integrity_regressions','test_canonical_references','test_clinical_note_demographics_provenance','test_therapeutic_plan_workflow','test_privacy_document_guardrails','test_clinical_note_provenance']
with (out/'backend.txt').open('w',encoding='utf-8') as log:
    result=unittest.TextTestRunner(stream=log,verbosity=2).run(unittest.defaultTestLoader.loadTestsFromNames(names))
codes['backend']=0 if result.wasSuccessful() else 1
verify()
(out/'verification.json').write_text(json.dumps({'audited_sha':args.sha,'exit_codes':codes,'backend_tests':result.testsRun,'runtime_allowed':False,'log_sha256':{n:hashlib.sha256((out/(n+'.txt')).read_bytes()).hexdigest() for n in codes}},indent=2)+'\n')
sys.exit(int(any(codes.values())))
