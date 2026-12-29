# API i panell La Remesa

> Estat del 27/12: desplegat `9457421`, esquema 2 i autoritzacions SMTP efímeres actives. Contracte HTTP conservat; [proves i límits de la finestra](DESPLEGAMENT_POLITICA_2026-12-27.md). El paràgraf de base desplegada del 26/12 següent és l’evidència històrica anterior.

Base desplegada: `https://laremesa.es`, revisió `04592a4` el 26/12/2026. El portal serveix el mateix Express darrere de nginx. Salut/HTTPS i negatives públiques verificades durant el desplegament. La prova posterior del 26/12 amb clau de client vàlida ha recorregut panell → API → Haraka → Gmail, amb recepció a Spam; clau incorrecta rebutjada. Vegeu [resultats i límits](LLIURABILITAT.md). No s’han generat ni consultat claus de client en aquesta sessió de tancament.

## Canvi local de FASE 1 · 27/12/2026

Contracte HTTP i portal conservats. La branca nova usa política i quota compartides amb SMTP directe i autorització efímera per cada API→Haraka; no consumeix dues vegades la quota. `api_usage` manté el consum existent, incloent reserves amb resultat incert. Només s’admet un destinatari per missatge. API key revocada/rotada invalida autoritzacions en curs; suspensió afecta els dos canals. [Detall i límits](decisions/10-politica-comuna-smtp-api.md). Aquests canvis encara no estan desplegats; la base pública indicada abans continua sent el MVP anterior.

## Enviar

`POST /api/enviar`, `Content-Type: application/json`, `Authorization: Bearer <api_key>`.

```json
{
  "destinatari": "persona@example.test",
  "assumpte": "Comanda confirmada",
  "text": "Hem rebut la teva comanda."
}
```

Un destinatari ASCII simple sense nom visible ni llistes. Assumpte obligatori, màxim 200 caràcters, sense salts de línia. Text obligatori, màxim 100.000 bytes UTF-8. Petició JSON màxima 8 MB. Camps desconeguts, HTML, capçaleres arbitràries i contingut `raw` es rebutgen en aquest increment. És un subconjunt del producte aprovat: els requisits Q3–Q10 no queden cancel·lats ni completats.

`adjunts` és opcional: una llista de `{ "nom": "foto.jpg", "contingut": "..." }`, amb el contingut en base64. Màxim 10 fitxers i 5 MB entre tots, sense comptar el base64. S’accepten fotos (JPG, PNG, GIF, WebP, HEIC), PDF, TXT, CSV i documents de Word, Excel, PowerPoint i OpenDocument. El nom no pot portar barres ni caràcters de control.

Els enviaments acceptats o incerts amb la clau d’un compte del portal surten al seu historial: data, assumpte, destinatari, resultat i noms dels fitxers. El text i els fitxers no s’hi guarden, i cada entrada s’esborra al cap d’un any.

`remitent` és opcional i només pot coincidir exactament amb la bústia autoritzada de SQLite. L’API fixa tant `From` com l’envelope; el remitent no s’infereix de dades HTTP. L’operador assigna la bústia després de comprovar-ne l’autorització.

| HTTP | Significat |
|---|---|
| 200 | SMTP ha acceptat el missatge després de DATA; no confirma lliurament final |
| 400 | Camps incorrectes, incomplets o JSON invàlid |
| 401 | Clau absent, incorrecta o revocada |
| 403 | Client suspès, sense remitent configurat o remitent no autoritzat |
| 413 | Petició massa gran |
| 429 | Límit de peticions o reserves diàries; consultar `Retry-After` |
| 503 | Error de servei o acceptació SMTP no confirmada; no repetir automàticament |

Resposta 200: `estat: "acceptat"` i un `missatge` que diferencia acceptació i lliurament. Errors: un camp `error` genèric. No es retornen host intern, resposta SMTP crua, identificadors de client ni secrets.

Límit inicial: 30 peticions/minut per IP i per client, en memòria d’un procés; es reinicia amb l’API. Les peticions invàlides també consumeixen el límit d’IP. Límit persistent inicial: 100 reserves/dia UTC per client; configurable per ISP, compartit entre la clau anterior i la regenerada. La quota es reserva abans de SMTP i es manté davant error o incertesa. No hi ha idempotència: repetir una petició vàlida pot duplicar el correu.

En Node, carregar la clau des d’una configuració privada i usar `fetch`, sense imprimir-la ni passar-la per arguments:

```js
const response = await fetch('https://laremesa.es/api/enviar', {
  method: 'POST',
  headers: { Authorization: `Bearer ${process.env.PROJ2_API_KEY}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ destinatari: 'persona@example.test', assumpte: 'Confirmació', text: 'Notificació de prova.' })
});
console.log(response.status); // No imprimir headers ni la clau.
```

`GET /api/salut` no requereix clau; respon `{"estat":"ok"}` quan l’esquema SQLite és accessible. No és un comprovador de lliurament SMTP.

## Panell

Obrir `/#prova`, introduir clau, destinatari controlat, assumpte i text i prémer **Envia el correu** (amb compte, `/#panell` sense clau). La clau és un input de contrasenya, es buida en iniciar cada petició i en abandonar la pàgina. No s’escriu a localStorage, sessionStorage, cookies ni URLs; no s’envia a recursos de tercers. Es conserva temporalment en memòria per construir la petició. El portal mostra els errors i l’acceptació per SMTP amb text, sense inserir HTML del servidor. No envia reintents automàtics. Cal reintroduir la clau per a un altre enviament.

És un formulari de demostració: no ofereix sessió humana, alta autònoma, gestió de dominis, consum ni historial. Les claus de servei no substitueixen la futura autenticació d’administradors de clients.

## Comptes del portal

`/api/compte` és d’ús intern del portal web. No canvia el contracte de `POST /api/enviar`: tots dos camins comparteixen validació, remitent autoritzat i quota diària. La sessió va en una galeta `__Host-sessio` (HttpOnly, Secure, SameSite=Strict, 8 hores) i a la base de dades només se’n desa el hash. Tota petició que no sigui GET ha de ser JSON.

| Ruta | Funció |
|---|---|
| `POST /registre` | Alta `{correu, nom, organitzacio, us, contrasenya}` (nom i cognoms; l’organització és opcional); envia un enllaç de confirmació (24 hores) |
| `POST /confirma` | `{token, contrasenya}`: activa el compte, li crea un client propi i obre la sessió |
| `POST /sessio`, `DELETE /sessio`, `GET /` | Entrar, sortir i dades del compte |
| `POST /clau`, `DELETE /clau` | Crear o anul·lar la clau API. La nova es mostra un sol cop i substitueix l’anterior |
| `GET /agenda`, `PUT /agenda` | Contactes i grups (màxim 500 i 100). `versio` evita trepitjar canvis: 409 si ha canviat |
| `POST /enviar` | Un destinatari per petició. `codi` diu què ha passat: `acceptat`, `camps`, `compte`, `minut`, `dia`, `servei` o `incert` |

Per a un grup, el portal envia un correu per persona i s’atura al primer error. Amb `incert` el correu podria haver sortit: el portal no el repeteix ni ofereix repetir-lo. `#prova` manté l’enviament amb una clau API sense compte.
