import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
// Bundle the worker as JavaScript so the existing offline policy precaches it.
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?worker&url';
import { samples, type Sample } from './score-document';

GlobalWorkerOptions.workerSrc = workerUrl;

type PdfItem = import('pdfjs-dist/types/src/display/api').TextItem;
type Marker = import('pdfjs-dist/types/src/display/api').TextMarkedContent;

// Only Emergency's marked Arabic lines have a guaranteed source order.
// Markers contain no words or numbers. Read all text from the text items.
function logicalItems(items:(PdfItem|Marker)[]) {
  const result:PdfItem[]=[];
  let line:string[]|undefined;
  let anchor:PdfItem|undefined;
  let depth=0;
  for(const item of items){
    if('str' in item){
      if(!line) result.push(item);
      else if(item.str){
        anchor??=item;
        line.push(item.str);
      }
    }else if(item.type==='endMarkedContent'){
      if(line && --depth===0){
        if(anchor) result.push({...anchor,str:line.join('')});
        line=undefined;
        anchor=undefined;
      }
    }else{
      const tag='tag' in item ? item.tag : undefined;
      if(line){
        depth++;
        if(tag==='EmergencyArSpace') line.push(' ');
      }else if(tag==='EmergencyArLine'){
        line=[];
        depth=1;
      }
    }
  }
  if(line) throw new Error('PDF incompleto.');
  return result;
}

export async function readPdf(file:File, signal:AbortSignal):Promise<Sample[]> {
  const data = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  const task = getDocument({data, useSystemFonts:false});
  const cancel = () => { void task.destroy(); };
  signal.addEventListener('abort',cancel,{once:true});
  try {
    const pdf = await task.promise;
    if (pdf.numPages > 40) throw new Error('Seleccione un informe de hasta 40 páginas.');
    const blocks:Sample[] = [];
    let totalItems=0;
    for (let n=1;n<=pdf.numPages;n++) {
      signal.throwIfAborted();
      const page = await pdf.getPage(n);
      const content = await page.getTextContent();
      totalItems+=content.items.length;
      if(totalItems>50000) throw new Error("Informe demasiado extenso.");
      let items=content.items;
      if(items.some(item=>'str' in item && /[\u0600-\u06ff]/u.test(item.str))){
        const marked=await page.getTextContent({includeMarkedContent:true, disableNormalization:true});
        signal.throwIfAborted();
        const extra=Math.max(0,marked.items.length-items.length);
        totalItems+=extra;
        if(totalItems>50000) throw new Error("Informe demasiado extenso.");
        if(marked.items.some(i=>'tag' in i && i.tag==='EmergencyArLine')) items=logicalItems(marked.items);
      }
      const rows = new Map<number,{x:number;width:number;text:string}[]>();
      for (const item of items) {
        if (!('str' in item) || !item.str.trim()) continue;
        const y = Math.round(item.transform[5]);
        const row = rows.get(y) ?? [];
        row.push({x:item.transform[4],width:item.width,text:item.str});
        rows.set(y,row);
      }
      const lines = [...rows.entries()].sort(([a],[b])=>b-a).map(([,row])=>
        row.sort((a,b)=>a.x-b.x).map((item,i)=>{
          const prev=row[i-1];
          const gap=prev ? item.x-prev.x-prev.width : 0;
          return (gap>0.7?' ':'')+item.text;
        }).join(''));
      blocks.push(...samples(lines.join('\n'),`Página ${n}`).map(block=>({...block,pageNumber:n})));
      page.cleanup();
    }
    return blocks;
  } finally {
    signal.removeEventListener('abort',cancel);
    await task.destroy();
  }
}

