# Política comuna SMTP/API · 27/12/2026

Estat: FASE 1 implementada per revisió; **no desplegada**. Conserva Express, Haraka, SQLite, nginx i systemd i els tres fluxos: panell→API→Haraka, aplicació→API→Haraka i SMTP AUTH directe→Haraka. Cap segona API ni servei de política. La implementació compartida és `base-haraka/plugins/client_policy.js`, importada per Express i pel plugin AUTH.

> Consolidació 1B: l’activació coordinada, els permisos WAL/SHM i la correcció de dependències estan descrits a [11](11-consolidacio-desplegament.md), amb assaig Linux i lectura cloud separats. Les mencions següents a assajos pendents són la situació de FASE 1 anterior a 1B.

## Identitat i admissió

- SMTP directe: AUTH amb la contrasenya existent, TLS obligatori. La sessió conserva l’usuari i l’empremta del verificador SMTP, mai la contrasenya. Cada MAIL, RCPT, DATA, final de DATA i entrada a cua rellegeix l’estat actual. Canviar la contrasenya invalida també sessions obertes. `suspend` talla els dos canals; `revoke` revoca la clau API, no la contrasenya SMTP independent.
- API: Bearer identifica el client. Una transacció `BEGIN IMMEDIATE` revalida identitat/estat/remitent, reserva quota i crea una autorització aleatòria de 32 bytes. SQLite només desa el hash del token i la vinculació amb usuari, empremta de la clau API, remitent, destinatari i dia UTC. Cap token es retorna al consumidor HTTP.
- API→Haraka: Nodemailer usa AUTH per missatge, usuari reservat `proj2-admission` i token com a credencial efímera. Haraka només l’accepta amb TLS des de loopback. Consum atòmic a RCPT, vinculat a UUID de transacció, sense nova reserva. No es pot reutilitzar després de RSET, en una altra sessió ni amb un destinatari diferent. Caduca als cinc minuts; les autoritzacions caducades es purguen en crear-ne de noves.
- La credencial SMTP interna històrica es conserva i continua servint per `verify()`/diagnòstic AUTH. **No autoritza MAIL**. Conèixer-la no permet triar client, remitent o evitar quota. Les capçaleres `X-Client-*` no s’utilitzen per autoritzar ni atribuir.
- L’API fixa envelope i From. Haraka exigeix envelope autoritzat i exactament un Header From amb una sola bústia coincident, admetent nom visible; rebutja From absent/duplicat/múltiple i els camps Sender/Resent-From en aquest increment. Cap inferència del domini a partir de l’usuari. Clients antics sense `authorized_from` s’han de configurar explícitament amb la CLI abans d’enviar.

Les revalidacions s’apliquen abans d’acceptar el missatge a la cua; una suspensió posterior no retira correus ja acceptats. No hi ha una transacció distribuïda amb el transport de sortida. L’accés d’escriptura a SQLite i els processos locals són una frontera de confiança, igual que al MVP.

## Quota i errors

`api_usage` manté el nom per preservar dades, però ara és el comptador **comú de destinataris reservats per admissió**, no correus lliurats ni facturació. Límit inicial existent: 100/dia UTC per client. La rotació de credencial no reinicia el consum.

L’API reserva abans del contacte SMTP; SMTP directe reserva a `rcpt_ok`, després de la decisió de relay i abans del 250 de RCPT. La lectura de política i la reserva s’executen dins de la mateixa transacció d’escriptura. Un UPDATE condicional impedeix superar el límit sota concurrència de processos. A API→Haraka es consumeix l’autorització existent, **no es torna a incrementar** el comptador. Es rebutja qualsevol segon RCPT, fins i tot repetit; no s’han habilitat múltiples destinataris ni grups.

Es conserva la semàntica conservadora del MVP: errors posteriors, abandonament, pèrdua de resposta o resultat incert retenen la reserva. Fallar abans del COMMIT desfà tant reserva com autorització. No hi ha devolució automàtica ni reintent automàtic; això evita alliberar quota d’un missatge potser acceptat. Una petició nova és una admissió nova: no és idempotència persistent d’enviaments.

BD bloquejada, absent, esquema incorrecte o error de política: rebuig temporal SMTP 4xx i API 503; cap acceptació per defecte. Política explícitament denegada: SMTP 5xx i API 401/403. Quota: SMTP 4xx; API 429 si detectada en reservar, 503 si hi ha un canvi o error posterior al contacte SMTP. Una reducció de quota per sota del consum també bloqueja admissions en curs abans de la cua.

## Migració i desplegament pendent

Esquema 1→2 additiu: `smtp_admissions` i índex d’expiració; no canvia clients, hashes, secrets, `api_usage` ni missatges. Backup SQLite en línia i integrity_check abans de migrar; segona execució sense canvis. La reversió estructural assajada consisteix a eliminar només `smtp_admissions` i la fila 2 d’`api_schema`, amb els serveis d’admissió aturats en un entorn aïllat. No restaurar una BD antiga damunt del consum nou. Tornar al codi anterior reobre el buit de política SMTP: no és una reversió segura funcionalment.

`deploy.sh` prepara còpia del mòdul tant a la release API com al directori de plugins Haraka, i snapshot del mòdul anterior si existeix. No s’ha executat `--apply`, ni contactat el cloud. En una finestra futura cal activar API/plugin/esquema com un conjunt coherent; evitar trànsit d’admissió durant l’activació perquè el plugin antic no entén els tokens. Cal assajar permisos d’escriptura Haraka/SQLite, recuperació i activació conjunta en Linux aïllat abans de producció. Els comptes de client han de tenir remitent autoritzat i no poden fer servir el nom reservat `proj2-admission`.

## Decisions funcionals futures

**Aprovades per l’usuari el 27/12/2026 i pendents de ratificació conjunta amb el company:** contactes editables; grups editables amb pertinença múltiple; importació CSV opcional; plantilles `{{nom}}` i `{{usuari}}`; un enviament independent per destinatari amb historial individual. No inclou newsletters ni campanyes comercials. No s’implementen en FASE 1 i no modifiquen retroactivament Q2–Q18/D01–D23. La futura resolució d’un grup haurà d’aplicar quota i admissió individual a cada destinatari; encara no està habilitada.

Vegeu [evidències de FASE 1](../PROVES_FASE1.md), [full de ruta](../FULL_DE_RUTA.md) i [històric 09](09-evolucio-cloud-api.md).
