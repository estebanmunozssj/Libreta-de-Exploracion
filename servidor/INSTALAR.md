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

## 6. Llaves para reconocer plantas y animales
El botón **Reconocer con la foto** usa dos servicios. Con uno solo también funciona,
pero con los dos sale mejor. **Solo con Pl@ntNet** reconoce plantas, y la ficha trae
el resumen de Wikipedia y si le atinó a lo que adivinó; los animales esperan a Claude.
Si todavía no tiene la llave de Claude, sáltese esa parte y su `secret put`.

- **Pl@ntNet** (gratis, hasta 500 fotos al día): solo plantas, y es muy bueno.
- **Claude** (se paga por uso, más o menos 4 centavos de dólar por foto): plantas,
  animales y cosas; es el que escribe la ficha para aprender.

### Pl@ntNet
1. Entre a **my.plantnet.org** y cree una cuenta.
2. En su cuenta, busque **API key** y cópiela.

### Claude
1. Entre a **console.anthropic.com** y cree una cuenta (es aparte de claude.ai).
2. En **Billing** cargue saldo (lo mínimo alcanza para cientos de fotos).
3. En **Limits** ponga un tope mensual bajo (por ejemplo 5 dólares). Así nunca se pasa.
4. En **API Keys** → **Create Key**, póngale de nombre `cuaderno` y cópiela.
   Solo se ve una vez.

### Guardarlas en el servidor
En la Terminal, uno por uno (pegue cada llave cuando la pida; no se ve mientras pega):
```bash
cd ~/Desktop/Proyectos/"Libreta de Exploracion"/servidor
```
```bash
npm install
```
```bash
npx wrangler secret put PLANTNET_KEY
```
```bash
npx wrangler secret put ANTHROPIC_API_KEY
```
```bash
npx wrangler deploy
```

No pegue nunca estas llaves en un chat, un correo ni en el código: solo en la Terminal.

## 7. Espacio para las fotos (Cloudflare R2)
Las fotos ya no van al repositorio de GitHub (se llenaría y guarda todo para siempre):
van a **R2**, el disco de Cloudflare. Gratis hasta **10 GB**, unas 20.000 fotos, y
ver las fotos no cobra nada aunque entre mucha gente. En GitHub solo quedan los textos y los dibujos.

1. En **dash.cloudflare.com** → menú **R2 Object Storage** → **Activar / Purchase R2**.
   Cloudflare pide una tarjeta aunque el plan sea gratis; no cobra mientras no pase de 10 GB.
   (Esto lo hace usted: yo no meto datos de tarjetas.)
2. En la Terminal, uno por uno:
```bash
cd ~/Desktop/Proyectos/"Libreta de Exploracion"/servidor
```
```bash
npx wrangler r2 bucket create libreta-fotos
```
```bash
npx wrangler deploy
```
3. Haga el commit y "Sincronizar cambios" del cuaderno (trae las fotos a 1600 px y la limpieza).

**Qué cambia en el celular:** apenas una salida queda publicada, el cuaderno borra
sus fotos grandes y deja solo la miniatura; la grande se ve desde la nube. Sin señal
se ve la miniatura. Si quita la salida del blog, primero trae las grandes de vuelta
al celular y después las borra de la nube.
