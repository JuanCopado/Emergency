import type {prophylaxis} from './guideRegimens';

export function RegimenDetails({profile:p}:{profile:typeof prophylaxis}){
  const line=p.line;
  return <>
    {line&&<p>{line.name} · {line.dose} · {line.route} · {line.timing} {line.administration} {line.condition}</p>}
    <p>{p.detail}</p>
  </>;
}
