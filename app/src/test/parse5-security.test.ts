// @vitest-environment node
import {expect,it} from 'vitest';
import {parse,parseFragment,serialize} from 'parse5';

it('CVE-2026-133245: malformed surrogate input cannot throw from HTML parsing',()=>{
 const malformed=String.fromCharCode(0xdc00,0xdc00);
 expect(()=>parse(malformed)).not.toThrow();
 expect(()=>parseFragment(malformed)).not.toThrow();
});
it('the dependency update preserves literal quantities, units and mixed-direction source text',()=>{
 const literal='70.1250 kg · 1.000 mmol/L · 0,5 mL · العربية';
 const html=`<span dir="auto">${literal}</span>`;
 expect(serialize(parseFragment(html))).toBe(html);
});
