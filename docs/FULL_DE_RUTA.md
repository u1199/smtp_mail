# Full de ruta · 27/12/2026

## Desplegament autoritzat completat · 27/12/2026

**FASES 1 i 1B validades per l’usuari i desplegades.** [PR #5](https://github.com/u1199/smtp_mail/pull/5) fusionada com a `9457421`, arbre idèntic a l’aprovat `e9dd324`; [CI del merge verda](https://github.com/u1199/smtp_mail/actions/runs/52145919832). Worktree nou, original conservat i branca de treball no eliminada.

Una única execució de `--apply`, snapshot verificat i final `complete/success` a les 17:43:41 UTC. Esquema 2 íntegre; codi actiu coincident; Haraka 3.4.4 amb node-gyp/tar 13.2.0/8.0.2; clients, credencials, quotes, certificats, DKIM, Mailpit, cua i SSH preservats. HTTPS/STARTTLS/AUTH i negatives de política comprovats sense RCPT/DATA ni correu extern. Serveis actius; cap recuperació necessària. [Informe complet i límits](DESPLEGAMENT_POLITICA_2026-12-27.md).

Pendent només de prova manual controlada de l’usuari en aquesta finestra: enviament vàlid del panell a bústia pròpia amb la clau existent. El flux positiu nou i les polítiques A/B/concurrència tenen evidència local/CI; no es declara un lliurament extern nou sense aquesta prova. La FASE 2 no ha començat; continuen pendents historial i altres funcionalitats ja registrades.

Els apartats FASE 1/1B següents conserven la fotografia anterior a l’autorització/desplegament. Les seves frases «no desplegat», «sense merge» o «pendent d’aprovació» no descriuen l’estat actual d’aquest increment. Noves mutacions de producció requeriran una finestra autoritzada pròpia.

## FASE 1B — Consolidació per desplegar

Mateixa branca i [PR #5](https://github.com/u1199/smtp_mail/pull/5), sense merge ni desplegament. S’ha corregit l’activació: barrera persistent de systemd, aturada API/Haraka abans de mutar versions, migració i runtime/plugins coherents, comprovacions amb ambdós UID i obertura ordenada. Fallades posteriors tornen a bloquejar/aturar ambdós serveis. Recuperació preferida avançant, conservant DB i consum nous; mai tornar al plugin permissiu com a drecera.

Permisos de WAL/SHM assajats en Linux aïllat; Haraka adoptarà umask 0007 amb directori 2770 i fitxers 0660. Corregida la cadena node-gyp/tar amb versions 13.2.0/8.0.2, mantenint Haraka 3.4.4. Proves locals: 19 Node i 5 Python; [assaig Linux i lectura cloud diferenciats](PROVES_FASE1.md). La correcció encara no està aplicada al cloud.

Lectura cloud: esquema 1 íntegre, serveis actius, cap client actiu sense remitent explícit. No cal alterar clients automàticament. Si n’apareixen abans de la finestra, el preflight atura el desplegament: l’operador ha de validar/assignar el remitent o acordar una suspensió, amb autorització; no s’infereix ni es regenera cap credencial.

Pendent d’aprovació: fusió de la PR i finestra de desplegament sobre un commit net aprovat, amb interrupció breu d’admissió SMTP/API, actualització/migració i arrencada coordinada. [Procediment i recuperació](INSTALLACIO.md), [decisió 11](decisions/11-consolidacio-desplegament.md). La fase 2 no ha començat; no s’han implementat contactes/grups/plantilles/historial ni enviaments múltiples.

## FASE 1 — Política comuna SMTP/API

Implementada a `feature/politica-comuna-smtp-api`, des de `master` net i sincronitzat amb `origin/master` (`21d9c71`, PR #4 fusionada). **Canvis locals/publicació per revisió; no desplegats al cloud.**

- Mòdul compartit d’identitat, estat actiu, remitent i quota, aplicat a API i SMTP directe. Revalidació en connexions ja autenticades i abans de la cua.
- Autorització SMTP opaca d’un sol ús per a API→Haraka, vinculada a client/remitent/destinatari i clau API vigent. El compte intern històric es conserva per diagnòstic, però no pot enviar sense admissió atribuïda.
- Comptador existent compartit per destinatari, reserva atòmica i sense doble càrrec. Un únic RCPT; errors posteriors retenen reserva conservadora. Migració 1→2 additiva amb backup i reversió estructural assajada.
- Proves SMTP locals amb Haraka real, STARTTLS, dos clients, concurrència entre canals, canvis en sessions obertes, errors i descart final. Vegeu [evidències](PROVES_FASE1.md) i [decisió tècnica 10](decisions/10-politica-comuna-smtp-api.md).

**Decisions funcionals aprovades per l’usuari el 27/12 i pendents de ratificació conjunta:** contactes editables; grups editables amb pertinença múltiple; CSV opcional; plantilles `{{nom}}` i `{{usuari}}`; enviaments independents per destinatari amb historial individual. Queden per a fases posteriors. No inclou newsletters ni campanyes comercials. Es registra com a acord nou; Q2–Q18/D01–D23 es conserven sense reescriptura retrospectiva.

Seguiment 1B: activació i recuperació ja assajades en Linux aïllat; revisar i ratificar amb el company abans de fusionar. Desplegament només en una finestra autoritzada posterior. Cal remitent explícit per als clients SMTP antics; l’avís de `tar` queda corregit a la release 1B, pendent d’aplicar al cloud. Continuen pendents seguiment persistent, administració delegada, HTML/adjunts aprovats, supervisió/alerta i recuperació/reconstrucció completa; cap nova funcionalitat futura s’ha implementat ara.

## Estat anterior conservat · 26/12/2026

La resta del document és la fotografia històrica prèvia a aquesta fase. Les mencions a PR #4 oberta i a política comuna pendent descriuen aquell moment; #4 ja està fusionada i la política nova encara no està desplegada.

### Full de ruta anterior · 26/12/2026

Branca `feature/api-portal-cloud`, base `5cb822d`. **Increment API/portal desplegat amb autorització sobre la revisió `04592a4` el 26/12/2026.** Panell: [https://laremesa.es/](https://laremesa.es/). Comprovacions crítiques de la finestra de desplegament superades sense enviar correu extern. Posteriorment, l’usuari ha provat el panell fins a Gmail: recepció confirmada a Spam, amb autenticació del missatge pendent de l’original. El producte complet definit pels acords Q2–Q18 encara té funcionalitats pendents.

## Transport existent

El company ha migrat Haraka, STARTTLS, SMTP AUTH, DKIM i enviament extern al cloud, segons el context aportat, amb evidències de Gmail i Mail-tester 10/10. Les proves històriques no s’han repetit. La nova prova real del panell aportada per l’usuari es registra separadament a [PROVES](PROVES.md#prova-real-posterior-panell--api--haraka--gmail-2612).

L’estat anterior (nginx absent, esquema antic i renovació `standalone`) es conserva a les [precondicions històriques](PROVES.md#precondicions-cloud-verificades-sense-desplegar-2612). El checkout original `/root/correu_smtp` continua a `5cb822d`; s’ha desplegat des del worktree separat `/root/correu_smtp-api-portal`, net i a `04592a4`. No s’han mostrat credencials ni contingut de correus.

## Increment implementat

| Peça | Estat real |
|---|---|
| Migració SQLite additiva, backup en línia, integritat i repetició | Aplicada al cloud amb còpia prèvia verificada; client i hash SMTP antics conservats, integrity_check=ok |
| Alta sense reemplaçar, clau de 32 bytes, hash, rotació/revocació, suspensió | Provat; existents conserven SMTP i no obtenen autorització API implícita |
| Identitat SMTP interna separada, .env privat, hash scrypt | Proveïda al cloud; AUTH real amb TLS verificat superat, sense MAIL/RCPT/DATA |
| `POST /api/enviar`, Bearer, remitents, validació, límits | Proves positives/negatives superades |
| Nodemailer STARTTLS, verificació de CA i nom, SMTP AUTH | Proves locals i verify real API→Haraka superats. SMTP públic STARTTLS/certificat/AUTH anunciat verificats des de Windows |
| Formulari HTML/CSS/JS de mateixa API | Provat localment en Chromium; HTML públic HTTPS 200. Prova real posterior: acceptació SMTP i recepció Gmail a Spam, informades i verificades visualment per l’usuari |
| systemd, nginx HTTPS, Certbot webroot, desplegament incremental | Haraka/Mailpit/API/nginx/timer actius i habilitats; HTTPS 200, HTTP 301, dues renovacions dry-run superades; ports auxiliars confinats |
| Publicació GitHub | Branca publicada i [PR #4 per revisió](https://github.com/u1199/smtp_mail/pull/4); CI verda en Node 22/26; no merge a master |

## Resultat de la finestra autoritzada

S’ha invocat `sudo bash /root/correu_smtp-api-portal/deploy.sh --apply` una sola vegada, sobre `04592a4`, després de verificar commit net, Haraka actiu i SSH independent. Snapshot nou `/var/backups/proj2-api/20261226T183845Z-50382`, creat i verificat abans dels canvis. Hook acotat instal·lat abans de paquets/Certbot. Reinici necessari d’Haraka per AUTH/drop-in; Mailpit manté el PID anterior. Sense canvis al tallafoc ni restauracions automàtiques.

Checkpoint final `complete/success` a les 18:46:04 UTC i marcador `incomplete` absent. `--check` posterior correcte. Clients/hashes, dades de Mailpit i fitxers SMTP TLS/DKIM preservats. HTTPS públic i SMTP TLS/AUTH verificats sense enviament; renovació de les dues línies via webroot i dry-run correcte. Detall i incidències a [PROVES](PROVES.md#desplegament-controlat-de-04592a4-2612).

## Tancament del MVP i següents passos

La prova amb API key de client i remitent `avisos@laremesa.es` ja s’ha completat per l’usuari: clau incorrecta rebutjada, clau vàlida acceptada, assumpte «Prova d'enviament», Gmail rep a Spam. No cal repetir-la. Els 401/200 són els esperats pel contracte; no s’ha aportat captura HTTP. [Diagnòstic](LLIURABILITAT.md): DNS/PTR coherents, DKIM 2048 coincident amb el servidor, DMARC `p=none`; cap resultat PASS del missatge afirmat sense original.

La [matriu acadèmica](TANCAMENT_ACADEMIC.md) fixa els P0: quotes i política comunes SMTP/API, seguiment persistent consultable, administració delegada amb aïllament A/B, supervisió/alerta, recuperació i reconstrucció assajades, evidència d’autenticació Gmail. HTML/adjunts i límits aprovats continuen com a compromisos propis pendents. Compose no és una exigència literal del PDF.

Sessió de tancament: només documentació i inspecció de DNS/configuració en lectura; cap correu nou, servei alterat, reinici, desplegament o canvi DNS. No repetir `--apply` ni fusionar sense aprovació. Restauració assajada i persistència després d’un reinici del host continuen pendents. Preparar oral 14/01 i informe 21/01 amb evidències reals i limitacions explícites.

## Pendents del producte aprovat

Ratificació del canvi tècnic respecte Q12; quotes i revocació comunes a cada missatge SMTP/API; verificació DNS multiclient; HTML i adjunts amb política Q3–Q10; límit MIME final de 20 MiB i control d’ocupació de cues; sessió humana, autogestió, consum i historial; idempotència/correlació i rebots; alertes; còpies externes, retenció i restauració assajada; instal·lació completa des de zero i portabilitat. Compose és una preferència del disseny aprovat, no una exigència literal del PDF. Aquest increment no modifica aquests compromisos ni acredita els volums comercials de Q15.

Referències: [proves](PROVES.md), [evolució d’arquitectura](decisions/09-evolucio-cloud-api.md), [full de ruta anterior](historic/FULL_DE_RUTA-2026-12-13.md). Els documents històrics es conserven datats i no descriuen l’estat operatiu actual.
