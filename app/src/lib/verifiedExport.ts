import {sha256Hex} from '../clinical-note/ocr/sidecarJson';

const types = {
  json: 'application/json',
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};
type Format = keyof typeof types;
function invalid(): never { throw new Error('Invalid backend response'); }

// Structural checks supplement the digest. They are not a PDF or OOXML renderer.
function isWord(binary: string) {
  const end = binary.length - 22;
  if (end < 30 || !binary.startsWith('PK\x03\x04') || binary.slice(end,end+4) !== 'PK\x05\x06') return false;
  const u16 = (i: number) => binary.charCodeAt(i) + 256 * binary.charCodeAt(i+1);
  const u32 = (i: number) => u16(i) + 65536 * u16(i+2);
  const names = new Set<string>();
  const directory = u32(end+16);
  let offset = directory;
  if (offset + u32(end+12) !== end || u16(end+20) !== 0) return false;
  for (let i=0; i<u16(end+10); i++) {
    if (offset+46 > end || binary.slice(offset,offset+4) !== 'PK\x01\x02') return false;
    const length = u16(offset+28);
    const name = binary.slice(offset+46,offset+46+length);
    const local = u32(offset+42);
    if (local+30+length+u16(local+28)+u32(offset+20)>directory ||
        (['word/document.xml','[Content_Types].xml'].includes(name) && (!u32(offset+24)||!u32(offset+20))) ||
        binary.slice(local,local+4) !== 'PK\x03\x04' || u16(local+26)!==length ||
        binary.slice(local+30,local+30+length)!==name || names.has(name)) return false;
    names.add(name);
    offset += 46 + length + u16(offset+30) + u16(offset+32);
  }
  return offset===end && names.has('[Content_Types].xml') && names.has('word/document.xml');
}

function validateFile(binary: string, format: Format) {
  if (format==='pdf') {
    // ReportLab emits a classic xref table. Its offset must still identify that table.
    const end=/startxref\s+(\d+)\s+%%EOF\s*$/.exec(binary);
    if (!binary.startsWith('%PDF-') || !end) invalid();
    const offset=Number(end[1]);
    if (!(offset>0 && offset<end.index) || !/^xref\s+0\s+\d+\s/.test(binary.slice(offset,offset+48)) ||
        !binary.slice(offset,end.index).includes('trailer')) invalid();
  }
  if (format==='docx' && !isWord(binary)) invalid();
  const bytes = Uint8Array.from(binary, c=>c.charCodeAt(0));
  if (format==='json') {
    let parsed;
    try { parsed = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)); }
    catch { invalid(); }
    if (!parsed || typeof parsed!=='object' || Array.isArray(parsed) || !Object.keys(parsed).length) invalid();
  }
  return new Blob([bytes],{type:types[format]});
}

// Bind exact POST bytes to exact returned base64. Detect stale/mixed responses,
// not a malicious server. No patient data in errors, logs or filenames.
export async function verifiedExport(raw: string, result: unknown, format: Format, stem: string) {
  if (!result || typeof result!=='object') invalid();
  const data = result as Record<string, unknown>;
  const content = data.content_base64;
  const filename = stem+'.'+format;
  if (data.filename!==filename || data.mime_type!==types[format] ||
      typeof content!=='string' || !content || typeof data.export_sha256!=='string') invalid();
  const digest = await sha256Hex(new TextEncoder().encode(raw+'\0'+content).buffer);
  if (digest!==data.export_sha256) invalid();
  let binary;
  try { binary=atob(content); } catch { invalid(); }
  if (btoa(binary)!==content) invalid();
  return {filename,blob:validateFile(binary,format)};
}
