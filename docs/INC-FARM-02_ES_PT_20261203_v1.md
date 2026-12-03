# INC-FARM-02 · Registro documental ES y PT · 03/12/2026
DESKTOP-73N2OND · fix/idioma-pr191 · base PR191 d2f45fe11db5fdbc1c402aa5ef4bb253474c009b. Vista local /drugs?view=registry. Sin cambio de paquete ni contador. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.

## España
https://cima.aemps.es/cima/rest/medicamentos?comerc=1 y https://cima.aemps.es/cima/rest/presentaciones?comerc=1 paginados. 16.160 medicamentos y 20.632 presentaciones. Unión por registro. Se excluyeron 3 entradas con marca de suspensión o revocación. 20.629 códigos nacionales. Vía del medicamento, no confirmación individual para cada envase. Localizador por registro.

## Portugal
https://extranet.infarmed.pt/INFOMED-fo/ · Pesquisa Avançada, Comercializado, exportación Excel general y por vía. 9.706 filas autorizadas y comercializadas, 9.688 combinaciones distintas de los ocho campos, 9.662 con principio, nombre, forma y concentración. Cruce por los ocho campos y multiplicidad. Al menos una vía en cada fila incluida. No se dedujo la vía a partir de la forma. El portal no incluye todos los tamaños de envase ni enlaces individuales en el Excel. Buscar el nombre y titular en INFOMED. Instantáneas locales en E191fuentes. Regenerar con app/scripts/registry191.py y openpyxl a partir de la carpeta de instantáneas.

## Verificación
TypeScript correcto y 125 pruebas focales superadas. Edge verificó las búsquedas. En España y Portugal respectivamente, Nolotil 5 y 2, paracetamol como único principio por vía IV 8 y 3, ketorolaco/cetorolac 5 y 9. El buscador también muestra combinaciones. Las cifras cuentan filas de cada registro, no principios ni pautas. Los textos de consulta se adaptan a 14 idiomas. Equivalencias parciales de vías en español, portugués e inglés. La documentación nacional conserva el original.

## Límites
Pendiente de revisión individual por ámbito de urgencias, traducción clínica, contraste con formularios hospitalarios y disponibilidad local. No acredita exhaustividad, indicación, stock, intercambiabilidad ni pauta. Sin altas clínicas, cambios de dosis o automatismos. UX-01 en pausa.

## Archivos, filas, bytes, filas sin vía y SHA-256
es0.json 6877 970219 0 16010ccebba949e4064644bfeffe597531bb6d9917877a4c66f0cb4699f84868
es1.json 6876 970291 0 debf9c998981b2a68e95387de388d37d235f6d4f24079ed885e445b7180d24f9
es2.json 6876 975482 0 a20f0ef66b3b4c65daeccb9f16df402d6d224d1d12bc2aa71e4b43cd2e76498a
pt.json 9662 1304936 0 e69c4aeac1edfc464afaad2ae38589ba8e76be6ef05a4ecb782a80979b45e586
