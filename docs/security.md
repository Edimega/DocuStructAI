# Seguridad documental

DocuStruct AI trata cada documento como informacion sensible.

## Controles activos

- Autenticacion obligatoria para rutas privadas y API documental.
- Verificacion de `organizationId` en documentos, auditoria y exportaciones.
- Upload limitado por tamano, extension y MIME real.
- Nombres de archivo sanitizados; la key de storage no depende solo del nombre original.
- MinIO/S3 se usa como storage privado. La UI recibe URLs firmadas de corta duracion.
- Los documentos aprobados son los unicos exportables.
- CSV escapa valores que pueden ejecutar formulas en hojas de calculo.
- La auditoria se escribe como eventos append-only.

## Riesgos controlados por diseno

- IDOR: ningun endpoint de documento consulta solo por `documentId`; siempre cruza `organizationId`.
- Prompt injection: el prompt instruye ignorar instrucciones dentro del documento y el backend valida la salida antes de aprobar.
- Hallucination: los campos faltantes quedan como `null` con error o baja confianza; la aprobacion exige campos requeridos validos.
- PII en logs: el worker registra IDs, estados y errores acotados, no el texto completo OCR.

## Operacion recomendada

- Usar `JWT_SECRET` unico por entorno y de al menos 32 caracteres.
- Usar credenciales S3/MinIO distintas por ambiente.
- Habilitar TLS frente a la aplicacion en produccion.
- Rotar claves OpenRouter/local OCR y revisar costos por documento.
- Definir retencion y borrado fisico segun obligaciones del cliente.
