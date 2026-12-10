# Cómo dejar el cuaderno funcionando en el iPhone

Son 5 pasos. Los que piden cuentas o claves los hace usted; yo no los puedo hacer.

## 1. Subir el blog a GitHub (VS Code)
1. VS Code → **Archivo → Abrir carpeta…** → `Escritorio/Proyectos/Libreta de Exploracion`.
2. **Control de código fuente** (el ícono de las ramitas) → **Publicar en GitHub**.
3. Nombre: `Libreta-de-Exploracion` → escoja **público** (GitHub Pages gratis lo necesita).
   Si le pregunta qué archivos incluir, deje todos.

## 2. Prender GitHub Pages
1. En github.com abra el repositorio `Libreta-de-Exploracion` → **Settings → Pages**.
2. **Source:** Deploy from a branch → **main** → **/(root)** → **Save**.
3. En 1 o 2 minutos el blog queda en `https://estebanmunozssj.github.io/Libreta-de-Exploracion/`
   y el cuaderno en `https://estebanmunozssj.github.io/Libreta-de-Exploracion/cuaderno/`.

## 3. Crear la llave de GitHub (solo para este repositorio)
1. github.com → su foto → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Nombre: `cuaderno`. **Repository access:** Only select repositories → `Libreta-de-Exploracion`.
3. **Permissions → Repository permissions → Contents:** Read and write. Nada más.
4. Copie la llave (empieza por `github_pat_`). No la pegue en el chat ni en ningún archivo.

## 4. Instalar el servidor en Cloudflare (gratis)
1. Cree una cuenta en dash.cloudflare.com (si no tiene).
2. En la Terminal, uno por uno:
```bash
cd ~/Desktop/Proyectos/"Libreta de Exploracion"/servidor
```
```bash
npx wrangler login
```
```bash
npx wrangler deploy
```
```bash
npx wrangler secret put GITHUB_TOKEN
```
(pegue la llave del paso 3)
```bash
npx wrangler secret put CLAVE
```
(invente la clave del cuaderno: mínimo 10 letras, distinta a las demás que usa)

3. `wrangler deploy` le muestra una dirección como `https://libreta-cuaderno.SUNOMBRE.workers.dev`.
   Mándemela (no es secreta) y yo la pongo en `cuaderno/js/publicar.js` (`SERVIDOR_PUBLICO`).
   Usted hace el commit y "Sincronizar cambios".

## 5. Instalarlo en el iPhone
1. Abra **Safari** (no Chrome) en `https://estebanmunozssj.github.io/Libreta-de-Exploracion/cuaderno/`.
2. Toque **Compartir** (el cuadrito con la flecha) → **Agregar a inicio** → **Agregar**.
3. Ábralo **siempre desde el ícono "Cuaderno"**. Lo que anote en la pestaña de Safari
   no aparece en el ícono y al revés: son cajones distintos.
4. La primera vez que toque "Estoy aquí" o "Tomar foto", acepte los permisos de ubicación y cámara.
5. Para probar que funciona sin señal: ábralo una vez con internet, ponga modo avión y ábralo otra vez.
6. La primera vez que publique le pide la clave del paso 4.
