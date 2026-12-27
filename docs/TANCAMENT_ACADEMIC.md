# Tancament acadèmic · actualitzat el 27/12/2026

## Increment desplegat el 27/12

FASES 1/1B validades per l’usuari, PR #5 fusionada i política comuna desplegada com a `9457421`, amb esquema 2, preservació de dades i serveis comprovats. A/B, quota compartida, ús únic i concurrència estan provats en local/runner; al cloud s’han verificat codi coincident, TLS/AUTH i rebuig de MAIL del compte intern, sense consumir quota ni enviar correu extern. [Informe i límits](DESPLEGAMENT_POLITICA_2026-12-27.md).

Això avança els P0 de política comuna/quotes. Encara falta la prova manual positiva del panell després d’aquest desplegament, SMTP AUTH de client final i autenticació del nou missatge si s’envia. No completa seguiment persistent, administració delegada, HTML/adjunts, supervisió, restauració/reconstrucció completa ni tot el PROJ2. FASE 2 no iniciada.

La matriu i actualitzacions prèvies següents es conserven com a fotografia del 26/12 i de la preparació de FASE 1/1B; els seus pendents de política «per implementar/desplegar» se substitueixen per aquest estat, sense eliminar els altres compromisos.

**MVP d’enviament demostrable; PROJ2 encara incomplet.** La prova web→Gmail tanca la demostració d’enviament, amb recepció a Spam. No tanca quotes comunes, seguiment ni operació multiclient.

## Actualització FASE 1 · 27/12/2026

La PR #4 està fusionada a master. La política comuna SMTP/API, quota agregada, atribució API→Haraka i revalidació de sessions obertes s’han implementat per revisió, amb proves locals Haraka a [PROVES_FASE1](PROVES_FASE1.md). Això avança els P0 de seguretat/aïllament i quotes; **no acredita desplegament ni cobertura completa del PROJ2**. La matriu del 26/12 següent es conserva com a fotografia anterior; el cloud continua amb la revisió desplegada anterior.

Les decisions noves de contactes/grups/CSV/plantilles i enviaments individuals consten al [full de ruta](FULL_DE_RUTA.md) com a aprovades per l’usuari i pendents de ratificació conjunta, sense alterar Q2–Q18. No implementades en FASE 1. Seguiment, administració delegada, HTML/adjunts, supervisió, recuperació i ratificació estratègica de Q12 continuen pendents.

FASE 1B afegeix barrera de desplegament, permisos WAL/SHM i recuperació sense sobreescriure consum, assajats en Linux aïllat. El cloud només s’ha inspeccionat en lectura; no s’hi ha desplegat ni restaurat res. [Evidències](PROVES_FASE1.md). Això no tanca reconstrucció completa, supervisió ni seguiment d’enviaments.

## Fonts i criteri

Enunciat original disponible al workspace: `PROJ2/docs/references/cmxsi_PROJ2_escenari_entregues_temes.pdf`, quatre pàgines llegides en aquesta sessió. SHA-256 `52d78af37044993998bfe0cb1620fc1cfb58b88405e49cf25cc142ee1d3525db`. No està inclòs al repositori de codi. Feedback local `PROJ2/xerrada.txt`: servidor propi operat per ISP, evitar Postal, API pròpia i web sobre la mateixa API. Acords [Q2–Q18/D01–D23](decisions/03-decisions-i-alternatives.md) i [revisió 08](decisions/08-revisio-final-requisits-i-validacions.md).

El PDF p.4, tema 6, exigeix SMTP + API, enviament automatitzat, SPF/DKIM/DMARC, claus API, quotes i seguiment. La p.2 afegeix operació, administració delegada segura, aïllament i recuperació. No especifica tecnologies, volum comercial, 20 MiB, HTML o adjunts. Aquests darrers són compromisos propis aprovats, que no es poden eliminar silenciosament. Els identificadors de recerca E no són numeració oficial del professor.

## Matriu històrica de cobertura · 26/12 (vegeu increment del 27/12)

| Requisit original | Evidència disponible | Falta per donar-lo per cobert | Prioritat |
|---|---|---|---|
| Infraestructura ISP, integració i programació (p.1–2) | Transport Haraka cloud, API Express pròpia, SQLite, portal i nginx; lliurament a Gmail | Inventari final i justificar evolució Q12; cloud de laboratori no acredita explotació ISP real | Documentar abans d’entregar |
| Prestacions, límits, tarifes possibles i costos baixos (p.1) | Contracte API i models econòmics històrics | Consolidar cost real, límits efectius i supòsits; no vendre 100/dia API com 10.000/mes | P0 documental |
| Altes/baixes/configuració automatitzades i creixement (p.1–2) | CLI create/sender/rotate/revoke/suspend/activate/password, migració additiva repetible | Assignació/verificació DNS multiclient, operació sense SQL manual per a quotes, política de dades després de baixa i dues altes aïllades demostrades | P0 |
| Administració delegada remota segura (p.2) | HTTPS i formulari de tramesa amb clau de servei | Gestió limitada a cada client de credencials, domini/configuració, consum i seguiment; el formulari no és administració delegada | P0 |
| Seguretat i aïllament (p.2) | TLS, secrets fora de Git, API fixa remitent, suspensió/rotació i proves negatives locals | Política de remitent/estat/quotes obligatòria també per SMTP, revocació en sessions obertes i prova A/B dels dos canals | P0 |
| Supervisió, incidències i recuperació (p.2) | systemd, salut API/SQLite, checkpoints, snapshots verificats i runbook | Observació útil de cua/errors/recursos i alerta demostrada; restore en entorn aïllat sense egress i cronologia d’incident | P0 |
| Desplegament/manteniment automatitzats (p.2) | Deploy incremental real, backups, renovació TLS dry-run, CI | Reproduir el substrat SMTP en entorn net i assajar recuperació/actualització; bootstrap encara parcial | P0 |
| SMTP + API i enviament automatitzat (p.4) | SMTP cloud previ; API→Haraka TLS/AUTH i prova real portal→Gmail del 26/12 | Conservar evidències separades dels canals; no cal repetir enviament per aquesta sessió | Flux d’enviament acreditat |
| SPF/DKIM/DMARC (p.4) | DNS actual i correspondència DKIM comprovats; signatura configurada | Resultat/alineament del missatge existent llegint l’original Gmail | P0 evidència |
| Claus API (p.4) | Hash, alta, rotació/revocació local; clau incorrecta i vàlida al panell real | Actualment una clau activa per client; claus per aplicació són extensió del disseny, no literal del PDF | Cobertura bàsica acreditada |
| Quotes (p.4) | Reserva API persistent i atòmica, concurrència local; rate limit | Evitar eludir quota enviant directament per SMTP; demostrar consum compartit/rebuig coherent | P0 |
| Seguiment d’enviaments (p.4) | Acceptació visible i recepció manual a Gmail | ID retornat i persistent, consulta aïllada i estats vinculats al transport; distingir acceptat/ajornat/acceptat pel MX/fallat/rebot/incert | P0 |

P0 indica feina necessària per defensar la cobertura completa, no tasques executades en aquesta sessió. «Acceptat pel MX» no implica safata principal ni lectura. Per al seguiment cal almenys correlació i consulta útil; webhooks públics i panells sofisticats no són requisits literals.

## Compromisos propis i millores opcionals

**Compromesos i pendents:** HTML i adjunts pels dos canals (Q3–Q4), 20 MiB MIME totals, 10 adjunts inicials, formats permesos i controls Q5–Q10, control d’ocupació de cues, DNS i autogestió Q13. Necessiten implementació/proves o una reducció d’abast explícitament acordada i declarada a l’informe; no són opcionals per defecte. El canvi Haraka/Express/SQLite/nginx/systemd ja està implementat a petició de l’usuari, però no consta ratificació estratègica de Q12. No convé migrar de stack només per coincidir amb el disseny antic.

**Opcionals o posteriors:** IMAP/POP3/webmail, campanyes/editor visual, facturació real, alta totalment autònoma, HA, IP dedicada, OIDC/MFA com a integració concreta, webhooks públics, ClamAV ajornat Q8, informes DMARC automatitzats i Compose com a eina concreta. El PDF exigeix desplegament automatitzat; no imposa Compose. Backup extern i idempotència persistent milloren robustesa; no substitueixen restauració assajada ni seguiment. No s’exigeix demostrar les hipòtesis comercials de Q15 com si fossin capacitat real.

## Ordre abans de gener

1. **Primer:** conservar l’original Gmail i completar autenticació/alineament; revisar aquesta PR. Acordar la justificació del stack i qualsevol canvi de compromisos. No fusionar o canviar producció sense l’aprovació corresponent.
2. **Implementació imprescindible, en increments petits:** política comuna SMTP/API i prova de dos clients; seguiment persistent consultable; administració delegada mínima. Són canvis funcionals grans que requereixen abast i proves propis; no s’han implementat dins d’aquest tancament documental.
3. **Operació:** monitoratge/alerta útil, restore aïllat i procediment de reconstrucció. Assaigs locals o en entorn separat; cap reinici/reenviament de la producció actual per obtenir evidències.
4. **Abans de l’oral del 14/01:** demostrar els casos obligatoris amb evidències de reserva, exposar límits i distingir compromisos pendents. Incloure HTML/adjunts i política comuna de mida si no hi ha reducció d’abast acordada. El calendari correspon a gener de 2027 segons el context; el PDF només fixa dia/mes i cal contrastar-ho al campus.
5. **Abans de l’informe del 21/01:** matriu final amb resultats reals, arquitectura efectiva, instal·lació/recuperació, incidència Spam, riscos i costos. No presentar el seguiment del 14/12 com una exigència literal d’MVP complet: el PDF diu «desenvolupament i funcionalitats implementades».

## Resum per al coordinador

> Hem passat del disseny i prototip SMTP local a Haraka cloud amb TLS/AUTH/DKIM, API Express/SQLite, claus i límits API, nginx i panell HTTPS. La prova del 26/12 acredita rebuig de clau incorrecta, acceptació amb clau vàlida i recepció real a Gmail, però a Spam. DNS/PTR i clau DKIM són coherents; falten les capçaleres originals per afirmar PASS o atribuir-ne la causa. El MVP d’enviament és demostrable, però falten quotes comunes SMTP/API, seguiment consultable, administració delegada/aïllament complet i evidències de supervisió i recuperació per cobrir tot l’enunciat. HTML/adjunts i límits aprovats continuen com a compromisos pendents. La PR #4 queda per revisió, sense merge ni nou desplegament. Prioritat: tancar aquests punts i preparar evidències per al 14/01 i informe del 21/01.
