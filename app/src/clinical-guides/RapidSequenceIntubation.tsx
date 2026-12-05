import { Link } from 'react-router-dom';
import { medicineForms, rsiSources, rsiText, stepSources, type RsiSource } from './rsiContent';
import './rsi.css';

function Citations({ sources }: { sources: readonly RsiSource[] }) {
  return <sup className="rsi-cites" dir="ltr">
    {rsiSources.map((ref, index) => sources.includes(ref.key) &&
      <a href={`#rsi-ref-${ref.key}`} key={ref.key} aria-label={ref.label}>[{index + 1}]</a>
    )}
  </sup>;
}

export function RapidSequenceIntubation({ lang }: { lang: string }) {
  const requested = lang.toLowerCase().split('-')[0];
  const locale = requested === 'es' || requested === 'pt' ? requested : 'en';
  const copy = rsiText[locale];
  const format = new Intl.NumberFormat(locale === 'pt' ? 'pt-PT' : locale);
  const steps = [0, 1, 2, 3, 4, 5] as const;
  const drugs = [0, 1, 2, 3] as const;
  return <section className="rsi-learning" data-testid="guide-learning" lang={locale} dir="ltr" aria-labelledby="rsi-title">
    {locale !== requested && <p className="text-sm text-muted">English · clinical summary</p>}
    <h2 id="rsi-title">{copy.heading}</h2>
    <p>{copy.scope} <Citations sources={['sccm','das']}/></p>
    <h3>{copy.sequence}</h3>
    <ol data-testid="guide-learning-steps" className="rsi-steps">
      {steps.map(i => <li key={i}><strong>{copy.steps[i][0]}</strong><p>{copy.steps[i][1]} <Citations sources={stepSources[i]}/></p></li>)}
    </ol>
    <h3>{copy.choice}</h3>
    <p>{copy.drugContext}</p>
    <table className="rsi-drugs"><thead><tr>{copy.drugHeaders.map(h => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>
      {drugs.map(i => {
        const [name, detail] = copy.medicines[i];
        const form = medicineForms[i];
        return <tr key={name}><th scope="row">{name}</th><td>{form.dose.map(n => format.format(n)).join('–')} mg/kg</td><td>{detail} <Citations sources={form.sources}/></td></tr>;
      })}
    </tbody></table>
    <p className="rsi-caution">{copy.caution} <Citations sources={['acep','sccm']}/></p>
    <figure className="rsi-rescue"><figcaption>{copy.rescue} <Citations sources={['das','puma']}/></figcaption><p className="rsi-question">{copy.question}</p>
      <ul>{copy.paths.map(([outcome, response]) => <li key={outcome}><strong>{outcome}</strong><p>{response}</p></li>)}</ul>
    </figure>
    <Link to="/guides/pediatric-airway-rsi" className="underline">{copy.peds}</Link>
    <section data-testid="guide-learning-references" className="rsi-refs"><h3>{copy.refs}</h3><ol>
      {rsiSources.map(ref => <li id={`rsi-ref-${ref.key}`} key={ref.key}><a href={ref.url} target="_blank" rel="noreferrer">{ref.label}</a></li>)}
    </ol></section>
  </section>;
}
