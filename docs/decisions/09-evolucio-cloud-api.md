# Evolució tècnica del prototip cloud · 26/12/2026

Estat: implementació sol·licitada per l’usuari; **no acredita ratificació estratègica de Q12**. Els acords Q2–Q18 continuen sent la referència. L’abast d’aquest increment és l’enviament de text per API i portal, sobre el transport cloud existent.

> Actualització 27/12: aquest registre conserva la implementació del 26/12. La política/atribució noves, encara no desplegades, són a [10](10-politica-comuna-smtp-api.md).

## Motiu i correspondència

| Selecció inicial condicionada | Prototip actual / increment | Justificació i límits |
|---|---|---|
| Postfix, Dovecot auth, Rspamd | Haraka 3.4.4, plugin AUTH SQLite, DKIM | Preservar el transport que el company ha migrat i provat. No implementar un segon motor ni donar per coberta tota la política comuna |
| FastAPI, PostgreSQL | Express 5, `node:sqlite` | Un runtime Node, migració additiva del model existent i operació petita. No acredita escala, alta disponibilitat ni aïllament per procés |
| Caddy | nginx, Certbot webroot | Petició actual explícita; publicar mateixa web/API i compartir HTTP-01 sense aturar nginx |
| Docker Compose preferit | systemd, usuari `proj2-api` | Integració incremental amb el cloud existent. Bootstrap complet i perfil Compose encara pendents |
| SMTP intern proposat per client | Compte intern únic separat en `smtp_internal`, només AUTH des de loopback | Implementació petita demanada ara. L’API fixa identitat/remitent i reserva quota. Haraka veu una identitat de servei comuna: **no hi ha quota comuna SMTP/API ni atribució multiclient al transport** |

## Flux implementat

```mermaid
flowchart LR
  P[Portal o aplicació] -->|HTTPS + Bearer| N[nginx]
  N -->|localhost:3000| A[Express]
  A -->|hash, estat, remitent, reserva diària| D[(SQLite)]
  A -->|localhost:587 STARTTLS + SMTP AUTH intern| H[Haraka i DKIM]
  H --> Q[Cua i transport existents]
```

API key: 32 bytes aleatoris, prefix `proj2_`, hash SHA-256 sense secret recuperable. La clau té prou entropia per a aquest verificador; les contrasenyes SMTP continuen amb scrypt i sal independent. No es tracta una contrasenya humana com una API key.

Clients existents: `hash` i `usuari` preservats; `active=1`, límit API inicial 100 reserves/dia UTC, remitent i clau API inicialment nuls. L’operador ha d’autoritzar explícitament una bústia abans de poder enviar per API. No s’infereix domini autoritzat del nom d’usuari. Un remitent per client en aquest increment.

La reserva és una sentència SQLite atòmica abans del contacte SMTP. Errors i resultats incerts consumeixen quota per evitar amplificar reintents. No és facturació per lliurament ni deduplicació: falta idempotència persistent. `200` significa resposta final SMTP d’acceptació; els errors retornen `503` sense reinjecció automàtica.

La política nova s’aplica a l’API. El plugin comprova activació en AUTH, no revalida les sessions SMTP ja autenticades a cada DATA. No es presenta aquest increment com a resolució dels requisits pendents de política comuna, adjunts, HTML, mida final de 20 MiB, DNS, rebots, historial, autogestió o monitoratge amb alertes.

## Permisos i desplegament

`proj2-api` només escolta a IPv4 de loopback. `proj2-data` permet accés al fitxer SQLite i al seu journal a l’API i a Haraka; la cua i els backups es mantenen privats. Aquesta compartició del fitxer dóna a l’API accés als verificadors SMTP: és una limitació explícita de SQLite en un sol fitxer. Secrets recuperables només a `/etc/proj2-api/.env`, root:root 0600, carregat per systemd. Codi de releases root i només lectura. El desplegador no actualitza Haraka, la configuració de transport SMTP, DKIM, Mailpit ni el tallafoc existent; canvia el plugin AUTH i un drop-in de permisos de DB, amb reinici condicional necessari. El drop-in evita que StateDirectory restableixi 0700 i bloquegi l’API.

La validació de cobertura DNS comprova la sortida de `openssl x509 -checkhost`: aquesta ordre pot retornar codi 0 encara que el nom no coincideixi. Hi ha prova negativa de regressió. El certificat SMTP no cobreix `laremesa.es`; es preveu un certificat web separat. Els hooks queden acotats a la línia renovada i només reinicien Haraka quan han canviat els seus fitxers TLS.

Fonts d’implementació: [SMTP Nodemailer](https://nodemailer.com/smtp), [controls d’accés a fitxers i URLs](https://nodemailer.com/message.html), [renovació i reconfiguració Certbot](https://eff-certbot.readthedocs.io/en/stable/using.html). Consultades per a aquest increment; no substitueixen les proves d’execució.

## Seguiment de tancament del 26/12

La prova real aportada per l’usuari confirma el recorregut panell→API→Haraka→Gmail, amb recepció a Spam. Acceptació SMTP i recepció són evidències diferents; autenticació del missatge pendent de capçaleres. DNS/PTR i clau DKIM pública coherents en la inspecció de lectura. [Diagnòstic i accions condicionades](../LLIURABILITAT.md).

No es canvia l’arquitectura ni es ratifica Q12 implícitament. Es prioritzen els requisits literals encara oberts de quotes comunes, seguiment, administració delegada/aïllament i operació/recuperació. HTML/adjunts són compromisos propis aprovats pendents; Compose és una preferència tècnica, no obligació del PDF. [Matriu i pla de gener](../TANCAMENT_ACADEMIC.md). Cap canvi públic de DNS/serveis durant aquest tancament.
