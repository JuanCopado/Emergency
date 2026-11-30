/**
 * FAST pharmacological synonyms (ES/PT/EN/ZH), kept apart from the canonical catalogues: they only help the text
 * resolver find a drug that already exists in drugs.json, the acute contracts or the pediatric catalogue. They never
 * add a drug, a dose or a preparation. Terms are lower case and unaccented, as the resolver folds the text.
 */

/** drugs.json ids (adult infusion calculator). */
export const ADULT_DRUG_ALIASES: Record<string, string[]> = {
  norepinephrine: ['noradrenalina', 'norepinefrina', 'noradrenaline', 'levophed', '去甲肾上腺素'],
  vasopressin: ['vasopresina', 'argipresina', '血管加压素', '加压素'],
  epinephrine: ['adrenalina', 'epinefrina', 'adrenaline', '肾上腺素'],
  dopamine: ['dopamina', '多巴胺'],
  dobutamine: ['dobutamina', '多巴酚丁胺'],
  milrinone: ['milrinona', '米力农'],
  levosimendan: ['levossimendano', '左西孟旦'],
  phenylephrine: ['fenilefrina', '去氧肾上腺素', '苯肾上腺素'],
  'angiotensin-ii': ['angiotensina ii', 'angiotensina 2', '血管紧张素ii', '血管紧张素 ii'],
  fentanyl: ['fentanilo', 'fentanil', '芬太尼'],
  remifentanil: ['remifentanilo', 'remifentanil', '瑞芬太尼'],
  morphine: ['morfina', '吗啡'],
  hydromorphone: ['hidromorfona', '氢吗啡酮'],
  propofol: ['propofol', '丙泊酚'],
  dexmedetomidine: ['dexmedetomidina', '右美托咪定'],
  midazolam: ['midazolam', '咪达唑仑'],
  ketamine: ['ketamina', 'cetamina', '氯胺酮'],
};

/** Acute-contract drugs, keyed by the folded first word of the catalogue drug name. */
export const ACUTE_DRUG_ALIASES: Record<string, string[]> = {
  adrenalina: ['epinefrina', 'epinephrine', 'adrenaline', '肾上腺素'],
  amiodarona: ['amiodarone', '胺碘酮'],
  insulina: ['insulin', '胰岛素'],
  protamina: ['protamine', '鱼精蛋白'],
  idarucizumab: ['praxbind', '依达赛珠单抗'],
  fenitoina: ['phenytoin', '苯妥英'],
  fosfenitoina: ['fosphenytoin', '磷苯妥英'],
  valproato: ['valproate', 'valproico', '丙戊酸'],
  levetiracetam: ['keppra', '左乙拉西坦'],
  lorazepam: ['劳拉西泮'],
  diazepam: ['地西泮'],
  midazolam: ['咪达唑仑'],
};

/** Pediatric catalogue ids (English INN ids). */
export const PEDIATRIC_ALIASES: Record<string, string[]> = {
  albendazole: ['albendazol', '阿苯达唑'], amoxicillin: ['amoxicilina', '阿莫西林'], 'amoxicillin-clavulanate': ['amoxicilina clavulanico', 'amoxicilina-clavulanico', 'amoxicilina clavulanato', 'amoxicilina e acido clavulanico', '阿莫西林克拉维酸'],
  azithromycin: ['azitromicina', '阿奇霉素'], 'budesonide-formoterol': ['budesonida formoterol'], cefalexin: ['cefalexina', '头孢氨苄'], cetirizine: ['cetirizina', '西替利嗪'], chloramphenicol: ['cloranfenicol'],
  ciclesonide: ['ciclesonida'], ciprofloxacin: ['ciprofloxacino', '环丙沙星'], 'ciprofloxacin-dexamethasone': ['ciprofloxacino dexametasona'], clarithromycin: ['claritromicina'],
  clindamycin: ['clindamicina', '克林霉素'], clotrimazole: ['clotrimazol'], desloratadine: ['desloratadina'], dexamethasone: ['dexametasona', '地塞米松'], dimeticone: ['dimeticona'],
  'docusate-sodium': ['docusato'], epinephrine: ['adrenalina', 'epinefrina', '肾上腺素'], fexofenadine: ['fexofenadina'], 'fluticasone-propionate': ['fluticasona'],
  hydrocortisone: ['hidrocortisona', '氢化可的松'], ibuprofen: ['ibuprofeno', '布洛芬'], ivermectin: ['ivermectina', '伊维菌素'], ketotifen: ['ketotifeno'], lactulose: ['lactulosa'], loratadine: ['loratadina', '氯雷他定'],
  'low-osmolarity-oral-rehydration-solution': ['rehidratacion oral', 'solucion de rehidratacion oral', 'reidratacao oral', '口服补液盐'], 'macrogol-3350-electrolytes': ['macrogol'],
  mebendazole: ['mebendazol', '甲苯咪唑'], 'methylprednisolone-aceponate': ['metilprednisolona aceponato'], 'mometasone-furoate': ['mometasona'], montelukast: ['孟鲁司特'], mupirocin: ['mupirocina'],
  nitrofurantoin: ['nitrofurantoina'], olopatadine: ['olopatadina'], ondansetron: ['昂丹司琼'], oseltamivir: ['奥司他韦'], paracetamol: ['对乙酰氨基酚'], permethrin: ['permetrina'], 'phenazone-lidocaine': ['fenazona lidocaina'],
  phenoxymethylpenicillin: ['fenoximetilpenicilina', 'penicilina v'], praziquantel: ['prazicuantel'], prednisolone: ['prednisolona', '泼尼松龙'], 'pyrantel-pamoate': ['pirantel'], salbutamol: ['沙丁胺醇'],
  trimethoprim: ['trimetoprima', 'trimetoprim'], 'trimethoprim-sulfamethoxazole': ['cotrimoxazol', 'trimetoprima sulfametoxazol', 'trimetoprim sulfametoxazol', '复方磺胺甲噁唑'],
  'azelastine-fluticasone-propionate': ['azelastina fluticasona'],
};

export const isCjk = (text: string) => /\p{Script=Han}/u.test(text);
