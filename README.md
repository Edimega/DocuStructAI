# DocuStruct AI

DocuStruct AI convierte facturas y CVs en datos estructurados revisables. El flujo cubre carga segura, almacenamiento privado, OCR/extraccion con IA, validacion por schema, correccion humana, aprobacion, exportacion CSV/JSON, auditoria y metricas basicas.

## Stack

- TypeScript, Next.js App Router, React y Tailwind CSS.
- PostgreSQL con Drizzle ORM.
- BullMQ y Redis para procesamiento asincrono.
- Storage local en `Data/files` para uso local; S3/MinIO queda como alternativa configurable.
- Zod como fuente de validacion.
- OpenRouter con `baidu/qianfan-ocr-fast:free` como proveedor principal.
- Alternativa local: cualquier servidor OpenAI-compatible que exponga DeepSeek-OCR cuantizado.

OpenRouter lista `baidu/qianfan-ocr-fast:free` como modelo OCR multimodal gratuito con ventana de 65k tokens y/o mistralai/mistral-small-3.2-24b-instruct. Para PDFs privados se envia base64 con el content type `file`; `OPENROUTER_PDF_ENGINE=cloudflare-ai` usa el parser gratuito de OpenRouter para PDFs, y puede cambiarse a `mistral-ocr` cuando se necesite OCR de escaneos complejos. Hugging Face lista cuantizaciones GGUF de DeepSeek-OCR por debajo de 2 GB, por ejemplo Q4_0 alrededor de 1.65 GB y Q4_K_M alrededor de 1.95 GB.

Referencias:
- [OpenRouter Qianfan-OCR-Fast free](https://openrouter.ai/baidu/qianfan-ocr-fast%3Afree)
- [OpenRouter PDF inputs](https://openrouter.ai/docs/guides/overview/multimodal/pdfs)
- [DeepSeek-OCR en Hugging Face](https://huggingface.co/deepseek-ai/DeepSeek-OCR)
- [DeepSeek-OCR GGUF cuantizado](https://huggingface.co/NexaAI/DeepSeek-OCR-GGUF)

## Muestras visuales

Estas capturas documentan el flujo de revision documental y el estado de la extraccion en la interfaz.

![Muestra de revision documental](docs/assets/captura1.png)

![Muestra de datos extraidos](docs/assets/captura2.png)

## Inicio local

1. Configura `.env` con un `OPENROUTER_API_KEY` real.
2. Instala dependencias.

```bash
npm install
```

3. Levanta infraestructura.

```bash
docker compose up postgres redis
```

4. Migra base de datos.

```bash
npm run db:migrate
```

5. Ejecuta web y worker en terminales separadas.

```bash
npm run dev
npm run worker
```

La aplicacion queda en `http://localhost:3000`.

## Docker Compose completo

```bash
docker compose up --build
```

El compose levanta `web`, `worker`, `postgres` y `redis`. Los archivos quedan en `Data/files`.

El servicio `migrate` es intencionalmente temporal: aplica migraciones de base de datos y termina. En `docker compose ps` debe aparecer como finalizado, no como un proceso permanente. `web` y `worker` esperan a que `migrate` termine correctamente antes de arrancar.

Los datos persistentes se guardan como carpetas locales bajo `./Data`:

- `Data/postgres`: base de datos PostgreSQL.
- `Data/redis`: cola persistente de Redis.
- `Data/files`: archivos privados cargados por los usuarios.

No se usan volumenes nombrados de Docker.

## Storage y worker

Para uso local, DocuStructAI guarda los PDFs e imagenes en `Data/files`. La base de datos guarda metadata y una key interna, no el binario del archivo. La app entrega los archivos por una ruta autenticada de Next que verifica usuario y organizacion antes de leer el archivo privado.

MinIO queda como alternativa S3-compatible si se necesita simular storage de produccion. Para activarlo, usa `STORAGE_PROVIDER=s3`, configura `S3_ENDPOINT`, `S3_BUCKET` y credenciales, y agrega el servicio S3 correspondiente.

El worker es el proceso asincrono que consume jobs de Redis con BullMQ. Cuando un usuario sube un documento, la API responde rapido y deja un job en cola. El worker toma ese job, lee el archivo desde storage, extrae texto/OCR, llama al proveedor IA, valida la salida contra el schema, actualiza el estado del documento y registra auditoria. Sin worker, los documentos quedan subidos pero no avanzan a extraccion/revision.

## Flujo funcional

1. Crear workspace y usuario.
2. Subir factura o CV en PDF/PNG/JPEG/WebP.
3. El backend valida extension, MIME real y tamano.
4. El archivo se guarda en `Data/files` con key interna privada.
5. El worker extrae texto de PDF cuando existe y envia texto/imagen al proveedor IA.
6. La salida se normaliza y valida contra schema versionado.
7. El documento queda en revision humana.
8. El usuario corrige campos, aprueba o rechaza.
9. Solo documentos aprobados se exportan en JSON o CSV.
10. El usuario puede eliminar un documento; se borra el archivo privado y los registros relacionados.

## Seguridad implementada

- Cookie de sesion `HttpOnly`, `SameSite=Lax` y `Secure` en produccion.
- Aislamiento por `organizationId` en lectura, revision, aprobacion y exportacion.
- MIME real con `file-type`, limite de tamano y sanitizacion de nombres.
- Storage privado servido por ruta autenticada.
- Auditoria para upload, extraccion, correccion, aprobacion, rechazo y exportacion.
- CSV protegido contra formula injection.
- El worker no registra contenido completo del documento.

## Scripts

```bash
npm run lint
npm run typecheck
npm test
npm run eval
```

## Estructura

- `apps/web`: UI y API de Next.js.
- `apps/worker`: worker BullMQ para procesamiento documental.
- `packages/core`: schemas, validacion, exportacion y metricas.
- `packages/ai`: adaptadores OpenRouter/local OCR.
- `packages/db`: Drizzle schema y cliente PostgreSQL.
- `packages/storage`: storage local y adaptador S3/MinIO.
- `packages/evals`: evaluacion reproducible contra ground truth.
- `datasets`: ground truth sintetico para facturas y CVs.
