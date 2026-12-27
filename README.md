# La Remesa · SMTP transaccional i API

**27/12/2026: FASES 1 i 1B desplegades amb aprovació, revisió `9457421` (arbre aprovat `e9dd324`).** PR #5 fusionada, SQLite 2, activació coordinada, dependències corregides i preservació de dades verificada. HTTPS/STARTTLS/AUTH comprovats sense enviar correu extern. [Resultats i prova manual del panell](docs/DESPLEGAMENT_POLITICA_2026-12-27.md). FASE 2 no iniciada.

El text següent conserva les evidències i la preparació dels increments anteriors; les mencions a FASE 1/1B «no desplegada» queden superades per la finestra autoritzada anterior.


Increment PROJ2 de CMXSI amb Haraka existent, API Express/SQLite i panell HTML/CSS/JS. **Revisió `04592a4` desplegada amb autorització al cloud el 26/12/2026: [panell HTTPS](https://laremesa.es/).** Salut pública, SMTP intern AUTH/STARTTLS i renovacions dry-run verificats sense enviar correu extern. La prova real posterior del 26/12 acredita panell → API → Haraka → Gmail: missatge rebut a Spam. Clau incorrecta rebutjada i clau vàlida acceptada; 401/200 esperats segons contracte. Sense capçaleres originals no s’afirma SPF/DKIM/DMARC PASS. El Mail-tester 10/10 històric correspon a una altra prova.

```text
Portal / aplicació → HTTPS nginx → Express 127.0.0.1:3000
                                      ↓ SQLite: client, clau, remitent, quota
                                      → STARTTLS + AUTH efímer atribuït → Haraka → cua SMTP
```

- `POST /api/enviar`: Bearer API key amb hash, validació, remitent autoritzat i límits; 200 només després d’acceptació SMTP.
- `GET /api/salut`: salut bàsica de l’API/SQLite.
- `/`: formulari de demostració sense persistència de la clau.
- Migració additiva repetible amb backup, alta sense reemplaçar clients, rotació/revocació i suspensió.
- Compte SMTP intern separat, TLS amb verificació de CA i nom, secrets fora de Git.
- Fitxers systemd/nginx, renovació webroot i desplegament incremental amb backups.

```bash
cd base-haraka
npm ci --ignore-scripts
cd ../app
npm ci --ignore-scripts
npx playwright install chromium
npm test
cd ..
bash deploy.sh --plan
```

Node >=22.16, OpenSSL i Bash per a les proves; Linux CI instal·la també les dependències del navegador. Resultats de la fase anterior: 11/11 proves amb Node 22.24.0 i 26.13.1; les proves ampliades de FASE 1 consten a [PROVES_FASE1](docs/PROVES_FASE1.md). El desplegador requereix el substrat SMTP cloud existent; no és un bootstrap complet des de zero. `--apply` modifica producció i exigeix la finestra aprovada de l’operador.

[PR #4](https://github.com/u1199/smtp_mail/pull/4) fusionada a master. [CI Ubuntu 24.04 superada](https://github.com/u1199/smtp_mail/actions/runs/51982027406) amb Node 22/26: proves, nginx, unitats i arrencada API amb permisos de SQLite i secrets comprovats. Cap desplegament automàtic al cloud.

Tancament: [cobertura acadèmica, prioritats i resum per al coordinador](docs/TANCAMENT_ACADEMIC.md), [diagnòstic de Spam i DNS](docs/LLIURABILITAT.md). **MVP d’enviament demostrable; requisits obligatoris del PROJ2 encara pendents.**

Guies: [instal·lació i recuperació](docs/INSTALLACIO.md), [API i panell](docs/API.md), [estat i pendents](docs/FULL_DE_RUTA.md), [proves](docs/PROVES.md), [evolució del stack](docs/decisions/09-evolucio-cloud-api.md), [acords històrics](docs/decisions/README.md), [glossari](GLOSSARY.md).

Haraka/Express/SQLite/nginx és l’evolució tècnica sol·licitada del prototip; no consta ratificació estratègica del canvi respecte Q12. Aquest increment cobreix text pla amb un destinatari i un remitent per client. HTML/adjunts aprovats, autogestió, historial, rebots, alertes i restauració assajada continuen pendents. No es declara complet el producte aprovat ni es confon acceptació SMTP amb lliurament a la bústia.

FASE 1 (27/12): política comuna SMTP/API i quota per destinatari implementades per revisió, **no desplegades**. El compte intern històric no pot enviar; l’API delega una admissió d’un sol ús vinculada al client. SMTP directe rellegeix política també en sessions obertes. [Disseny i decisions futures](docs/decisions/10-politica-comuna-smtp-api.md).

FASE 1B: activació coordinada amb barrera persistent, permisos WAL/SHM i recuperació assajats en Linux aïllat; node-gyp/tar corregits mantenint Haraka 3.4.4. Cloud inspeccionat només en lectura. [Evidències per entorn](docs/PROVES_FASE1.md). Cap desplegament ni inici de FASE 2.
