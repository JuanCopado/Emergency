import { summary } from './productSummary';

const label = {
  es: ['Revisión documental · adultos · sin validar','Indicación y vía','Dosis de referencia','Preparación y administración','Precauciones','Consultar el original antes de usar. No cubre todas las contraindicaciones, interacciones ni ajustes.'],
  pt: ['Revisão documental · adultos · por validar','Indicação e via','Dose de referência','Preparação e administração','Precauções','Consulte o original antes de utilizar. Não abrange todas as contraindicações, interações ou ajustes.'],
};

export function ProductReview({reg,product,lang}:{reg:string;product:string;lang:string}) {
  if (lang!=='es' && lang!=='pt') return null;
  const info=summary(reg,product,lang);
  if (!info) return null;
  const l=label[lang];
  return <details className="rounded-lg border border-amber-500 p-3">
    <summary className="cursor-pointer font-semibold">{l[0]} · {reg?'ES':'PT'}</summary>
    <p className="my-2 font-bold">{l[5]}</p>
    <dl>{info.map((v,i)=><div className="mb-2" key={i}><dt className="font-bold">{l[i+1]}</dt><dd>{v}</dd></div>)}</dl>
    <a className="underline" href={reg ? `https://cima.aemps.es/cima/dochtml/ft/${reg}/FT_${reg}.html` : 'https://extranet.infarmed.pt/INFOMED-fo/'} target="_blank" rel="noreferrer">{reg?'AEMPS · FT '+reg:'INFARMED · RCM · '+product} · §§ 4.1–4.5, 6.2, 6.6</a>
  </details>;
}
