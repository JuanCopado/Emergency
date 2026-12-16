"""Static export labels only. Clinical content is preserved verbatim."""

import json
from pathlib import Path

DOCUMENT_COPY = json.loads((Path(__file__).resolve().parents[1] / "qa" / "document-labels.json").read_text(encoding="utf8"))
# Review describes the UI labels only. Keep the warning if status and copy disagree.
DRAFT_LANGUAGES = {
    code for code, entry in DOCUMENT_COPY.items()
    if entry.get("review") != "maintained" or "draft" in entry
}


EXPORT_TRANSLATIONS = {
    "Nota Clínica de Apoio ao Diagnóstico": {"en": "Clinical note for diagnostic support", "zh": "诊断支持病历"},
    "Relatório profissional": {"en": "Professional report", "zh": "专业报告"},
    "Contexto clínico": {"en": "Clinical context", "zh": "临床背景"},
    "História clínica": {"en": "Clinical history", "zh": "病史"},
    "Antecedentes pessoais": {"en": "Past medical history", "zh": "既往病史"},
    "Medicação habitual": {"en": "Regular medication", "zh": "日常用药"},
    "Alergias": {"en": "Allergies", "zh": "过敏史"},
    "História da doença atual": {"en": "History of present illness", "zh": "现病史"},
    "Evolução / linha temporal": {"en": "Course / timeline", "zh": "病程与时间线"},
    "Exame objetivo": {"en": "Examination", "zh": "体格检查"},
    "Meios complementares de diagnóstico": {"en": "Additional investigations", "zh": "辅助检查"},
    "Problemas ativos": {"en": "Active problems", "zh": "当前问题"},
    "Síntese clínica": {"en": "Clinical synthesis", "zh": "临床摘要"},
    "Diagnósticos prováveis": {"en": "Likely diagnoses", "zh": "可能诊断"},
    "Diagnóstico diferencial": {"en": "Differential diagnosis", "zh": "鉴别诊断"},
    "Diagnósticos a não perder": {"en": "Diagnoses that must not be missed", "zh": "不应遗漏的诊断"},
    "Exames complementares sugeridos": {"en": "Suggested investigations", "zh": "建议检查"},
    "Tratamento sugerido": {"en": "Suggested treatment", "zh": "建议治疗"},
    "Destino / reavaliação": {"en": "Disposition / reassessment", "zh": "去向与复评"},
    "Dados a esclarecer / contradições": {"en": "Data to clarify / contradictions", "zh": "待澄清资料与矛盾"},
    "Limitações": {"en": "Limitations", "zh": "局限性"},
    "Privacidade e validação": {"en": "Privacy and validation", "zh": "隐私与验证"},
    "Classificação inclui menções não confirmadas": {"en": "Classification includes unconfirmed mentions", "zh": "分类包含未经确认的表述"},
    "nível dependente de confirmação": {"en": "level dependent on confirmation", "zh": "级别取决于后续确认"},
    "inclui menções por confirmar": {"en": "includes mentions awaiting confirmation", "zh": "包含待确认的表述"},
    "Pontos da regra: {unconfirmed_points} de menções por confirmar e {remaining_points} dos restantes achados.": {"en": "Rule points: {unconfirmed_points} from unconfirmed mentions and {remaining_points} from the remaining findings.", "zh": "规则分值：未经确认的表述贡献 {unconfirmed_points} 分，其余发现贡献 {remaining_points} 分。"},
    "Proveniência": {"en": "Provenance", "zh": "来源"},
    "Informe oficial / dados extraídos": {"en": "Official report / extracted data", "zh": "正式报告与提取数据"},
    "Interpretação IA": {"en": "AI interpretation", "zh": "人工智能解读"},
    "Achados": {"en": "Findings", "zh": "发现"},
    "Impressão": {"en": "Impression", "zh": "印象"},
    "Módulos fonte": {"en": "Source modules", "zh": "来源模块"},
    "Motivo de admissão / queixa principal": {"en": "Reason for admission / chief complaint", "zh": "入院原因与主诉"},
    "Estado basal": {"en": "Baseline status", "zh": "基础状态"},
    "Antecedentes cirúrgicos": {"en": "Past surgical history", "zh": "既往手术史"},
    "Conciliação / discrepâncias de medicação": {"en": "Medication reconciliation / discrepancies", "zh": "用药核对与差异"},
    "Contexto social / fonte": {"en": "Social context / source", "zh": "社会背景与信息来源"},
    "Sinais vitais seriados": {"en": "Serial vital signs", "zh": "连续生命体征"},
    "Analítica": {"en": "Laboratory tests", "zh": "实验室检查"},
    "Gasometria": {"en": "Blood gas", "zh": "血气分析"},
    "ECG": {"en": "ECG", "zh": "心电图"},
    "Radiografia (Rx)": {"en": "Radiography (X-ray)", "zh": "X线检查"},
    "TC / RM": {"en": "CT / MRI", "zh": "CT与磁共振"},
    "Ecografia / POCUS": {"en": "Ultrasound / POCUS", "zh": "超声与床旁超声"},
    "Microbiologia": {"en": "Microbiology", "zh": "微生物检查"},
    "Outros MCDT": {"en": "Other investigations", "zh": "其他检查"},
    "Outros exames complementares": {"en": "Other investigations", "zh": "其他检查"},
    "Outra imagem": {"en": "Other imaging", "zh": "其他影像"},
    "Validação médica e privacidade": {"en": "Medical review and privacy", "zh": "医学复核与隐私"},
    "General": {"en": "General", "zh": "一般情况"},
    "Neurológico": {"en": "Neurologic", "zh": "神经系统"},
    "Respiratório": {"en": "Respiratory", "zh": "呼吸系统"},
    "Cardiovascular": {"en": "Cardiovascular", "zh": "心血管系统"},
    "Abdómen": {"en": "Abdomen", "zh": "腹部"},
    "Pele/feridas": {"en": "Skin/wounds", "zh": "皮肤与伤口"},
    "Extremidades": {"en": "Extremities", "zh": "四肢"},
    "Outros": {"en": "Other", "zh": "其他"},
    "anos": {"en": "years", "zh": "岁"},
    "meses": {"en": "months", "zh": "个月"},
    "não documentada": {"en": "not documented", "zh": "未记录"},
    "ID pseudónimo do episódio": {"en": "Pseudonymous encounter ID", "zh": "就诊化名标识"},
    "Idade": {"en": "Age", "zh": "年龄"},
    "Sexo": {"en": "Sex", "zh": "性别"},
    "Origem": {"en": "Origin", "zh": "来源"},
    "Transferência": {"en": "Transfer", "zh": "转诊"},
    "Estado funcional": {"en": "Functional status", "zh": "功能状态"},
    "Estado cognitivo": {"en": "Cognitive status", "zh": "认知状态"},
    "Contexto domiciliário": {"en": "Living context", "zh": "居住情况"},
    "Sem alergias conhecidas (texto literal: «{statement}»).": {"en": "No known allergies (literal text: «{statement}»).", "zh": "无已知过敏史（原文：«{statement}»）。"},
    "Estado de alergias incerto na fonte (texto literal: «{statement}»).": {"en": "Allergy status uncertain in the source (literal text: «{statement}»).", "zh": "来源中过敏状态不确定（原文：«{statement}»）。"},
    "Alergias desconhecidas ou não registadas na fonte (texto literal: «{statement}»); confirmar antes de prescrever.": {"en": "Allergies unknown or not recorded in the source (literal text: «{statement}»); confirm before prescribing.", "zh": "来源中过敏史未知或未记录（原文：«{statement}»）；开具处方前请确认。"},
    "Alergias não documentadas; confirmar revisão.": {"en": "Allergies not documented; confirm review.", "zh": "未记录过敏史；请确认复核。"},
    "Alergias sem registo nos campos estruturados; verificar as alergias do relatório antes de prescrever.": {"en": "Allergies not recorded in structured fields; check the allergies in the report before prescribing.", "zh": "结构化字段未记录过敏史；处方前请核对报告中的过敏信息。"},
    "Tomado do texto do episódio (citação literal)": {"en": "Taken from the episode text (literal quote)", "zh": "取自病历文本（原文引用）"},
    "sem registo nos campos estruturados; consultar o relatório": {"en": "not recorded in structured fields; see the report", "zh": "结构化字段未记录；请查看报告"},
    "Modo de privacidade": {"en": "Privacy mode", "zh": "隐私模式"},
    "Revisão clínica": {"en": "Clinical review", "zh": "临床复核"},
    "Função do revisor": {"en": "Reviewer role", "zh": "复核者角色"},
    "Validado em": {"en": "Reviewed at", "zh": "复核时间"},
    "sim": {"en": "yes", "zh": "是"},
    "não": {"en": "no", "zh": "否"},
    "não registado": {"en": "not recorded", "zh": "未记录"},
    "Os ficheiros clínicos originais não são incorporados no documento exportado por defeito.": {"en": "Original clinical files are not included in the exported document by default.", "zh": "默认情况下，导出的文档不包含原始临床文件。"},
    "a favor": {"en": "supporting findings", "zh": "支持发现"},
    "contra": {"en": "opposing findings", "zh": "相反发现"},
    "falta discriminar": {"en": "missing discriminating data", "zh": "缺少鉴别资料"},
}


def export_label(language, text):
    if language in DRAFT_LANGUAGES:
        labels = DOCUMENT_COPY[language]
        localized = {"Relatório profissional": "report", "Motivo de admissão / queixa principal": "chief"}
        if text in localized:
            return labels[localized[text]]
        # The simulation banner explicitly identifies untranslated portions.
        language = "en"
    return EXPORT_TRANSLATIONS.get(text, {}).get(language, text)
