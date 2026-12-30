import { printedRows } from './resultDisplay';
import { documentDisplay, useDisplayCountry } from '../lib/displayDecimal';
import { useTranslation } from 'react-i18next';
import { verifiedExport } from '../lib/verifiedExport';
import { useClinicalUi } from '../i18n/useClinicalUi';
import { localRevisionHeaders } from '../lib/individualTransport';
import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { pediatricCatalog, type Fields } from './catalog';

export type PediatricReport = {snapshot: Fields; sections: [string, string[]][]};
export default function PediatricExport({report, calculation, result}: {report:PediatricReport; calculation:Fields; result:Fields}) {
  const ui = useClinicalUi();
  const country = useDisplayCountry();
  const language = useTranslation().i18n.language;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const mounted = useRef(false);
  const revision=useRef(0);
  const payload={calculation:{...calculation,source_revision:pediatricCatalog.source_revision},expected_result:result};
  const snapshot=JSON.stringify(payload);
  const reportKey=JSON.stringify(report);
  useLayoutEffect(()=>{
    revision.current++;
    mounted.current=true;
    setBusy(false);
    setError('');
    return ()=>{mounted.current=false;};
  },[snapshot,reportKey,country,language]);
  async function download(format:'json'|'pdf'|'docx') {
    const request=++revision.current;
    const current=()=>mounted.current && request===revision.current;
    const body=JSON.stringify({...payload,format,...documentDisplay(language,format)});
    setBusy(true);setError('');
    try {
      const base=(import.meta.env.VITE_CLINICAL_NOTE_API_BASE??'').replace(/\/$/,'');
      const response=await fetch(`${base}/api/pediatric-outpatient/export`, {method:'POST',headers:{'Content-Type':'application/json',...localRevisionHeaders()},cache:'no-store',body});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||`Error ${response.status}`);
      if(!current())return;
      const {blob,filename}=await verifiedExport(body,data,format,'pediatric-result');
      if(!current())return;
      const url=URL.createObjectURL(blob);
      const anchor=document.createElement('a');anchor.href=url;anchor.download=filename;anchor.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    } catch(e) {if(current())setError(e instanceof Error?e.message:String(e));}
    finally {if(current())setBusy(false);}
  }
  function displayed(heading: string, rows: string[]) {
    if (heading === 'Resultado canónico') return printedRows(rows,report.snapshot.result,language,true);
    if (heading === 'Datos utilizados') return printedRows(rows,report.snapshot.inputs,language,false);
    return rows;
  }
  const content=<>{report.sections.map(([heading,paragraphs],i)=><section key={i}><h3 className="font-bold mt-4">{heading}</h3>{displayed(heading,paragraphs).map((p,j)=><p className="whitespace-pre-wrap break-words" key={j}>{p}</p>)}</section>)}</>;
  return <div className="space-y-3 border-t border-border pt-3" aria-label={ui("Exportación pediátrica")}>
    <p className="text-sm text-muted">{ui("Contenido clínico y exportaciones canónicas en el idioma de la fuente; traducción clínica integral pendiente.")}</p>
    <p>{ui("Exportación del resultado y sus alertas · YELLOW · CLINICALLY_PENDING")}</p>
    <div className="flex flex-wrap gap-2">{(['json','pdf','docx'] as const).map(f=><button key={f} className="btn-ghost" disabled={busy} onClick={()=>void download(f)}>{ui("Exportar")} {f.toUpperCase()}</button>)}<button className="btn-ghost" onClick={()=>window.print()}>{ui("Imprimir resultado")}</button></div>
    {error&&<p role="alert">{error}</p>}
    <details><summary className="cursor-pointer underline">{ui("Ver contenido íntegro de la exportación")}</summary><div data-testid="pediatric-export-content">{content}</div></details>
    {createPortal(<article className="pediatric-print-sheet" aria-hidden="true">{content}</article>,document.body)}
  </div>;
}
