import {useTranslation} from 'react-i18next';
import {textDirection} from '../i18n';
import {guideExtensionNotice,useGuideExpiry} from './guideValidity';

/** Visible while the guide is current only by an owner extension: the evidence was not reviewed again. */
export function EvidenceExtensionNotice({id,lang}:{id:string|undefined;lang?:string}){
  const {i18n}=useTranslation();
  useGuideExpiry(id);
  const notice=guideExtensionNotice(id,lang??(i18n.resolvedLanguage??'es').split('-')[0]!);
  if(!notice)return null;
  return <p role="note" data-evidence-extension={id} data-translation-status={notice.review} lang={notice.lang} dir={textDirection(notice.lang)}
    className="rounded-xl border border-warn p-3 font-semibold">
    {notice.text.split(/(\d{4}-\d{2}-\d{2})/).map((part,i)=>i%2?<bdi key={i} dir="ltr" className="whitespace-nowrap">{part}</bdi>:part)}</p>;
}
