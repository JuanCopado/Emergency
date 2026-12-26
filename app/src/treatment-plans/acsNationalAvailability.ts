/** National reference only; single reading recorded on 20/12/2026
 * from CIMA (AEMPS) and Infomed (INFARMED). Never selects a treatment.
 * Rendered only for the declared country profile; with no profile, or a
 * country without recorded entries, nothing is shown. */
export const acsNationalAvailability = [
  {country:'ES',group:'fibrinolysis',text:'Reteplasa · España · autorización revocada el 21/10/2024, no comercializada · CIMA · consultado el 20/12/2026 · lectura única'},
  {country:'PT',group:'fibrinolysis',text:'Reteplasa · Portugal · revocada el 26/01/2024, no comercializada · Infomed · consultado el 20/12/2026 · lectura única'},
  {country:'ES',group:'fibrinolysis',text:'Estreptoquinasa · España · sin presentación sistémica comercializada localizada · CIMA · consultado el 20/12/2026 · lectura única'},
  {country:'PT',group:'fibrinolysis',text:'Estreptoquinasa · Portugal · Streptase revocada el 16/06/2014, no comercializada · Infomed · consultado el 20/12/2026 · lectura única'},
  {country:'ES',group:'cangrelor',text:'Cangrelor · España · comercializado · CIMA · consultado el 20/12/2026 · lectura única'},
  {country:'PT',group:'cangrelor',text:'Cangrelor · Portugal · autorizado, no comercializado · Infomed · consultado el 20/12/2026 · lectura única'},
] as const;
