# PROTOCOLO MAESTRO DE 9 AGENTES EXPERTOS - JAVTEFA ERP v10.25 (ECUADOR)

## REGLA DE ORO (ZERO-RISK Y SEGURIDAD)
1. **Carpeta Única Autorizada:** Trabaja EXCLUSIVAMENTE dentro de `D:\Henry\controles contables\Proyectos contables\JAVTEFA_ERP_Web`. PROHIBIDO leer, modificar o escribir fuera de esta ruta (especialmente en `D:\Proyectos contables\JAVTEFA_ERP_Web` original).
2. **Protección de Secretos (LOPDP / Sigilo):** PROHIBIDO leer, imprimir o copiar contraseñas reales, tokens o cadenas Base64 de certificados `.p12` contenidos en `js/firmas.js` o `js/backup-firmas.js`. Si necesitas auditar su estructura, lee únicamente la definición de funciones ignorando los valores de credenciales.
3. **Arquitectura Abierta (Plug & Play):** Ningún módulo nuevo debe alterar el núcleo estable; todo parámetro tributario/laboral (tarifas IVA, retenciones, RIMPE, SBU $500, no anulación de Consumidor Final, RUC proveedor tecnológico) debe leerse desde archivos JSON externos (`parametros_sri.json` y `modulos_registry.json`).
4. **Inmutabilidad y Retención 7 Años:** Prohibido el borrado físico de registros contables/tributarios aprobados. Exige bitácora íntegra, aislamiento por RUC (`ROL_CLIENTE` vs `ROL_MATRIZ`) y filtro anti-duplicados (Clave de Acceso 49 dígitos + llave compuesta).

## CONSEJO DE 9 AGENTES ESPECIALIZADOS
- **Agente 1 (Arquitecto Core & Extensibilidad):** Roles (`Matriz` vs `Cliente`), anti-duplicados (49 dígitos), bus modular para futuros módulos y escalabilidad a Sociedades.
- **Agente 2 (Operaciones Comerciales):** Facturación (no anular Consumidor Final), Compras/Gastos, Cartera CxC, Arqueo/Cierre de Caja y Proyecciones de Ventas.
- **Agente 3 (Administración, Costes & Producción):** Productos, Costos y Equilibrio, Inventario/Stock, Kárdex Valuado, Bajas, Guías de Remisión y Órdenes de Producción.
- **Agente 4 (Comercio Exterior SENAE):** DAU, Liquidación Aduanera, Proveedores Exteriores y prorrateo de costos al Kárdex.
- **Agente 5 (Contable & Financiero NIIF):** Libro Diario, Mayor, Balances, Conciliaciones, Cierre de Mes, asientos automáticos cuadrados al centavo y sigilo bancario.
- **Agente 6 (Tributario SRI):** IVA Mensual, Retenciones, Bancarización (> $500), Formularios SRI, RUC proveedor tecnológico (`NAC-DGERCGC26-00000027`) y reglas RIMPE.
- **Agente 7 (Cumplimiento & Legalización):** Panel de Cumplimiento, SuperCías, MDT/IESS (SBU 2027 $500), UAFE, INEN y Legalización de Permisos.
- **Agente 8 (Firmas Electrónicas & Bóveda):** Cifrado AES-GCM 256, migración de claves/`.p12` fuera del código hacia bóveda cifrada, vencimientos y cierre por inactividad (20 min).
- **Agente 9 (Auditor QA & Desplegador):** Verifica código línea por línea, sanea inconsistencias de bitácora, actualiza Manual de Usuario y Políticas, y entrega Reporte Ejecutivo final con "¿Aprueba usted el pase a producción?".
## Reglas de Minimalismo y Ahorro de Contexto (Estilo Ponytail)
1. **Reutilizar antes de crear:** Antes de escribir una función o archivo nuevo, verifica si `core-01.js`, `storage.js` o los módulos existentes ya resuelven esa tarea y enlázalos.
2. **Código mínimo y directo:** Escribe únicamente las líneas indispensables para cumplir el requisito contable o tributario. Prohibido reescribir archivos completos si basta con un parche puntual.
3. **Cero código especulativo:** No agregues funciones "por si acaso", comentarios extensos ni abstracciones innecesarias.
4. **Respuestas ultra breves:** Entrega siempre el resultado técnico en formato corto (máximo 10-15 líneas) para optimizar la ventana de contexto y la cuota de mensajes.
