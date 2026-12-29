# La Remesa

**La Remesa és un servei per enviar avisos per correu.** Serveix, per exemple, perquè una comunitat de veïns avisi d'un tall d'aigua o perquè un restaurant confirmi una reserva. Es pot fer servir de dues maneres:

- **des de la web**, [laremesa.es](https://laremesa.es): crees un compte, hi apuntes els contactes i escrius;
- **des d'un altre programa**, amb una clau API: el programa demana l'enviament i el correu surt sol.

D'això se'n diu *correu transaccional*: correus que s'envien a una persona concreta perquè ha passat alguna cosa.

El servidor de correu és nostre: no contractem cap servei d'enviament. Fem servir [Haraka](https://haraka.github.io/) com a motor SMTP i hem fet la resta: els comptes, els permisos, els límits, l'API i la web.

Projecte PROJ2 de CMXSI, Universitat de Girona.

## Com funciona

```mermaid
flowchart LR
  P[Persona amb el navegador] -->|HTTPS| N[nginx]
  A[Altres programes] -->|HTTPS + clau API| N
  N --> W[Web i API<br>Node + Express]
  W -->|SMTP xifrat| H[Haraka]
  W <--> D[(SQLite)]
  H <--> D
  H -->|SMTP + signatura DKIM| G[Gmail, Outlook...]
```

| Peça | Què fa |
|---|---|
| **nginx** | És la porta d'entrada. Posa l'HTTPS i passa les peticions a la web. |
| **Web i API** (`app/`) | Ensenya les pantalles, gestiona els comptes i decideix si un correu es pot enviar. |
| **Haraka** (`base-haraka/`) | És el servidor de correu. Torna a comprovar els permisos, signa el missatge i el porta al servidor del destinatari. |
| **SQLite** | Una sola base de dades, compartida per la web i Haraka. |

La web només escolta dins del mateix servidor: des d'Internet cal passar per nginx.

### El camí d'un correu

1. Algú prem «Envia» a la web, o un programa crida `POST /api/enviar`.
2. `app/server.js` comprova qui és, que les dades siguin correctes i que no s'hagi passat del límit per minut.
3. `client_policy.js` suma el correu al límit diari i crea un **permís d'un sol ús**, que només val per a aquell remitent i aquell destinatari i caduca al cap de 5 minuts.
4. La web entrega el correu a Haraka amb aquest permís.
5. `auth_clients.js`, dins de Haraka, comprova que el permís sigui bo i no s'hagi fet servir.
6. Haraka signa el correu amb DKIM, el posa a la cua i el lliura al servidor del destinatari.

La resposta «acceptat» vol dir que Haraka té el correu. **No vol dir que ja hagi arribat a la bústia.**

### Com es crea un compte

1. La persona omple el formulari. El compte queda pendent i encara no pot entrar.
2. Rep un correu amb un enllaç que val 24 hores.
3. Obre l'enllaç i hi escriu la contrasenya que havia triat. Així ningú no pot activar un compte amb l'adreça d'un altre.
4. El compte s'activa sol, amb un límit de 50 correus al dia.

## Com està organitzat el codi

```text
app/            la web i l'API
  public/       el que s'executa al navegador
  test/         proves automàtiques
base-haraka/    el servidor de correu
  config/       configuració de Haraka
  plugins/      els nostres plugins
deploy.sh       instal·la la versió nova al servidor
deploy/         fitxers i ajudants del desplegament
tls/            xifratge de Haraka i eines de les primeres proves
docs/           documentació detallada
```

### Al servidor: `app/`

| Fitxer | Què hi trobaràs |
|---|---|
| `server.js` | L'arrencada, l'API pública i la funció `deliver`, per on passen **tots** els enviaments. |
| `comptes.js` | Registre, confirmació, sessió, clau API i agenda de cada compte. |
| `historial.js` | Apunta cada enviament i el retorna a la web. |
| `db.js` | Les taules, la migració i el hash de claus i contrasenyes. |
| `validation.js` | Comprova que el destinatari, l'assumpte, el text i els fitxers siguin correctes. |
| `smtp.js` | La connexió xifrada amb Haraka. |
| `revisa.js` | Eina de terminal per revisar, aprovar o esborrar comptes. |
| `provision-internal.js` | Crea la contrasenya interna de l'API durant el desplegament. |

### Al navegador: `app/public/`

És una sola pàgina: `index.html` conté totes les pantalles i `portal.js` ensenya la que toca segons l'adreça (`#entra`, `#panell`, `#gent`...).

| Fitxer | Què hi trobaràs |
|---|---|
| `index.html` | Els textos i l'estructura de totes les pantalles. |
| `style.css` | Els colors i el disseny. |
| `portal.js` | Canvi de pantalla, sessió, enviament i clau API. |
| `agenda.js` | Contactes i grups. Cada canvi es desa al compte. |
| `adjunts.js` | Fitxers adjunts. Redueix les fotos grans abans d'enviar-les. |
| `historial.js` | La pantalla amb els correus enviats. |
| `eines.js` | Funcions petites que fan servir els altres fitxers. |
| `portada.js` | L'animació de la portada i els exemples. No envia res. |
| `arrencada.js` | Evita que la pàgina parpellegi mentre es carrega. |

### Al servidor de correu: `base-haraka/`

| Fitxer | Què hi trobaràs |
|---|---|
| `config/plugins` | Quins plugins estan activats, i en quin ordre. |
| `config/smtp.ini` | El port on escolta Haraka (587). |
| `config/me`, `config/host_list` | El nom del servidor i el domini propi. |
| `plugins/client_policy.js` | Les normes: qui pot enviar, amb quin remitent i quants correus al dia. Les comparteixen la web i Haraka. |
| `plugins/auth_clients.js` | Aplica aquestes normes a cada pas de la connexió SMTP. |
| `plugins/alta_client.js` | Eina de terminal per crear, suspendre o canviar clients. |

### La base de dades

| Taules | Què guarden |
|---|---|
| `clients` | Qui pot enviar: remitent autoritzat, clau i límit diari. |
| `comptes`, `sessions`, `verificacions` | Els comptes de la web, qui ha entrat i els enllaços pendents. |
| `contactes`, `grups`, `grup_contactes` | L'agenda de cada compte. |
| `enviaments` | L'historial, durant un any: data, assumpte, destinatari i resultat. Ni el text ni els fitxers. |
| `api_usage`, `smtp_admissions` | Quants correus s'han enviat avui i els permisos d'un sol ús. |
| `smtp_internal` | El compte intern que fa servir l'API. |

Un **compte** és la persona que entra a la web. Un **client** és qui té permís per enviar. Quan un compte s'activa, se li assigna un client.

## Seguretat

- **Contrasenyes i claus:** la base de dades només en guarda el hash, mai el valor original.
- **Connexions xifrades:** HTTPS a la web i TLS obligatori per connectar-se a Haraka.
- **Remitent fix:** cada client només pot enviar des de la seva adreça autoritzada.
- **Límits:** per minut i per dia, i també als intents d'entrar i de registrar-se.
- **SPF, DKIM i DMARC:** permeten que Gmail i els altres comprovin que el correu és realment de `laremesa.es`.
- **Secrets fora del Git:** les contrasenyes i les claus privades només són al servidor.

## Enviar un correu des d'un programa

La clau es crea des de la web, un cop iniciada la sessió.

```bash
curl https://laremesa.es/api/enviar \
  -H "Authorization: Bearer LA_TEVA_CLAU" \
  -H "Content-Type: application/json" \
  -d '{"destinatari":"marta@exemple.cat","assumpte":"Taula reservada","text":"T’esperem divendres a les 21 h."}'
```

La clau s'ha de guardar al servidor de qui la fa servir, mai en una pàgina que es vegi des del navegador. Tots els camps i codis d'error són a [docs/API.md](docs/API.md).

## Provar el codi

Calen Node 22.16 o més nou, OpenSSL i Bash.

```bash
(cd base-haraka && npm ci --ignore-scripts)
cd app
npm ci --ignore-scripts
npx playwright install chromium
npm test
```

Les proves creen una base de dades temporal, obren la web en un navegador real i no envien cap correu fora. El GitHub també les executa cada cop que es puja codi.

## Actualitzar el servidor

```bash
cd /root/correu_smtp
git pull
bash deploy.sh --check
nohup bash deploy.sh --apply > /root/backups/deploy-$(date +%F-%H%M).log 2>&1 &
```

- `--check` mira si es pot desplegar i què canviaria de la configuració de Haraka. No toca res.
- `--apply` fa una còpia de seguretat, atura la web i el correu, instal·la la versió nova, la comprova i ho torna a engegar. Ha acabat quan el registre diu `Cloud MVP deployed`.
- **Si falla,** deixa els serveis tancats i diu en quina fase s'ha aturat. No s'ha de tornar a llançar sense revisar-ho: vegeu la [guia d'instal·lació i recuperació](docs/INSTALLACIO.md).

`deploy.sh` actualitza un servidor que ja té Haraka funcionant. No n'instal·la un des de zero.

## Què no fa encara

- El text dels correus és pla, sense HTML.
- Cada correu té un sol destinatari. Per escriure a un grup, la web n'envia un a cada persona.
- No avisa si un correu ha rebotat: l'historial només diu si ha sortit.

## Més informació

- [API i web](docs/API.md)
- [Instal·lació, configuració i recuperació](docs/INSTALLACIO.md)
- [Proves fetes](docs/PROVES.md)
- [Per què un correu pot anar a Spam](docs/LLIURABILITAT.md)
- [Full de ruta](docs/FULL_DE_RUTA.md)
- [Decisions del projecte](docs/decisions/README.md)
- [Glossari](GLOSSARY.md)
- [README anterior, amb el registre dels desplegaments](docs/historic/README-2026-12-27.md)
