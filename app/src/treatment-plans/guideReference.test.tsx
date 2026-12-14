import {describe,it,expect,afterEach,vi} from 'vitest';
import {MemoryRouter} from 'react-router-dom';
import {cleanup,render,screen,fireEvent,within,waitFor} from '@testing-library/react';
import {guideKeys,guideReference} from './guideReference';
import {planDocumentText} from './planDocument';
import GuidePlans from './GuidePlans';
import i18n from '../i18n';
import titles from '../clinical-guides/titles.json';
import paths from '../clinical-guides/decisionPaths.json';

const clear={blocking:false,conflicts:[],needsReview:[]};
afterEach(()=>{cleanup();vi.restoreAllMocks();document.body.classList.remove('print-plan-document');});
describe('IMP-12 · consulta inicial sin prescripción',()=>{
  it.each(guideKeys)('conserva ambas alternativas sin elegir ni generar una orden en %s',key=>{
    const doc=guideReference(key);
    expect(doc.mode).toBe('REFERENCIA');
    expect(doc.decisions.map(d=>d.detail)).toEqual(paths[key].es.slice(1));
    expect(doc.treatments).toEqual([]);
    expect(doc.sources.some(s=>s.url===paths[key].reference)).toBe(true);
    expect(doc.monitoring.length*doc.destination.length*doc.precautions.length).toBeGreaterThan(0);
    expect(planDocumentText(doc)).not.toContain('PLAN CLÍNICO COMPLETO');
    expect(planDocumentText(doc)).toContain('runtime_allowed=false');
    expect(guideReference(key,Date.UTC(2100,1)).pending.join(' ')).toContain('vencida');
  });
  it('no arrastra decisiones al cambiar de guía ni de episodio y limita la impresión a la referencia',async()=>{
    await i18n.changeLanguage('es');
    const view=(version:number)=><MemoryRouter><GuidePlans key={version} episode={{...clear,blocking:true}}/></MemoryRouter>;
    const {rerender}=render(view(1));
    expect(guideKeys).toHaveLength(6);
    const print=vi.spyOn(window,'print').mockImplementation(()=>{});
    for(const id of guideKeys){
      fireEvent.click(screen.getByRole('button',{name:titles[id][0]!}));
      const ref=within(screen.getByTestId('reference-plan-document'));
      expect(ref.getByText(paths[id].es[1]!,{exact:false})).toBeVisible();
      expect(screen.getByText(/Hay datos pendientes o contradictorios/)).toBeVisible();
      expect(document.querySelector('[data-plan-document="PLAN_INDIVIDUAL"]')).toBeNull();
    }
    fireEvent.click(screen.getByRole('button',{name:'Imprimir / guardar PDF (A4)'}));
    await waitFor(()=>expect(print).toHaveBeenCalledOnce());
    expect(document.querySelector('[data-print-document]')).toHaveTextContent(paths['tension-pneumothorax'].es[1]!);
    fireEvent(window,new Event('afterprint'));
    rerender(view(2));
    expect(screen.queryByTestId('reference-plan-document')).toBeNull();
  });
  it('exige abrir expresamente el original fuera de español',async()=>{
    await i18n.changeLanguage('pt');
    render(<MemoryRouter><GuidePlans episode={clear}/></MemoryRouter>);
    fireEvent.click(screen.getByRole('button',{name:titles['tension-pneumothorax'][1]!}));
    expect(screen.getByTestId('reference-plan-document')).not.toBeVisible();
    await i18n.changeLanguage('es');
  });
});
