# Full de ruta · 26/12/2026

Branca `feature/api-portal-cloud`, base `5cb822d`. **Increment API/portal implementat i provat localment; desplegament públic pendent d’aprovació.** No s’ha modificat producció. El producte complet definit pels acords Q2–Q18 encara té funcionalitats pendents.

## Transport existent

El company ha migrat Haraka, STARTTLS, SMTP AUTH, DKIM i enviament extern al cloud, segons el context aportat, amb evidències de Gmail i Mail-tester 10/10. No s’han repetit aquestes proves ni s’ha enviat correu extern en aquest increment.

Comprovacions puntuals de lectura via `ssh proj2-cloud`: checkout `/root/correu_smtp` net a `5cb822d`; Node 22.24.0; Haraka actiu amb usuari dedicat; una taula `clients(usuari,hash)` i un client; Mailpit a loopback 1025/8025; SMTP a 587; nginx encara absent; Certbot 2.9.0. Certificat SMTP del 25/12/2026 al 25/03/2027 amb SAN exclusiu `correu.laremesa.es`, renovador `standalone`. No s’han extret credencials ni contingut de correus.

## Increment implementat

| Peça | Estat real |
|---|---|
| Migració SQLite additiva, backup en línia, integritat i repetició | Provat localment sobre fixture amb relacions |
| Alta sense reemplaçar, clau de 32 bytes, hash, rotació/revocació, suspensió | Provat; existents conserven SMTP i no obtenen autorització API implícita |
| Identitat SMTP interna separada, .env privat, hash scrypt | Provisió i preservació provades localment; sense compte nou al cloud encara |
| `POST /api/enviar`, Bearer, remitents, validació, límits | Proves positives/negatives superades |
| Nodemailer STARTTLS, verificació de CA i nom, SMTP AUTH | Integració local amb receptor sintètic; negatives TLS/AUTH superades |
| Formulari HTML/CSS/JS de mateixa API | Provat en Chromium amb fetch real, èxit/error i vista mòbil |
| systemd, nginx HTTPS, Certbot webroot, desplegament incremental | Bash, nginx i unitats validats; API arrencada i permisos SQLite/.env comprovats a CI Ubuntu 24.04. Renovació ACME i execució cloud pendents |
| Publicació GitHub | Branca publicada i [PR #4 en esborrany](https://github.com/u1199/smtp_mail/pull/4); CI verda en Node 22/26; no merge a master |

## Següent finestra autoritzada

Preparació posterior a la revisió de PR #4: ordre del hook corregit abans de qualsevol Certbot/paquets, checkpoints i bloqueig de reexecució davant fallada parcial, backup ampliat i verificat. 4 proves de desplegament i 11 d’API superades, CI Node 22/26 verda. Worktree separat cloud preparat i `--check` de la branca nova superat; SSH independent i snapshot privat verificats. **L’usuari encara no ha autoritzat `--apply`**. Detall a [PROVES](PROVES.md#precondicions-cloud-verificades-sense-desplegar-2612).

Revisar el pla i riscos de [desplegament](INSTALLACIO.md), executar `--check`, backup i `--apply`, verificar HTTPS i renovació dry-run, rebuig extern de ports interns i una demostració amb bústia controlada. Aturar-se davant errors; recuperar des del backup sense substituir dades vives. No donar per lliurat un missatge només perquè l’API respon 200.

## Pendents del producte aprovat

Ratificació del canvi tècnic respecte Q12; quotes i revocació comunes a cada missatge SMTP/API; verificació DNS multiclient; HTML i adjunts amb política Q3–Q10; límit MIME final de 20 MiB i control d’ocupació de cues; sessió humana, autogestió, consum i historial; idempotència/correlació i rebots; alertes; còpies externes, retenció i restauració assajada; instal·lació completa des de zero i portabilitat Compose. Aquest increment no modifica aquests compromisos ni acredita els volums comercials de Q15.

Referències: [proves](PROVES.md), [evolució d’arquitectura](decisions/09-evolucio-cloud-api.md), [full de ruta anterior](historic/FULL_DE_RUTA-2026-12-13.md). Els documents històrics es conserven datats i no descriuen l’estat operatiu actual.
