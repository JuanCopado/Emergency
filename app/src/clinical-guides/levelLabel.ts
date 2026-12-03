export function levelLabel(level:string,lang?:string){
 if(lang!=='es'&&lang!=='pt')return level;
 return level.replace('ADVANCED',lang==='pt'?'Avançado':'Avanzado').replace('CORE','Básico').replace('SPECIALIST','Especialista').replace('/PED',' · Pediatría').replace('/POCUS',' · POCUS');
}
