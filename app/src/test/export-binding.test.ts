import {verifiedExport} from '../lib/verifiedExport';
import {syntheticExport} from './syntheticExport';
import {expect, it, vi, afterEach} from 'vitest';
import {exportClinicalNote} from '../clinical-note/api';
import type {ClinicalNotePayload} from '../clinical-note/types';

afterEach(()=>vi.unstubAllGlobals());
it('never returns an unrelated text file for a requested clinical PDF',async()=>{
  vi.stubGlobal('fetch',async()=>Response.json({filename:'wrong.txt',mime_type:'text/plain',content_base64:btoa('unrelated')}));
  await expect(exportClinicalNote({} as ClinicalNotePayload,'pdf')).rejects.toThrow();
});

it.each(['json','pdf','docx'] as const)('binds %s to the original request, name, type and bytes',async format=>{
  const raw=JSON.stringify({format,synthetic:'á β'});
  const data=await syntheticExport(raw,'pediatric-result');
  const read=(value:unknown,body=raw)=>verifiedExport(body,value,format,'pediatric-result');
  expect((await read(data)).blob.size).toBeGreaterThan(0);
  for(const bad of [null,{}, {...data,filename:'../'+data.filename},{...data,mime_type:'text/plain'},
    {...data,export_sha256:''},{...data,content_base64:data.content_base64.slice(0,-4)},
    await syntheticExport(raw,'pediatric-result','%PDF-1.4'),
    await syntheticExport(raw,'pediatric-result','PK\x03\x04'),
    await syntheticExport(raw,'pediatric-result','%PDF-1.4\ntruncated\nstartxref\n19\n%%EOF\n'),
    await syntheticExport(raw,'pediatric-result','{}')]){
    await expect(read(bad)).rejects.toThrow('Invalid backend response');
  }
  await expect(read(data,raw.replace('β','X'))).rejects.toThrow();
});
