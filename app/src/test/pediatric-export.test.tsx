import {LANGUAGES} from '../i18n';
import {renderAt} from './render';
import {syntheticExport} from './syntheticExport';
import {act,fireEvent,render,screen,waitFor,cleanup} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import PediatricExport from '../pediatrics/PediatricExport';

afterEach(()=>{cleanup();vi.restoreAllMocks();});
const props={report:{snapshot:{},sections:[['Resultado',['dosis: 5 mg','YELLOW','CLINICALLY_PENDING']]] as [string,string[]][]},calculation:{regimen_id:'example'},result:{dose_mg:5}};
it('surfaces a server rejection without producing a download',async()=>{
  vi.spyOn(globalThis,'fetch').mockResolvedValue({ok:false,json:async()=>({error:'Calculation changed'})} as Response);
  render(<PediatricExport {...props}/>);fireEvent.click(screen.getByText('Exportar JSON'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Calculation changed');
  expect(screen.getByText('Exportar JSON')).toBeEnabled();
});
it('discards a late download after input changes unmount its snapshot',async()=>{
  let finish!:(value:Response)=>void;
  vi.spyOn(globalThis,'fetch').mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));
  const click=vi.spyOn(HTMLAnchorElement.prototype,'click');
  const view=render(<PediatricExport {...props}/>);fireEvent.click(screen.getByText('Exportar JSON'));
  await waitFor(()=>expect(fetch).toHaveBeenCalledOnce());view.unmount();
  await act(async()=>finish({ok:true,json:async()=>({content_base64:'e30=',filename:'pediatric-result.json',mime_type:'application/json'})} as Response));
  expect(click).not.toHaveBeenCalled();expect(document.querySelector('.pediatric-print-sheet')).toBeNull();
});

it('rejects a file from the previous result without relying on unmount',async()=>{
  vi.spyOn(URL,'createObjectURL').mockReturnValue('blob:synthetic');
  let finish!:()=>void;
  const pending=new Promise<void>(resolve=>{finish=resolve;});
  const click=vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
  vi.spyOn(globalThis,'fetch').mockImplementation(async(_url,init)=>{
    const data=await syntheticExport(String(init?.body),'pediatric-result');
    await pending;
    return Response.json(data);
  });
  const view=render(<PediatricExport {...props}/>);
  fireEvent.click(screen.getByText('Exportar JSON'));
  view.rerender(<PediatricExport {...props} result={{dose_mg:6}}/>);
  await act(async()=>{finish();await pending;});
  fireEvent.click(screen.getByText('Exportar JSON'));
  await waitFor(()=>expect(click).toHaveBeenCalledOnce());
  expect(fetch).toHaveBeenCalledTimes(2);
});
it('does not download a text file returned for JSON',async()=>{
  vi.spyOn(globalThis,'fetch').mockResolvedValue(Response.json({filename:'wrong.txt',mime_type:'text/plain',content_base64:'e30='}));
  const click=vi.spyOn(HTMLAnchorElement.prototype,'click');
  render(<PediatricExport {...props}/>);
  fireEvent.click(screen.getByText('Exportar JSON'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Invalid backend response');
  expect(click).not.toHaveBeenCalled();
});

it.each(LANGUAGES)('$code accepts matching files and rejects a different request',async({code})=>{
  const click=vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
  vi.spyOn(URL,'createObjectURL').mockReturnValue('blob:synthetic');
  let stale=true;
  vi.spyOn(globalThis,'fetch').mockImplementation(async(_url,init)=>
    Response.json(await syntheticExport(String(init?.body)+(stale?' ':''),'pediatric-result')));
  await renderAt('/pediatric',[{path:'/pediatric',element:<PediatricExport {...props}/>}],code);
  const getButton=(ext:string)=>screen.getByRole('button',{name:new RegExp(ext+'$')});
  fireEvent.click(getButton('JSON'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Invalid backend response');
  expect(click).not.toHaveBeenCalled();
  stale=false;
  for(const [index,ext] of ['JSON','PDF','DOCX'].entries()){
    fireEvent.click(getButton(ext));
    await waitFor(()=>expect(click).toHaveBeenCalledTimes(index+1));
    expect(screen.queryByRole('alert')).toBeNull();
  }
});
