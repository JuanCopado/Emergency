// Notice only (interface and exported documents). The reviewed Spanish clinical text must stay byte-for-byte unchanged.
export const PARTIAL_LANGUAGE_NOTICE:Readonly<Record<string,string>>={
  en:'Partial proposal in Spanish. Clinical translation pending.',
  pt:'Proposta parcial em espanhol. Tradução clínica pendente.',
  zh:'部分建议为西班牙语。临床翻译待审核。',
  fr:'Proposition partielle en espagnol. Traduction clinique en attente.',
  de:'Teilvorschlag auf Spanisch. Klinische Übersetzung ausstehend.',
  it:'Proposta parziale in spagnolo. Traduzione clinica in attesa.',
  ru:'Неполное предложение на испанском языке. Клинический перевод ожидается.',
  ja:'部分的な提案はスペイン語です。臨床翻訳は保留中です。',
  ko:'부분 제안은 스페인어로 작성되었습니다. 임상 번역은 대기 중입니다.',
  hi:'आंशिक प्रस्ताव स्पेनी भाषा में है। चिकित्सीय अनुवाद लंबित है।',
  tr:'Kısmi öneri İspanyolcadır. Klinik çeviri bekleniyor.',
  id:'Usulan parsial dalam bahasa Spanyol. Terjemahan klinis masih tertunda.',
  ar:'المقترح الجزئي باللغة الإسبانية. الترجمة السريرية قيد الانتظار.',
};

/** Notice for a document in `language` carrying the Spanish partial proposal; none for Spanish. */
export function partialLanguageNotice(language:string|undefined):string|null{
  const code=(language||'es').split('-')[0]?.toLowerCase()??'es';
  if(code==='es')return null;
  const own=Object.hasOwn(PARTIAL_LANGUAGE_NOTICE,code)?PARTIAL_LANGUAGE_NOTICE[code]:undefined;
  return own??PARTIAL_LANGUAGE_NOTICE.en??null;
}
