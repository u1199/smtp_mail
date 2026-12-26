> Document històric importat de PROJ2/docs el 26/12/2026. Per a l’estat executable actual, vegeu [FULL_DE_RUTA](../FULL_DE_RUTA.md). Les referències a materials exclosos es conserven com a text.

# 02. Arquitectura i stack

**Actualització 26/12/2026:** aquest document conserva el disseny aprovat/proposat inicial. La implementació Haraka/Express/SQLite/nginx, les raons i els límits són a [09 · Evolució cloud/API](09-evolucio-cloud-api.md). No consta ratificació estratègica de la substitució de Q12.

**22/11/2026 · Topologia aprovada Q11 i stack inicial aprovat condicionadament Q12; implementació futura.** Les interfícies citades estan documentades; la integració completa encara no està provada. Fluxos detallats i mecanismes interns continuen proposats. Les restriccions vinculants i l’abast són al [document 01](01-definicio-producte-i-abast.md).

**Tancament Q18:** arquitectura global ratificada com a base de presentació, amb viabilitat encara per demostrar. La seqüència interna següent és una proposta per assajar. Arquitectura visual de presentació (referència històrica externa: `assets/arquitectura-23-11.svg`) i [revisió crítica](08-revisio-final-requisits-i-validacions.md).

## Arquitectura global i stack inicial condicionat

**Topologia aprovada Q11:** una VM Linux administrada per l’ISP, amb serveis separats lògicament i possibilitat de repartir-los en servidors diferents en el futur. Portabilitat entre Azure i servidor propi, preferentment amb Docker Compose. Azure for Students és admissible per al laboratori controlat; el destí definitiu plantejat és infraestructura de l’ISP hipotètic amb IP pública, PTR i sortida SMTP permesa, encara per verificar. No s’ha escollit una topologia híbrida de dos hosts simultanis ni s’acrediten VM disponibles.

**Stack aprovat condicionadament Q12:** Postfix + Dovecot auth + Rspamd; FastAPI + PostgreSQL; web pròpia HTML/CSS/JavaScript i Caddy; Docker Compose; Mailpit només com a receptor de laboratori. Reutilitzar transport i concentrar desenvolupament en API, web i gestió ISP. La viabilitat i complexitat d’integració són condicions de selecció, especialment entre Postfix/Dovecot/Rspamd/FastAPI. Qualsevol component es pot reconsiderar si el cost d’integració o manteniment és desproporcionat; no afegir eines sense una funció justificada.

**Funcionament global ratificat Q18; integració tècnica a validar:** producte propi (API, web, clients, dominis, credencials, límits i historial) i transport reutilitzat (SMTP, cua persistent, reintents i signatura). La web consumeix l’API; l’enviament per API s’injectaria al mateix transport que SMTP i tots dos camins aplicarien la política del client. Q12 selecciona eines inicials, però no aprova automàticament el mecanisme SASL intern, Lua/HTTP o la semàntica exacta de quota i correlació.

**Portabilitat Q11:** conservar el codi i la base de desplegament, amb configuració específica d’entorn per receptor de laboratori o ruta pública, DNS, IP, certificats, secrets i volums. Docker Compose és la via preferida per descriure serveis i dependències; no elimina restriccions de xarxa d’Azure ni substitueix la còpia/restauració de dades. En migrar al servidor ISP caldrà validar de nou xarxa, DNS i comportament públic, mantenint els controls de client als dos perfils.

**Prioritat del 23/11:** explicar recorreguts i responsabilitats, què reutilitzem i què programem, infraestructura viable i costos. El detall MIME/Lua, la selecció de biblioteques i els llindars passen a la fase tècnica posterior. Les peces de Q12 són el stack inicial condicionat, no una implementació provada ni un compromís de conservar components davant d’evidència adversa.

**Operació i suport aprovats Q16:** arquitectura pensada per funcionar contínuament, amb monitoratge automatitzat, alertes davant d’incidències crítiques i mecanismes de recuperació. El suport humà és laboral: configuració assistida, incidències i assessorament del servei, sense integracions específiques d’aplicacions ni guàrdia permanent. Alertar no garanteix intervenció immediata fora d’horari. Una sola VM continua sent un punt únic de fallada; no s’ofereix SLA contractual fins a validar-ne la viabilitat tècnica i econòmica. Eines, procediments i objectius mesurables de recuperació encara proposats a [04](04-riscos-limitacions-i-costos.md).

## Proposta arquitectònica detallada

Postfix gestiona SMTP i la cua durable d’enviament; Rspamd signa DKIM i executa una regla pròpia d’admissió; FastAPI exposa l’API pública i el servei privat de política; PostgreSQL conserva clients, autoritzacions, reserves i esdeveniments; Docker Compose coordina els serveis en una VM Linux. **Dovecot auth ja està seleccionat condicionadament a Q12** per integrar l’autenticació SMTP; no s’afegeix una suite de bústies. No s’activaran IMAP/POP3 ni bústies.

```mermaid
flowchart LR
    WEB[Portal web] -->|HTTPS mateixa API v1| API[FastAPI]
    APP[Aplicacio client] -->|HTTPS v1| API
    APP -->|587 STARTTLS i AUTH| PF[Postfix]
    API -->|SMTP privat AUTH de client intern| PF
    PF -->|SASL| AUTH[Dovecot auth]
    AUTH --> DB[(PostgreSQL)]
    PF <-->|Milter abans de cua| RSP[Rspamd i regla Lua propia]
    RSP -->|Politica privada autenticada| API
    API --> DB
    PF --> Q[Cua persistent Postfix]
    Q -->|25 sortint perfil public| MX[MX destinatari]
    Q -->|perfil laboratori restringit| SINK[Mailpit privat]
    MX -->|25 entrant DSN restringides| PF
    PF --> DSN[Transport local de retorns]
    DSN --> DB
    PF --> EV[Collector de logs i reconciliacio]
    EV --> DB
    OPS[Operador ISP] -->|API administrativa restringida| API
    MON[Probes metriques i copies] -.-> PF
    MON -.-> API
```

Els perfils públic i laboratori són excloents. Mailpit està darrere de Postfix i fora del flux públic. L’API no envia directament a Mailpit, perquè això eludiria la cua i la política que volem demostrar.

## Què aporta cada component i què programem

| Peça | Aporta / estat documentat | Treball propi imprescindible |
|---|---|---|
| Postfix | SMTP, TLS, integració SASL i Milter, cua/reintents/DSN ([SASL](https://www.postfix.org/SASL_README.html), [Milter](https://www.postfix.org/MILTER_README.html)) | Configurar listeners, relay, macros d’identitat, persistència i ruta de retorns; no modificar el motor SMTP |
| Dovecot auth | Backend d’autenticació integrable amb Postfix ([guia oficial](https://doc.dovecot.org/main/howto/sasl/postfix.html)) | Consultes d’identitats actives, hash compatible i permisos de lectura mínims |
| Rspamd | Accés a usuari autenticat, capçaleres/envelope i canvis Milter; signatura DKIM ([Lua task](https://docs.rspamd.com/lua/rspamd_task/), [protocol](https://docs.rspamd.com/developers/protocol/)) | Regla Lua obligatòria, crida privada de política, errors segurs i traça pròpia |
| FastAPI | Validació d’esquemes i contracte OpenAPI ([funcions](https://fastapi.tiangolo.com/features/)) | Autenticació, autorització, API completa, política, DNS, MIME, administració i historial |
| PostgreSQL | Transaccions i bloqueig concurrent ([manual 17](https://www.postgresql.org/docs/17/explicit-locking.html)) | Esquema, restriccions de pertinença i reserva atòmica; no aporta multiclient automàtic |
| Docker Compose (Q12 condicionada) | Descripció conjunta de serveis, xarxes i volums ([documentació](https://docs.docker.com/compose/intro/features-uses/)) | Manifests portables, configuració d’entorn, imatges revisades, secrets, còpies i actualització |
| Caddy (Q12 condicionada) | Proxy/servidor web amb gestió HTTPS ([documentació](https://caddyserver.com/docs/automatic-https)) | Publicar web/API, restringir rutes internes i configurar domini/certificats segons entorn; el TLS SMTP es configura al transport |
| Web pròpia amb HTML/CSS/JavaScript (Q12 condicionada) | Formularis i consultes al navegador sobre la mateixa API | Programar portal de dominis, credencials, ús i seguiment; framework visual ajornable |

**Alternativa conservada per revisió de Q12:** Postfix/Dovecot + OpenDKIM + filtre propi si es demostra inadequació del camí Rspamd; no s’activa automàticament ni es pressuposa més simple, perquè augmenta la responsabilitat pròpia del filtre. Revisar també la necessitat i cost de qualsevol altra peça. La integració comuna es provarà després del plantejament abans de construir una UI extensa o exposar el servei; seleccionat no equival a validat.

## Alta i autogestió aprovades Q13

L’operador ISP identifica l’abonat, autoritza l’alta, activa el servei i assigna quotes amb operacions del panell/API. El sistema prepara automàticament recursos i configuració del client; no hi ha edició manual de Postfix ni altres components per cada alta. La supervisió continua en mans de l’ISP. El client gestiona dominis, configuració DNS, credencials API/SMTP, consum i historial des del portal que consumeix la mateixa API. L’alta completament autònoma queda fora de l’MVP com a ampliació possible.

**Proposta tècnica a validar posteriorment:** altes i canvis com a operacions repetibles del servei, amb dades dinàmiques i adaptadors limitats per a les peces que necessitin configuració; cap canvi manual de fitxers com a procediment ordinari. La publicació DNS requereix control de la zona o integració amb el seu proveïdor: preparar/consultar/verificar registres i escriure’ls en un proveïdor extern són capacitats diferents. Aquest mecanisme queda pendent de concreció, sense donar per disponible cap connector DNS. Provisió automatitzada no elimina tota intervenció de suport ni administra l’aplicació emissora del client.

**PROPOSTA de base:** Ubuntu Server 24.04 LTS, PostgreSQL 17 i paquets mantinguts de Postfix/Dovecot/Rspamd. Fixar patch, commit del codi propi i digest de cada imatge durant el preflight; aquí no s’inventen digests ni compatibilitats executades. Preferir imatges pròpies petites basades en paquets oficials a imatges SMTP de procedència desconeguda. Python i dependències es fixaran al manifest compatible triat.

Redis no està seleccionat al mínim: la proposta usa DKIM i regla HTTP pròpia, però encara s’ha de demostrar que els mòduls actius i versions triades funcionin sense aquesta dependència. Desactivar mòduls Rspamd que requereixin serveis absents. El [ratelimit natiu](https://docs.rspamd.com/modules/ratelimit/) usa Redis i no és el pressupost diari transaccional d’aquest disseny. No afegir Celery, RabbitMQ ni una segona cua d’enviament. PostgreSQL conserva registres d’admissió; no serà una outbox que reenviï automàticament missatges incerts.

## Identitat i autenticació

1. **HTTP:** token amb 32 bytes aleatoris, identificador públic i verificador irreversible; associació servidor→client i permisos `send`/`read`. L’usuari humà es valida separadament, amb contrasenya amb hash lent, sessió revocable, cookie `Secure`/`HttpOnly`/`SameSite` i CSRF per mutacions. El portal fa `fetch` a `/v1`; no conserva claus de servei a `localStorage`.
2. **SMTP:** Postfix requereix TLS i SASL; Dovecot verifica un usuari de servei i el hash de la contrasenya. La identitat SASL identifica una credencial, que PostgreSQL associa a un client actiu. La regla d’admissió torna a validar activació/revocació a cada missatge, també en connexions SMTP ja autenticades.
3. **API→Postfix:** després d’autenticar HTTP, l’API selecciona una credencial SMTP **interna per client**, diferent de les entregades al client. Així el mateix camí SASL i la mateixa política reconeixen A o B. El secret intern ha de ser recuperable per presentar-lo a SMTP: desar-lo xifrat, amb clau mestra muntada només al procés autoritzat. Un hash no és una contrasenya reutilitzable. Rotació i baixa han de cobrir també aquestes credencials.
4. **Propagació:** Postfix proporciona l’usuari SASL al Milter; la regla consulta la relació del servidor. `tenant_id`, `X-Tenant`, `From` i `Message-ID` del productor no autentiquen el client. Ni les IP privades ni `mynetworks` concedeixen permís per saltar-se la política.

La separació client/credencial/domini és lògica: no hi ha VM ni IP pròpia per client. L’API aplica pertinença en cada consulta i canvi, inclosos filtres, llistats i errors. Índexs i claus externes compostes han d’impedir vincles creuats. **PROPOSTA:** filtres explícits obligatoris i proves A/B al mínim; RLS és defensa addicional posterior, sense atribuir-li protecció si no està configurada. Els propietaris de taules poden eludir polítiques RLS ([manual](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)).

## Admissió comuna i quota

**FET–T:** el protocol de política SMTP natiu no aporta les capçaleres del missatge; una política basada només en l’envelope no pot validar el `From` visible ([Postfix policy delegation](https://www.postfix.org/SMTPD_POLICY_README.html)). Per això l’admissió es completa al final de DATA a través de Rspamd/Milter.

**PROPOSTA de seqüència:**

1. Postfix rebutja relay anònim, mida excessiva i un segon RCPT. Rspamd rep identitat SASL, envelope i MIME complet.
2. La regla Lua valida un sol `From` amb una sola bústia, contingut text pla/HTML i adjunts segons Q3/Q4 aprovades, un destinatari, absència de capçaleres ambigües i domini exacte autoritzable. L’API aplica les mateixes restriccions al contingut abans d’injectar. Les combinacions MIME i els límits dels adjunts s’han d’especificar i provar; no es pot rebutjar tot HTML o tot adjunt per categoria. El límit d’un destinatari i el mecanisme Lua continuen proposats. Validar de nou al punt comú evita divergències entre canals.
3. Una crida HTTP privada autenticada, amb timeout curt, usa una clau d’operació generada pel servei i estable durant aquell escaneig. En una única transacció, FastAPI comprova credencial/client/domini/supressió, disponibilitat de signatura i incrementa condicionalment el bucket `(client, data UTC)` si encara és inferior al límit. Persisteix alhora reserva, UUID d’enviament i correlació amb instància MTA/queue ID/instant rebuts del filtre de confiança. La unicitat de l’operació impedeix que repetir la crida interna cobri dues vegades.
4. Política denegada: domini/suspensió → rebuig permanent; quota → SMTP temporal `452 4.7.0` i HTTP `429` amb `Retry-After` fins al nou dia; infraestructura/signatura/política inaccessible → SMTP `451` i HTTP `503`. Cal provar la traducció concreta de codis de Rspamd/Postfix; no s’atribueix al valor per defecte.
5. Autorització concedida: eliminar totes les còpies de la capçalera de traça reservada, inserir UUID propi i substituir `MAIL FROM` per `b+token@bounce.isp.example`. El token és aleatori i opac, associat a l’enviament; no incorpora l’adreça del destinatari. Signar DKIM després de totes les transformacions de contingut/capçaleres.
6. Postfix confirma la cua amb el `250` final. L’API espera aquest punt abans de retornar `202`. Si perd la resposta, retorna resultat incert amb l’ID de sol·licitud consultable; no afirma rebuig segur ni reinjecta automàticament. L’UUID d’enviament és estable; el queue ID és una correlació interna secundària.

**Contracte de correlació proposat:** abans d’injectar, l’API crea `submission_id`, client i credencial pública d’origen, sense reservar quota. Inclou una referència interna al MIME. La regla només l’admet si l’usuari SASL és una credencial de classe interna i la referència correspon a una petició pendent del mateix client; per SMTP de client ignora qualsevol referència aportada i genera la seva pròpia. En reservar, vincula submission i UUID d’enviament i retorna sempre el mateix resultat si repeteix el callback. Elimina les capçaleres internes abans de lliurar. Això conserva el canal i l’aplicació originals, i permet a l’API obtenir l’UUID després del `250`, sense usar un `Message-ID` del client com a prova d’identitat. La referència no permet reinjectar una submission ja reservada: un intent dubtós s’investiga, no es torna a enviar.

**Mida aprovada Q5:** màxim inicial de 20 MiB (20.971.520 bytes) del missatge final, incloent capçaleres de servei, cos i adjunts codificats, tant per API com per SMTP. L’administrador ISP pot adaptar-lo a clients/plans/recursos; el client no pot elevar-lo. La mida original dels fitxers i la mida de la petició HTTP són magnituds diferents. Queden retirats el màxim d’1 MiB i el marge derivat de 1008 KiB més 16 KiB.

**Concreció d’implementació encara proposada:** conservar el límit efectiu en la configuració administrada del servei, aplicar-lo al client autenticat al punt comú i mantenir coherència amb els sostres del proxy i del transport. No copiar automàticament el mateix enter a tots els components: poden comptar bytes diferents. Pressupostar les addicions de capçaleres/signatura i provar que el missatge final respecta el límit. P08 inclourà fronteres i canvis de configuració als dos canals; procediment i efecte sobre missatges ja acceptats queden per concretar.

**Requisit aprovat Q5 de protecció d’emmagatzematge:** monitorar ocupació de cues i establir límits que evitin saturació pels pendents. S’han de decidir pressupost global, possible pressupost per client, llindars i política d’admissió quan s’hi arribi. La comprovació d’espai i el límit de mida per missatge cobreixen problemes diferents; no es declara resolta aquesta protecció amb la quota diària d’enviaments.

**Finestra crítica:** la reserva pot quedar compromesa abans que Postfix persisteixi o confirmi la cua. Es compta de manera conservadora. No alliberar-la per caducitat temporal ni per absència momentània d’un log. Reconciliar amb cua i esdeveniments; retornar quota només si es demostra que no s’ha acceptat. Després d’un canvi de dia, un enviament pendent manté la imputació al dia de reserva; un reintent intern no reserva de nou. Un nou intent del productor sense idempotència sí pot ser un altre enviament.

La regla Lua no pot limitar-se a sumar puntuació de spam. Ha de forçar la denegació i executar-se també amb usuari autenticat, origen local o configuracions de whitelist. `milter_default_action=tempfail` cobreix Milter caigut, però també cal gestionar errors dins de Lua i l’HTTP privat. Cap ruta `sendmail`, listener alternatiu o reenviament administratiu pot injectar sortida de client evitant el control. **PENDENT crític:** demostrar aquests invariants amb el prototip acotat del document 03.

## Contracte mínim d’API i web

Les rutes són **contracte proposat**, cap endpoint existeix acreditadament encara.

| Recursos | Operacions / permís |
|---|---|
| `/v1/session`, `/v1/me` | Iniciar/tancar sessió humana i consultar identitat; autenticació i CSRF segons acció |
| `/v1/messages` | `POST` amb `from`, `to`, `subject`, contingut text pla/HTML i adjunts opcionals; proposta de camps `text`, `html` i `attachments`, esquema i transferència de fitxers a concretar. `GET` paginat amb abast propi. `send` o `read` |
| `/v1/messages/{id}` i `/events` | Estat i cronologia; `read`, sempre comprovant pertinença |
| `/v1/submissions/{id}` | Consultar el resultat d’una petició API incerta sense repetir l’enviament |
| `/v1/domains` i `/{id}/verify` | Alta/consulta de domini i comprovació DNS; administrador del client |
| `/v1/credentials` i `/{id}` | Crear, llistar i revocar claus API/SMTP pròpies; secret només en crear |
| `/v1/usage` | Quota configurada, reserves, incertes i instant del proper bucket; lectura pròpia |
| `/v1/admin/clients` i `/{id}` | Alta, suspensió/baixa i configuració de límits, inclosa mida màxima del missatge segons Q5; operador ISP, origen restringit i auditoria. Model de plans a concretar |

`202` significa cua local confirmada; `401` credencial incorrecta; `403` operació prohibida; `404` objecte inexistent o aliè; `413` mida; `422` contingut; `429` quota. Un `503` amb resultat incert inclou referència i instrucció de consultar, sense secret ni dades d’un altre client. La resposta `202` no vol dir MX acceptat. No hi ha compatibilitat amb l’API antiga de Postal.

**PROPOSTA de pantalles:** inici/ús, domini i instruccions DNS, credencials/integració, formulari de prova i historial/detall. Administració ISP limitada a clients/suspensió/límits. Components web simples servits pel proxy; no cal SPA amb router ni panell de proveïdor. La verificació inclourà observar les peticions del navegador i repetir-les amb un client HTTP.

**Q3 aprovada:** HTML aportat per l’aplicació emissora i cap editor visual al portal. La previsualització HTML al navegador no queda aprovada implícitament: si es proposa, caldrà definir com s’aïlla el contingut no fiable. El suport de transport HTML no obliga a afegir aquesta pantalla.

**Q4 aprovada:** adjunts per API i SMTP. Mida, nombre i formats aprovats Q5–Q7; cal implementar i validar-ne l’aplicació coherent. Aquest suport no implica una biblioteca de fitxers al portal, previsualització de documents ni descàrrega d’URLs proporcionades pel client; aquests mecanismes no estan decidits.

**Q6 aprovada:** màxim inicial de 10 adjunts per missatge, configurable per l’administrador ISP i aplicat amb el mateix criteri per API i SMTP, a més de la mida total efectiva de Q5. La configuració administrativa ha de cobrir també aquest límit. **Concreció pendent:** definir el recompte per a parts MIME inline i missatges encapsulats i un límit de complexitat del MIME; el nombre d’adjunts no s’ha de confondre amb el nombre total de parts. P08 provarà la frontera de recompte i els canvis de configuració.

**Q7 aprovada:** política de formats explícitament permesos, administrada per ISP, inicialment PDF, JPG, PNG, TXT, CSV, DOCX i XLSX; comuna API/SMTP i validada més enllà de l’extensió. **Concreció proposada, pendent de validar en fase tècnica posterior:** combinar nom, tipus declarat i identificació/estructura del contingut amb biblioteques mantingudes, limitant recursos del parser. Per als formats textuals caldrà definir codificacions i criteris, i per als contenidors DOCX/XLSX comprovar que no s’accepta qualsevol arxiu només pel nom. No programar un analitzador documental complet. El catàleg permès no certifica absència de malware; Q8 ajorna l’antivirus, Q9 resol documents amb contrasenya i Q10 defineix el rebuig del contingut actiu detectat.

**Q8 aprovada:** ClamAV no forma part de l’MVP ni és una dependència del camí d’admissió. Es mantenen la validació de formats/estructura/mida/nombre, autenticació, quotes i prevenció d’abusos; la política comuna no pot permetre saltar-se aquests controls. Registrar només el resultat de les validacions realment fetes, sense atribuir un veredicte antivirus al missatge. L’ampliació futura ClamAV/Rspamd requerirà revisar recursos, actualització de signatures, límits d’anàlisi i comportament davant fallades. Les capacitats d’antivirus de Rspamd no s’atribueixen a aquesta instal·lació mentre no s’hagin integrat i provat.

**Q9 aprovada:** el punt de validació comú rebutja documents que necessiten contrasenya per accedir al contingut. No es demanen, desen ni proven contrasenyes aportades per l’emissor per habilitar aquest cas. Les restriccions d’edició o impressió no provoquen rebuig per si soles si el contingut és accessible i validable sense credencials. No implementar el criteri com a «qualsevol marca de xifrat implica rebuig»: alguns PDF xifrats s’obren sense contrasenya. Biblioteques i criteris per cada format encara s’han de seleccionar i provar; qpdf és una font de semàntica PDF, no una eina ja escollida per al stack. El fitxer no es reescriu ni se’n retiren proteccions per aquest control. Un error intern del validador no s’ha de confondre amb detecció de contrasenya.

**Q10 aprovada:** rebutjar quan les comprovacions estructurals detectin macros, scripts o contingut actiu potencialment perillós. Utilitzar biblioteques existents; sense executar el document, reconstruir-lo ni construir un sistema d’anàlisi complex. El catàleg d’indicadors i les biblioteques concretes es treballaran en la fase tècnica posterior. Aquest control no és un antivirus ni acredita detecció exhaustiva.

## Dades, esdeveniments i rebots

Model mínim: `clients`, `users`, `credentials`, `domains`, `quota_buckets`, `admission_reservations`, `submissions`, `messages`, `events`, `suppressions` i `audit_log`. Identificadors d’objecte únics no substitueixen autorització. Registrar canal original, credencial pública d’origen, remitent, destinatari, domini, instant UTC i motiu de cada transició; el secret d’AUTH no s’emmagatzema als esdeveniments.

El registre d’admissió precedeix l’acceptació. El collector ingereix logs de Postfix des d’un fitxer/flux restringit, amb cursor persistent i deduplicació; no munta el socket Docker. Correlació: UUID propi → instància MTA/queue ID/interval temporal → destinació i intents. La cua es reconcilia periòdicament. Un log perdut produeix «estat desconegut», mai «lliurat» per deducció d’una cua buida.

Estats visibles: `admissio_pendent`, `acceptacio_incerta`, `en_cua`, `ajornat`, `acceptat_remot`, `fallit`, `rebot_posterior`. Els refusos anteriors a cua es registren com a intents refusats; no són enviaments lliurats. Preservar la cronologia: una DSN no esborra l’acceptació remota anterior.

El 25 entrant només accepta tokens de retorn existents i dominis locals del servei, sense AUTH ni relay exterior. Un transport local fix lliura DSN a un parser limitat; si la BD falla, la cua d’entrada de Postfix conserva el retorn i reintenta. Cap ordre de shell es construeix amb adreces. Validar token, estructura i destinatari; limitar mida i abús. La DSN continua essent entrada no fiable: token conegut facilita correlació però no prova per si sol qui l’ha enviat. Supressió per client d’un `5.1.1` verificat o revisat; res de supressions globals automàtiques sobre text arbitrari.

## DNS i signatura

**PROPOSTA:** domini visible `tx.client.example`; repte TXT únic, DKIM RSA-SHA256 de 2048 bits amb selector propi i `d=tx.client.example`; DMARC inicial `p=none`. Les instruccions s’obtenen de la configuració efectiva. El reverse-path del mínim és al domini de retorns de l’ISP: SPF autoritza la IP de sortida allí, però **no queda alineat amb el From del client**. DMARC dependrà de DKIM alineat; no prometre dos mecanismes alineats. Un retorn personalitzat per client és futur.

Rspamd ha de seleccionar el domini exacte de `From`, sense normalitzar-lo a domini organitzatiu ni fer fallback de claus. Els permisos explícits per diferència d’usuari/envelope respecte de From només són segurs amb la comprovació de possessió prèvia; cal un error temporal si falta la clau, no acceptar sense signatura. La [guia DKIM oficial](https://docs.rspamd.com/modules/dkim_signing/) documenta opcions, però aquesta combinació necessita prova.

L’MTA públic necessita A/PTR/EHLO coherents i IP real coneguda; no publicar AAAA fins validar també IPv6. El subdomini de retorns té MX cap a l’MTA; els MX humans del client es mantenen. SPF/DKIM/DMARC publicats no acrediten el resultat al receptor: cal missatge real i `Authentication-Results`. La referència DMARC vigent consultada és [RFC 9989](https://www.rfc-editor.org/rfc/rfc9989.html); no tractar RFC 7489 com a última especificació.

## Xarxa i persistència

| Interfície / dada | Política proposada |
|---|---|
| 443 HTTPS | Públic només després d’autenticació/autorització; 80 limitat a ACME/redirecció si cal |
| 587 submission | TLS obligatori i SASL; 465 ajornat; cap AUTH al 25 |
| 25 | Sortida directa només al perfil públic; entrada només retorns. Prova independent de cada direcció |
| DB 5432, auth, Milter, HTTP privat de política, mètriques | Sense ports publicats; xarxes separades i secrets mínims; API privada no encaminada pel proxy públic |
| SSH/administració | Claus i orígens de gestió; cap socket/API Docker al portal |
| Volums | PostgreSQL, spool de Postfix, claus DKIM/TLS, configuració i cursor de logs persistents; còpia externa |

El perfil de laboratori només permet sortida al receptor controlat, encara que s’intenti alliberar/reencuar. Verificar ports des de fora: les regles de [Docker i tallafocs](https://docs.docker.com/engine/network/packet-filtering-firewalls/) poden alterar la intuïció basada només en `ufw`. Compose no proporciona HA ni converteix un reinici en prova de recuperació.
