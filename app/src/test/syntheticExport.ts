// Synthetic transport fixtures only. Real files are exercised in the HTTP suite.
const samples = {
  json: '{"synthetic":true}',
  pdf: '%PDF-1.4\nsynthetic\nxref\n0 1\n0000000000 65535 f \ntrailer\n<< /Size 1 >>\nstartxref\n19\n%%EOF\n',
  docx: atob('UEsDBBQAAAAAAAAAIQBE0CGIDAAAAAwAAAATAAAAW0NvbnRlbnRfVHlwZXNdLnhtbDxzeW50aGV0aWMvPlBLAwQUAAAAAAAAACEARNAhiAwAAAAMAAAAEQAAAHdvcmQvZG9jdW1lbnQueG1sPHN5bnRoZXRpYy8+UEsBAhQAFAAAAAAAAAAhAETQIYgMAAAADAAAABMAAAAAAAAAAAAAAIABAAAAAFtDb250ZW50X1R5cGVzXS54bWxQSwECFAAUAAAAAAAAACEARNAhiAwAAAAMAAAAEQAAAAAAAAAAAAAAgAE9AAAAd29yZC9kb2N1bWVudC54bWxQSwUGAAAAAAIAAgCAAAAAeAAAAAAA'),
};
export function sampleSize(format:keyof typeof samples){return samples[format].length;}
export async function syntheticExport(raw:string,stem='clinical-note',override?:string){
  const {format,document}=JSON.parse(raw) as {format:keyof typeof samples;document?:string};
  const mime={json:'application/json',pdf:'application/pdf',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'};
  const content=btoa(override??samples[format]);
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw+'\0'+content));
  return {filename:stem+(document?'-'+document:'')+'.'+format,mime_type:mime[format],content_base64:content,
    export_sha256:Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')};
}
