import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

/** On paper only, and only when the screen has no sheet of its own (see index.css): it used to come out blank. */
export function PrintUnsupportedNotice() {
  const { t } = useTranslation();
  return createPortal(<p className="print-unsupported" aria-hidden="true" data-testid="print-unsupported">{t('print.unsupported')}</p>, document.body);
}
