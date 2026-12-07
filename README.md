# Easy Plan

Diseñador de casas para el celular: planta, elevaciones, 3D, láminas PDF y DXF.
Funciona sin internet (PWA) y guarda el proyecto en el teléfono.

## Subir a GitHub (desde el celular o la PC)

1. Entra a github.com → **New repository** → nombre `easyplan` → Public → Create.
2. **Add file → Upload files**: sube TODOS los archivos y carpetas de este zip
   (incluida la carpeta `.github` y `icons`). Commit.
   Si el celular no deja subir carpetas ocultas, en la PC arrastra todo el contenido.
3. **Settings → Pages → Source: GitHub Actions** (el flujo ya viene incluido).
   Si prefieres: Source = "Deploy from a branch", rama `main`, carpeta `/ (root)`.
4. En 1–2 minutos tu app queda en `https://TU-USUARIO.github.io/easyplan/`.

## Instalar como app en el celular

1. Abre ese enlace en **Chrome**.
2. Menú **⋮ → Instalar aplicación** (o "Agregar a pantalla de inicio").
3. Ábrela una vez con internet para que se guarde; después funciona sin conexión.

## Tus datos

- Se guardan en el propio teléfono (localStorage del navegador) al instante.
- Si borras datos de Chrome o desinstalas, se pierden: usa **Menú → Guardar copia (.json)** de vez en cuando.
- Cada teléfono/navegador tiene su propio almacenamiento.

## Límites conocidos

- SketchUp `.skp` no se puede leer: exporta desde SketchUp a OBJ, GLB o DXF.
- El modelo 3D importado es solo referencia (no se guarda).
- El techo de dos aguas es aproximado en plantas no rectangulares.
- El PDF es de imagen (A3, JPEG).
- Motor 3D propio: puede haber pequeños errores de orden en caras.
