"""Reviewed, source-bound acute medication contracts. No frontend dosing rules."""
from pediatric_numbers import MIN_PATIENT_WEIGHT_KG, MAX_PATIENT_WEIGHT_KG


def field(key, label, kind='boolean', **rules):
    if key == 'weight_kg' and kind == 'number':
        rules['minimum'] = max(MIN_PATIENT_WEIGHT_KG, rules.get('minimum', MIN_PATIENT_WEIGHT_KG))
        rules['maximum'] = min(MAX_PATIENT_WEIGHT_KG, rules.get('maximum', MAX_PATIENT_WEIGHT_KG))
    return {'key': key, 'label': label, 'kind': kind, **rules}


def common(route='IV', population='adult'):
    return [
        field('population', 'Población', 'choice', options=['adult', 'pediatric'], expected=population),
        field('route', 'Vía', 'choice', options=['IV', 'IM', 'SC', 'PO'], expected=route),
        field('indication_confirmed', 'Indicación y fase confirmadas por el profesional', expected=True),
        field('allergy_contraindication_present', 'Alergia o contraindicación para esta opción', expected=False),
        field('interaction_reviewed', 'Interacciones, función renal/hepática y embarazo revisados', expected=True),
        field('monitoring_ready', 'Monitorización y medios de rescate disponibles', expected=True),
        field('local_protocol_verified', 'Guía aplicable y contexto de uso verificados', expected=True),
    ]


AMIODARONE = [
    {'id': 'amiodarone-arrest-third', 'label': 'FV/TV sin pulso — después de tres descargas',
     'module': 'adult-cardiac-arrest', 'dose': 300,
     'anchors': ['300 mg IV after a total of three shocks'],
     'fields': [field('shock_count', 'Número de descargas completadas', 'number', expected=3)],
     'administration': '300 mg IV después de un total de tres descargas; seguir ALS y continuar RCP.'},
    {'id': 'amiodarone-arrest-fifth', 'label': 'FV/TV sin pulso — dosis adicional después de cinco descargas',
     'module': 'adult-cardiac-arrest', 'dose': 150,
     'anchors': ['a further 150 mg IV after a total of five shocks'],
     'fields': [field('shock_count', 'Número de descargas completadas', 'number', expected=5),
                field('prior_300mg_given', 'Dosis previa de 300 mg de este algoritmo confirmada', expected=True)],
     'administration': '150 mg IV adicionales después de un total de cinco descargas; continuar ALS.'},
    {'id': 'amiodarone-failed-cardioversion', 'label': 'Con pulso — cardioversión fallida e inestabilidad persistente',
     'module': 'adult-arrhythmias', 'dose': 300,
     'anchors': ['amiodarone 300 mg IV over 10--20 min'],
     'fields': [field('failed_cardioversion_unstable', 'Cardioversión fallida con inestabilidad persistente', expected=True),
                field('duration_min', 'Duración seleccionada (min)', 'number', minimum=10, maximum=20)],
     'administration': '300 mg IV en 10–20 min según protocolo local; volver a intentar cardioversión.'},
    {'id': 'amiodarone-maintenance', 'label': 'Mantenimiento asociado a la carga del circuito de cardioversión',
     'module': 'adult-arrhythmias', 'dose': 900,
     'anchors': ['amiodarone may be followed by 900 mg over 24 h'],
     'fields': [field('loading_pathway_confirmed', 'Carga previa y continuación de este circuito confirmadas', expected=True)],
     'duration_min': 1440,
     'administration': '900 mg durante 24 h en el contexto de continuación descrito; no aplicar a otra indicación.'},
]


def regimens():
    rows = []
    for item in AMIODARONE:
        rows.append({
            **item, 'group': 'amiodarone', 'group_label': 'Amiodarona', 'drug': 'Amiodarona',
            'route': 'IV', 'dose_unit': 'mg', 'model': 'fixed',
            'bundle': 'cardiovascular.md', 'concentration': {'value': 50, 'unit': 'mg/mL', 'role': 'stock'},
            'localization_drug': 'amiodarone',
            'product_anchor': '50 mg/mL; ampoule 3 mL',
            'fields': common() + [field('concentration', 'Concentración del producto (mg/mL; no dilución final)', 'number', expected=50, positive=True),
                                  field('product_verified', 'Presentación exacta y concentración del producto comprobadas', expected=True)] + item['fields'],
            'preparation': None, 'compatibility': None, 'stability': None, 'maximum': None,
            'limitations': ['Diluyente, concentración final, estabilidad y acceso local no especificados en el registro.',
                            'mL extraídos del producto no equivalen a mL de administración ni a mL/h de bomba.',
                            'No hay pauta independiente de FA estable ni de 600 mg/24 h en este contrato.'],
        })
    from acute_reviewed_status import reviewed_contracts as reviewed_status
    from acute_reviewed_anaphylaxis import reviewed_contracts as reviewed_anaphylaxis
    from acute_reviewed_reversal import reviewed_contracts as reviewed_reversal
    # Each reviewed workflow is registered once. The former permanent blocks are
    # retained in Git history, not as competing executable contract definitions.
    rows += insulin_regimens() + sodium_regimens()
    rows += potassium_regimens()
    rows += status_regimens() + reviewed_status(contract, field)
    rows += anaphylaxis_regimens() + reviewed_anaphylaxis(contract, field)
    rows += reversal_regimens() + reviewed_reversal(contract, field)
    if len({row['id'] for row in rows}) != len(rows):
        raise ValueError('Duplicate acute medication contract ID')
    return rows


def contract(rid, label, group, group_label, drug, bundle, module, anchors, fields,
             route='IV', population='adult', **values):
    """Absent clinical values remain absent; callers supply all numeric rules."""
    return {'id': rid, 'label': label, 'group': group, 'group_label': group_label,
            'drug': drug, 'bundle': bundle, 'module': module, 'anchors': anchors,
            'route': route, 'fields': common(route, population) + fields,
            'model': 'fixed', 'dose': None, 'dose_unit': None, 'concentration': None,
            'preparation': None, 'compatibility': None, 'stability': None, 'maximum': None,
            'administration': '', 'limitations': ['Revisión clínica y conciliación local pendientes.'], **values}


def insulin_regimens():
    rows = []
    for suffix, label, key, extra in [
        ('dka', 'DKA — fase inicial', 'dka_or_mixed_initial', [field('dka_or_mixed_confirmed', 'DKA confirmada; no HHS aislado', expected=True), field('glucose_mg_dl', 'Glucosa (mg/dL)', 'number', minimum=250)]),
        ('mixed', 'DKA/HHS mixto — fase inicial', 'dka_or_mixed_initial', [field('dka_or_mixed_confirmed', 'DKA/HHS mixto confirmado', expected=True), field('glucose_mg_dl', 'Glucosa (mg/dL)', 'number', minimum=250)]),
        ('dextrose', 'DKA — glucosa inferior a 250 mg/dL / euglucémica', 'dka_after_glucose_below_250', [field('dka_or_mixed_confirmed', 'DKA o DKA/HHS mixto confirmado', expected=True), field('glucose_mg_dl', 'Glucosa (mg/dL)', 'number', positive=True, exclusive_maximum=250), field('dextrose_started', 'Dextrosa 5–10% y plan de continuación hasta resolución establecidos', expected=True)]),
        ('hhs', 'HHS sin cetosis/acidosis significativa', 'hhs_without_significant_ketosis', [field('hhs_without_ketosis_acidosis', 'HHS confirmado sin cetosis/acidosis significativa', expected=True), field('fluid_osmolality_plan', 'Fluidos iniciales y control seriado de osmolalidad establecidos', expected=True), field('glucose_mg_dl', 'Glucosa actual (mg/dL)', 'number', positive=True)]),
    ]:
        rows.append(contract('insulin-' + suffix, label, 'insulin', 'Insulina / DKA', 'Insulina soluble/regular',
            'renal-metabolic.md', 'diabetic-ketoacidosis-hhs',
            ['0.1 units/kg/h', '0.05 units/kg/h', '100 units in a final volume of 100 mL', 'potassium is above 3.5 mmol/L'],
            [field('weight_kg', 'Peso verificado (kg)', 'number', positive=True),
             field('potassium_mmol_l', 'Potasio previo a insulina (mmol/L)', 'number', exclusive_minimum=3.5),
             field('concentration', 'Concentración final verificada (units/mL)', 'number', expected=1),
             field('preparation_verified', '100 unidades en volumen FINAL de 100 mL de NaCl 0,9%; producto y cebado local verificados', expected=True)] + extra,
            model='insulin', insulin_key=key, dose_unit='units/h',
            concentration={'value': 1, 'unit': 'units/mL', 'role': 'final'},
            preparation='Insulina soluble/regular: 100 unidades en volumen FINAL de 100 mL de NaCl 0,9%; 1 unidad/mL. Cebado según protocolo local.',
            administration='Perfusión IV continua mediante bomba. No es un bolo. Vigilar glucosa, potasio, cetonas, pH, fluidos y osmolalidad según el módulo completo.',
            limitations=['K = 3,5 mmol/L se bloquea conservadoramente: la fuente exige superar 3,5 para iniciar/reanudar; requiere revisión profesional.',
                         'No calcula reposición de potasio ni dosis subcutánea de transición. No suspender por normalización aislada de glucosa.',
                         'Diagnóstico y fase requieren confirmación profesional; no se diagnostican automáticamente con estos campos.']))
    return rows


def sodium_regimens():
    product = [field('concentration', 'Concentración de NaCl (%)', 'number', expected=3),
               field('product_verified', 'Producto NaCl 3% verificado', expected=True)]
    metadata = {'dose_unit': 'mL', 'concentration': {'value': 3, 'unit': '%', 'role': 'ready-to-use'},
                'preparation': 'Producto NaCl 3% verificado; no se calcula preparación desde concentrados.',
                'limitations': ['Bolo con duración finita; no convertir en perfusión continua.',
                                'No predice el cambio de sodio ni autoriza repeticiones automáticas.']}
    return [
        contract('sodium-hyponatremia', 'Hiponatremia con síntomas neurológicos atribuibles',
            'sodium', 'NaCl 3%', 'Cloruro sódico 3%', 'renal-metabolic.md', 'sodium-emergencies',
            ['150 mL sodium chloride 3% IV over 20 min', '10 mmol/L in the first 24 hours', '8 mmol/L in each subsequent 24 hours'],
            product + [field('symptoms_attributable', 'Síntomas neurológicos moderados/graves atribuibles a hiponatremia confirmados', expected=True),
                field('sodium_start_mmol_l', 'Na al inicio de la ventana de corrección (mmol/L)', 'number', positive=True),
                field('sodium_current_mmol_l', 'Na actual (mmol/L)', 'number', positive=True),
                field('correction_window', 'Ventana de corrección', 'choice', options=['first24', 'subsequent24']),
                field('high_ods_risk', 'Riesgo alto de desmielinización osmótica'),
                field('initial_response_reached', 'Ya hubo mejoría clínica o ascenso inicial aproximado de 5 mmol/L', expected=False),
                field('reassessment_ready', 'Reevaluación de síntomas, Na, diuresis y plan de parada/relowering preparados', expected=True)],
            model='volume', dose=150, duration_min=20, sodium_correction=True,
            administration='Bolo de 150 mL IV en 20 min. Reevaluar síntomas y Na; detener bolos rutinarios tras respuesta inicial. Límite acumulado no es objetivo de tratamiento.', **metadata),
        contract('sodium-icp', 'Herniación clínica / crisis de presión intracraneal adulta',
            'sodium', 'NaCl 3%', 'Cloruro sódico 3%', 'neurologic.md', 'traumatic-intracranial-mass-effect',
            ['3% sodium chloride 5 mL/kg IV over 5--20 minutes'],
            product + [field('weight_kg', 'Peso verificado (kg)', 'number', positive=True),
                field('duration_min', 'Duración del bolo (min)', 'number', minimum=5, maximum=20),
                field('herniation_icp_confirmed', 'Herniación clínica / crisis ICP confirmada por el profesional', expected=True),
                field('neurocritical_stop_plan', 'Plan neurocrítico local de límites, reevaluación y repetición verificado', expected=True)],
            model='weight_volume', dose=5,
            administration='Bolo IV 5 mL/kg en 5–20 min; reevaluación neurológica/pupilar inmediata, Na/Cl, función renal y estado hídrico. No pauta continua.', **metadata),
    ]


def status_regimens():
    rows = []
    for key, drug, coefficient, cap, unit, route, anchor, extra in [
        ('lorazepam', 'Lorazepam', .1, 4, 'mg', 'IV', '0.1 mg/kg IV (max 4 mg)', []),
        ('diazepam', 'Diazepam', None, 10, 'mg', 'IV', '0.15--0.2 mg/kg IV (max 10 mg)', [field('dose_mg_kg', 'Dosis elegida según protocolo (mg/kg)', 'number', minimum=.15, maximum=.2)]),
        ('midazolam', 'Midazolam', 10, 10, 'mg', 'IM', '10 mg when >40 kg or 5 mg at 13--40 kg', [field('no_iv_access', 'No hay acceso IV; opción IM seleccionada', expected=True)]),
        ('levetiracetam', 'Levetiracetam', 60, 4500, 'mg', 'IV', '60 mg/kg IV, max 4,500 mg', []),
        ('fosphenytoin', 'Fosfenitoína', 20, 1500, 'mg PE', 'IV', '20 mg PE/kg IV, max 1,500 mg PE', [field('conduction_disease', 'Enfermedad de conducción/bloqueo AV u otra contraindicación cardíaca', expected=False)]),
        ('valproate', 'Valproato sódico', 40, 3000, 'mg', 'IV', '40 mg/kg IV, max 3,000 mg', [field('hepatic_disease', 'Enfermedad hepática significativa', expected=False), field('pregnancy_childbearing_risk', 'Embarazo o potencial gestacional que requiere decisión especializada', expected=False)]),
    ]:
        first = key in ('lorazepam', 'diazepam', 'midazolam')
        stage = ([field('prior_bzd_doses', 'Dosis previas de benzodiacepina: 0 para esta dosis IM inicial única', 'number', expected=0, integer=True)] if key == 'midazolam' else [field('prior_bzd_doses', 'Dosis previas de benzodiacepina documentadas (0 o 1)', 'number', minimum=0, maximum=1, integer=True)]) if first else [field('adequate_bzd_failed', 'Persistencia tras benzodiacepina adecuada confirmada', expected=True)]
        rows.append(contract('status-' + key, ('Primera línea — ' if first else 'Segunda línea — ') + drug,
            'status', 'Status epiléptico', drug, 'neurologic.md', 'status-epilepticus', [anchor],
            [field('weight_kg', 'Peso verificado (kg)', 'number', positive=True, **({'exclusive_minimum': 40} if key == 'midazolam' else {})),
             field('convulsive_status_confirmed', 'Status convulsivo confirmado; causas específicas evaluadas', expected=True),
             field('airway_rescue_ready', 'Soporte respiratorio/rescate preparado', expected=True),
             field('one_option_selected', 'Una sola alternativa elegida para esta fase', expected=True)] + stage + extra,
            route=route, model='fixed' if key == 'midazolam' else 'weight', dose=coefficient, coefficient_field='dose_mg_kg' if coefficient is None else None,
            maximum={'value': cap, 'unit': unit}, dose_unit=unit,
            administration=('Midazolam IM 10 mg como dosis inicial única AES para adulto >40 kg sin acceso IV. No repetir automáticamente ni aplicar a menores pesos; reevaluar y seguir escalada experta.' if key == 'midazolam' else 'Dosis de esta alternativa y fase; no sumar alternativas automáticamente. Ver secuencia, reevaluación y escalada en la fuente completa.'),
            limitations=['Presentación, dilución, velocidad, compatibilidad y estabilidad no especificadas: no se generan mL ni mL/h.',
                         'PE significa equivalentes de fenitoína; no convertir a mg de otra formulación.',
                         'Repetición/escalada requieren reevaluación clínica; no hay programación automática.']))
    return rows


def anaphylaxis_regimens():
    rows = []
    for key, label, dose, age in [
        ('adult', 'Adulto', 500, []),
        ('over12', 'Pediatría mayor de 12 años', 500, [field('age_months', 'Edad verificada (meses)', 'number', exclusive_minimum=144), field('small_prepubertal', 'Paciente pequeño o prepuberal', expected=False)]),
        ('6to12', 'Pediatría de 6 a 12 años', 300, [field('age_months', 'Edad verificada (meses)', 'number', minimum=72, maximum=144)]),
        ('6monthsto6', 'Pediatría de 6 meses a menos de 6 años', 150, [field('age_months', 'Edad verificada (meses)', 'number', minimum=6, exclusive_maximum=72)]),
    ]:
        rows.append(contract('anaphylaxis-' + key, label + ' — adrenalina IM', 'anaphylaxis', 'Anafilaxia',
            'Adrenalina', 'infection-respiratory.md', 'anaphylaxis', ['1 mg/mL (1:1000)', '500 micrograms IM (0.5 mL)', '5 min'],
            [field('concentration', 'Concentración del producto (mg/mL)', 'number', expected=1),
             field('product_verified', 'Producto adrenalina IM 1 mg/mL verificado', expected=True),
             field('abc_compromise', 'Problemas de vía aérea, respiración o circulación por anafilaxia persistentes', expected=True),
             field('prior_im_doses', 'Dosis IM adecuadas ya administradas', 'number', minimum=0, maximum=1, integer=True),
             field('elapsed_min', 'Minutos desde la dosis IM previa (0 si ninguna)', 'number', minimum=0),
             field('small_volume_checked', 'Volumen, vía IM y técnica comprobados independientemente', expected=True)] + age,
            route='IM', population='adult' if key == 'adult' else 'pediatric', model='adrenaline_im', dose=dose, dose_unit='micrograms',
            concentration={'value': 1, 'unit': 'mg/mL', 'role': 'IM product'},
            preparation='Adrenalina 1 mg/mL (1:1000) para inyección IM; no es preparación IV.',
            administration='IM; reevaluar ABC y constantes. Repetir después de 5 min si persiste compromiso. Tras dos dosis adecuadas, activar vía refractaria experta.',
            limitations=['No sustituye la activación urgente ni la evaluación de respuesta.',
                         'Mayores de 12 años pequeños/prepuberales: fuente primaria incluye excepción no transcrita en el módulo; bloquear y revisar, sin introducir una pauta nueva.',
                         'Menores de 6 meses: utilizar la rama ponderal revisada con peso y volumen medible verificados.']))
    # Adrenaline IM has no absolute contraindication in anaphylaxis. Assess
    # product and interactions without delaying life-saving first-line care.
    for row in rows:
        row['fields'] = [f for f in row['fields'] if f['key'] != 'allergy_contraindication_present']
        row['fields'].append(field('adrenaline_risk_assessment_completed',
            'Riesgos, interacciones y producto valorados; no retrasar adrenalina IM por contraindicaciones relativas',
            expected=True))
    return rows


def potassium_regimens():
    """Potassium replacement regimens for severe hypokalaemia (K < 2.5 mmol/L)."""
    rows = []
    # Common potassium product fields
    kcl_product = [
        field('concentration', 'Concentración del producto KCl (mmol/mL; ej. 15% = 2, 7.45% = 1)', 'number', positive=True),
        field('product_verified', 'Producto KCl exacto y concentración verificada', expected=True),
    ]
    # Adult IV potassium replacement (emergency)
    rows.append(contract('potassium-iv-emergency-adult', 'Hipopotasemia grave — KCl IV emergencia (adulto)',
        'potassium', 'KCl IV', 'Cloruro potásico', 'renal-metabolic.md', 'potassium-emergencies',
        ['KCl 20--40 mmol/h vía central con ECG continuo', 'KCl 10--20 mmol/h vía periférica (conc. ≤40 mmol/L)', 'Nunca bolo IV'],
        kcl_product + [
            field('weight_kg', 'Peso verificado (kg)', 'number', positive=True),
            field('potassium_mmol_l', 'Potasio sérico actual (mmol/L)', 'number', positive=True, exclusive_maximum=2.5),
            field('magnesium_corrected', 'Magnesio corregido o en corrección concomitante', expected=True),
            field('access_type', 'Tipo de acceso', 'choice', options=['central', 'peripheral'], expected='central'),
            field('concentration', 'Concentración final verificada (mmol/mL)', 'number', positive=True),
            field('rate_mmol_h', 'Velocidad de reposición prescrita (mmol/h)', 'number', positive=True),
            field('pump_verified', 'Bomba de perfusión controlada y verificada', expected=True),
            field('ecg_monitoring', 'Monitorización ECG continua confirmada', expected=True),
        ],
        model='potassium_emergency', dose_unit='mmol/h',
        concentration={'value': 1, 'unit': 'mmol/mL', 'role': 'final'},
        preparation='KCl en NaCl 0.9%: verificar concentración final (mmol/mL). Ej.: KCl 20 mmol en 100 mL NaCl 0.9% = 0,2 mmol/mL; KCl 40 mmol en 100 mL = 0,4 mmol/mL. Volumen final declarado explícitamente.',
        administration='Perfusión IV continua mediante bomba controlada. Vía central para >20 mmol/h o conc. >40 mmol/L. Vía periférica ≤20 mmol/h y ≤40 mmol/L. ECG continuo obligatorio. Revisar K sérico a 1, 2, 4, 6, 12, 24 h.',
        limitations=['Nunca bolo IV de KCl. Nunca escribir solo mL sin mmol y concentración final.',
                     'Vía periférica: ≤20 mmol/h, conc. ≤40 mmol/L. Vía central: ≤40 mmol/h con ECG continuo.',
                     'Corregir magnesio primero/concomitantemente. Insuficiencia renal: reducir dosis y monitorizar estrecho.',
                     'Detener si K >5,5 mmol/L, ECG empeora o diuresis <0,5 mL/kg/h.',
                     'No autoriza infusión de mantenimiento sin pauta explícita.']),
    # Adult oral potassium replacement
    rows.append(contract('potassium-oral-adult', 'Hipopotasemia — KCl oral (adulto)',
        'potassium', 'KCl oral', 'Cloruro potásico', 'renal-metabolic.md', 'potassium-emergencies',
        ['KCl 10--20 mmol VO 3--4 veces/día (K > 2,5 mmol/L, absorción GI intacta)'],
        kcl_product + [
            field('potassium_mmol_l', 'Potasio sérico actual (mmol/L)', 'number', positive=True),
            field('gi_absorption_intact', 'Absorción GI intacta confirmada', expected=True),
            field('dose_mmol', 'Dosis por toma (mmol)', 'number', minimum=10, maximum=20),
            field('frequency_daily', 'Frecuencia (veces/día)', 'number', minimum=3, maximum=4),
        ],
        model='potassium_oral', dose_unit='mmol',
        administration='KCl 10--20 mmol VO 3--4 veces/día. Preferible cuando K > 2,5 mmol/L y absorción GI intacta. Contabilizar pérdidas continuas.',
        limitations=['Solo si absorción GI intacta y K > 2,5 mmol/L. No sustituye reposición IV en emergencia.',
                     'Monitorizar K sérico y función renal.']),
    # Pediatric IV potassium replacement (weight-based)
    rows.append(contract('potassium-iv-emergency-pediatric', 'Hipopotasemia grave — KCl IV emergencia (pediatría)',
        'potassium', 'KCl IV', 'Cloruro potásico', 'renal-metabolic.md', 'potassium-emergencies',
        ['KCl IV 0,5 mmol/kg/h (máx 1 mmol/kg/h) vía central con ECG continuo', 'Conc. ≤40 mmol/L'],
        kcl_product + [
            field('weight_kg', 'Peso verificado (kg)', 'number', positive=True),
            field('age_months', 'Edad verificada (meses)', 'number', minimum=0),
            field('potassium_mmol_l', 'Potasio sérico actual (mmol/L)', 'number', positive=True, exclusive_maximum=2.5),
            field('magnesium_corrected', 'Magnesio corregido o en corrección concomitante', expected=True),
            field('concentration', 'Concentración final verificada (mmol/mL; ej. KCl 7.45% = 1 mmol/mL)', 'number', positive=True),
            field('rate_mmol_kg_h', 'Velocidad prescrita (mmol/kg/h)', 'number', minimum=0.1, maximum=1),
            field('pump_verified', 'Bomba de perfusión controlada y verificada', expected=True),
            field('ecg_monitoring', 'Monitorización ECG continua confirmada', expected=True),
        ],
        model='potassium_emergency_pediatric', dose_unit='mmol/kg/h',
        concentration={'value': 1, 'unit': 'mmol/mL', 'role': 'final'},
        preparation='KCl en NaCl 0.9% pediátrico: verificar concentración final. Ej.: KCl 7.45% = 1 mmol/mL. Calcular mL/h = (mmol/kg/h x peso_kg) / mmol/mL. Volumen final declarado explícitamente.',
        administration='Perfusión IV continua mediante bomba controlada. Vía central obligada para emergencia. ECG continuo obligatorio. Revisar K sérico a 1, 2, 4, 6, 12, 24 h. Corregir magnesio concomitante.',
        limitations=['Nunca bolo IV de KCl. Vía central obligada. Conc. ≤40 mmol/L. ECG continuo obligatorio.',
                     'Corregir magnesio primero/concomitantemente. Dosis por peso verificada. Monitorizar K, Mg, Ca, ECG, diuresis.',
                     'Detener si K >5,5 mmol/L, ECG empeora o diuresis <0,5 mL/kg/h.']),
    # Pediatric oral potassium replacement
    rows.append(contract('potassium-oral-pediatric', 'Hipopotasemia — KCl oral (pediatría)',
        'potassium', 'KCl oral', 'Cloruro potásico', 'renal-metabolic.md', 'potassium-emergencies',
        ['KCl 0,5--1 mmol/kg/dosis VO 3--4 veces/día (máx 1 mmol/kg/dosis)'],
        kcl_product + [
            field('weight_kg', 'Peso verificado (kg)', 'number', positive=True),
            field('age_months', 'Edad verificada (meses)', 'number', minimum=0),
            field('potassium_mmol_l', 'Potasio sérico actual (mmol/L)', 'number', positive=True),
            field('dose_mmol_kg', 'Dosis por toma (mmol/kg)', 'number', minimum=0.5, maximum=1),
            field('frequency_daily', 'Frecuencia (veces/día)', 'number', minimum=3, maximum=4),
        ],
        model='potassium_oral_pediatric', dose_unit='mmol/kg',
        administration='KCl 0,5--1 mmol/kg/dosis VO 3--4 veces/día (máx 1 mmol/kg/dosis). Preferible si absorción GI intacta.',
        limitations=['Solo si absorción GI intacta. No sustituye reposición IV en emergencia. Dosis por peso verificada.']),
    return rows
    rows = []
    agents = ['dabigatran', 'apixaban', 'rivaroxaban', 'ufh', 'enoxaparin', 'edoxaban', 'fondaparinux', 'other', 'unknown']
    def add(key, label, drug, agent, anchors, extra, **values):
        rows.append(contract('reversal-' + key, label, 'reversal', 'Reversión / antídotos', drug,
            'procedures-pharmacology.md', 'anticoagulation-reversal', anchors,
            [field('anticoagulant', 'Anticoagulante causal exacto', 'choice', options=agents, expected=agent),
             field('exact_agent_confirmed', 'Agente, indicación y dosis previas confirmados', expected=True),
             field('last_dose_hours', 'Horas desde última dosis conocida', 'number', minimum=0),
             field('life_threatening_uncontrolled_bleeding', 'Hemorragia vital/no controlada confirmada', expected=True),
             field('renal_hepatic_tests_reviewed', 'Función renal/hepática y pruebas específicas revisadas', expected=True),
             field('product_verified', 'Producto exacto y disponibilidad verificados; riesgo trombótico revisado', expected=True)] + extra,
            limitations=['No extrapolar a otro anticoagulante ni a hemorragia menor.',
                         'Preparación, volumen, velocidad de bomba y conciliación de producto local no documentados en este contrato.',
                         'Control de foco, reevaluación y reinicio antitrombótico requieren decisión profesional.'], **values))
    add('dabigatran', 'Dabigatrán — idarucizumab', 'Idarucizumab', 'dabigatran', ['idarucizumab 5 g IV', '2 × 2.5 g consecutivos'],
        [field('reversal_indication', 'Indicación de reversión', 'choice', options=['major_bleeding', 'urgent_surgery'])],
        dose=5, dose_unit='g', administration='5 g IV como dos dosis consecutivas de 2,5 g. Reevaluar por rebote; segunda dosis no rutinaria.',
        components={'consecutive_doses': 2, 'each_g': 2.5})
    # Urgent surgery is an independent labelled indication; no false bleeding requirement.
    rows[-1]['fields'] = [f for f in rows[-1]['fields'] if f['key'] != 'life_threatening_uncontrolled_bleeding']
    for agent, threshold in [('apixaban', 5), ('rivaroxaban', 10)]:
        add(agent, agent.capitalize() + ' — andexanet alfa', 'Andexanet alfa', agent,
            ['400 mg IV', '800 mg IV', '4 mg/min durante 120 min', '8 mg/min durante 120 min', 'Si dosis o intervalo son desconocidos'],
            [field('last_dose_mg', 'Última dosis del anticoagulante (mg)', 'number', positive=True)],
            model='andexanet', threshold_mg=threshold, dose_unit='mg',
            administration='Dosis mostrada = bolo IV; después perfusión de 120 min según los componentes. No convertir a mL sin producto/concentración verificados. Dosis/hora desconocidas: consultar hematología/farmacia.')
    add('ufh', 'UFH reciente — referencia de protamina', 'Protamina', 'ufh',
        ['1 mg de protamina por cada 100 U de UFH', '50 mg', '≤5 mg/min'],
        [field('recent_ufh_units', 'UFH administrada en la ventana reciente (U)', 'number', positive=True),
         field('recent_window_hours', 'Ventana reciente documentada (horas)', 'number', minimum=2, maximum=3),
         field('time_adjustment_reviewed', 'Ajuste por tiempo y pauta final revisados según protocolo local', expected=True)],
        model='ufh', dose_unit='mg', maximum={'value': 50, 'unit': 'mg'},
        administration='Referencia aritmética de 1 mg por 100 U recientes, máximo habitual 50 mg; ajustar por tiempo transcurrido. IV lenta ≤5 mg/min; vigilar hipotensión/anafilaxia y aPTT/ACT.')
    next(f for f in rows[-1]['fields'] if f['key'] == 'last_dose_hours')['maximum'] = 3
    for suffix, label, coefficient, time_rules, extra in [
        ('early', 'Hasta 8 horas inclusive', 1, {'maximum': 8}, []),
        ('late', 'Más de 8 y hasta 12 horas', .5, {'exclusive_minimum': 8, 'maximum': 12}, []),
        ('repeat', 'Segunda dosis condicionada', .5, {}, [field('prior_protamine_given', 'Primera dosis de protamina documentada', expected=True), field('persistent_activity', 'Persisten sangrado/actividad y se confirmó indicación especializada', expected=True)]),
    ]:
        add('enoxaparin-' + suffix, 'Enoxaparina — ' + label, 'Protamina', 'enoxaparin',
            ['1 mg protamina por 1 mg enoxaparina', '0.5 mg protamina por 1 mg enoxaparina'],
            [field('enoxaparin_mg', 'Dosis causal de enoxaparina (mg; no unidades anti-Xa)', 'number', positive=True)] + extra,
            model='enoxaparin', dose=coefficient, dose_unit='mg',
            maximum={'value': 50, 'unit': 'mg', 'scope': 'esta administración IV lenta; no techo acumulado del tratamiento'},
            administration='Reversión parcial, no neutralización completa. Esta administración se limita a 50 mg, IV muy lenta en al menos 10 min y respetando cualquier límite más restrictivo del producto. Reevaluar sangrado, función renal y actividad anti-Xa; sin repetición automática ni programación de bomba.')
        next(f for f in rows[-1]['fields'] if f['key'] == 'last_dose_hours').update(time_rules)
    return rows
