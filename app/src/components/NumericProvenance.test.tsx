import {act,cleanup,render,screen} from '@testing-library/react';
import {afterEach,expect,it} from 'vitest';
import i18n,{LANGUAGES} from '../i18n';
import {NumericProvenance} from './NumericProvenance';
import labels from '../../../clinical/qa/numeric-provenance-labels.json';
const entry={schema:'clinical-decimal/v1' as const,whole:'70',fraction:'125',unit:'kg',origin:{kind:'validated_text' as const,raw:'70.1250'}};
afterEach(cleanup);
it.each(LANGUAGES)('$code: source representation and unit are visible in printable result content',async({code})=>{
 await act(()=>i18n.changeLanguage(code));render(<NumericProvenance entries={{weight:entry}}/>);
 const row=screen.getByText('weight: 70.1250 → 70.125 kg');expect(row).toHaveAttribute('dir','ltr');
 const owner=row.closest('[data-numeric-provenance]');expect(owner).toBeVisible();expect(owner).toHaveAttribute('data-translation-status','machine_draft_unreviewed');
 const copy=labels[code as keyof typeof labels];
 expect(screen.getByText(copy.title)).toBeVisible();expect(screen.getByRole('note')).toHaveTextContent(copy.pending);
 expect(owner).toHaveTextContent(copy.fields.weight);
});
