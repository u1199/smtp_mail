> Document històric importat de PROJ2/docs el 26/12/2026. Per a l’estat executable actual, vegeu [FULL_DE_RUTA](../FULL_DE_RUTA.md). Les referències a materials exclosos es conserven com a text.

# 01. Definició del producte i abast

**Data: 22/11/2026. Estat: base estratègica aprovada Q18 per al 23/11; concrecions tècniques indicades com a propostes, sense implementació ni desplegament.** Aquest conjunt substitueix les recomanacions incompatibles de `docs/research/`, que es conserva com a antecedent. Llegir després [arquitectura](02-arquitectura-i-stack.md), [auditoria i decisions](03-decisions-i-alternatives.md), [riscos](04-riscos-limitacions-i-costos.md), [pla i proves](05-mvp-fites-i-proves.md) i presentació (referència històrica externa: `06-guio-primera-presentacio.md`).

## Autoritat i evidència

| Marca | Significat |
|---|---|
| **FET–E** | Requisit literal de l’enunciat oficial (referència històrica externa: `../references/cmxsi_PROJ2_escenari_entregues_temes.pdf`), amb pàgina |
| **FET–F** | Feedback vinculant comunicat per l’usuari el 22/11; no es presenta com a text del PDF |
| **FET–T** | Capacitat documentada d’una tecnologia; no equival a prova local |
| **PROPOSTA** | Elecció adoptada per concretar aquest pla, revisable amb evidències |
| **PENDENT** | Dada o integració que encara necessita comprovació |

**FET–E:** la denominació formal és Projecte 2 de CMXSI, tema 6: servei de correu transaccional SMTP + API (p.4). L’ISP ha d’operar infraestructura pròpia, minimitzar dependències i costos i definir prestacions, límits i un possible model de tarifes (p.1). Cal instal·lació, configuració, programació, automatització, administració delegada segura, aïllament, supervisió i recuperació (p.2).

La pàgina 3 substitueix visualment «per parelles» per «individual», amb excepció de parella per projectes complexos. Aquest pla estima una persona i dona per seleccionat el tema que indica l’usuari; no inventa una confirmació administrativa d’assignació.

**FET–F:** l’ISP ja ofereix Internet. El correu és un servei addicional. Postal està descartat; el motor principal ha de ser operat per nosaltres, sense ESP extern; l’API serà pròpia i la web consumirà aquesta mateixa API. Azure for Students és candidat de laboratori, amb el port 25 com a restricció explícita. Aquest feedback preval sobre qualsevol proposta anterior.

**FET–F — aclariment del 23/11 comunicat per l’usuari el 22/11/2026:** el professor prioritza la recerca, el plantejament i unes bases sòlides. No cal implementació ni desplegament funcional per a aquesta presentació. Cal explicar què volem construir, per què té potencial, eines i tecnologies candidates, funcionament i limitacions tècniques, econòmiques i operatives. Aquesta indicació concreta substitueix l’anterior interpretació que exigia un desplegament el 23/11; no modifica les funcionalitats exigides al projecte final.

**Q18 aprovada — fase estratègica tancada:** l’usuari ratifica la proposta consolidada com a base definitiva de la primera presentació del 23/11. El projecte té potencial; viabilitat tècnica i econòmica encara per validar. No afirmar rendibilitat ni preu inferior a Brevo sense evidències. Escenaris 10/50 clients, costos, marges i terminis de retorn són hipòtesis. No hi ha decisions estratègiques imprescindibles pendents per al M0 ni s’obre una nova ronda de preguntes. Aquesta aprovació no converteix els mecanismes interns proposats en integracions provades.

## Producte i usuaris

**DECISIÓ APROVADA — Q2, revisió interactiva del 22/11/2026:** el públic prioritari són els abonats que ja tenen contractada la connexió a Internet amb l’ISP i necessiten enviar correus transaccionals des dels seus dominis. No es restringeix a petites empreses o professionals, ni a una mida o activitat concreta. Els desenvolupadors poden integrar el servei en webs, aplicacions i sistemes d’aquests clients mitjançant API i SMTP.

**Proposta de valor aprovada:** servei tècnicament complet i fàcil de contractar, configurar i gestionar, aprofitant la infraestructura i la relació comercial existents amb l’ISP. API pròpia, SMTP i web consumidora de la mateixa API es mantenen com a parts del producte. Aquesta orientació no confirma automàticament un catàleg il·limitat de funcions, volums, SLA ni les restriccions provisionals de l’MVP.

**DECISIÓ APROVADA — Q14:** diferenciació principal per integració amb l’ISP, proximitat i facilitat de gestió: servei complementari per als seus abonats, configuració assistida, administració centralitzada i suport tècnic unificat. **El preu també és un factor competitiu important**, especialment per a volums superiors als plans gratuïts. Cal estudiar infraestructura, manteniment i suport reals per definir tarifes i quotes sostenibles; no s’assumeix ser més barats que Brevo sense una comparació demostrada. La prioritat no elimina l’objectiu de preu ni aprova cap tarifa, volum, SLA o suport il·limitat.

**Abast funcional consolidat:** enviament transaccional per SMTP i API pròpia, portal sobre la mateixa API, dominis verificats, credencials, quotes i historial. Responsabilitats ISP/client aprovades Q13; contingut i límits Q3–Q10. Avís d’operació, confirmació i factura són exemples, sense limitar el públic. Mecanismes interns, límits d’ús numèrics i camps de l’API es validaran durant el desenvolupament. No cal redissenyar ni implementar el servei d’accés a Internet existent.

**DECISIÓ APROVADA — Q3:** l’MVP admet text pla i HTML aportats per l’aplicació emissora, tant per API com per SMTP. No inclou un editor visual de correus al portal. El contracte concret dels camps i les combinacions MIME es definirà en revisar l’API; els múltiples destinataris continuen pendents de decisió separada.

**DECISIÓ APROVADA — Q4:** l’MVP admet adjunts tant per API com per SMTP, per cobrir factures PDF, comprovants i altres fitxers transaccionals. Els eventuals límits per fitxer es decidiran segons seguretat, emmagatzematge, rendiment i complexitat. L’antic màxim provisional d’1 MiB queda retirat; mida total, nombre d’adjunts i política de formats es concreten a Q5–Q7. Es retira també la proposta d’ajornar els adjunts.

**DECISIÓ APROVADA — Q5:** límit inicial de **20 MiB (20.971.520 bytes) per missatge complet**, incloent capçaleres, cos i adjunts codificats, igual per API i SMTP. L’administrador de l’ISP el pot configurar per adaptar-lo a clients, plans i recursos; no és una constant immutable ni una preferència modificable pel client. També s’ha de controlar l’espai de les cues i establir límits d’emmagatzematge per evitar la saturació pels pendents. Llindars, repartiment per client/global i mecanisme de contenció queden pendents de concretar.

**DECISIÓ APROVADA — Q6:** màxim inicial de **10 adjunts per missatge**, tant per API com per SMTP, sempre respectant el límit total inicial de 20 MiB. L’administrador ISP pot configurar el nombre segons les necessitats dels clients i els recursos disponibles. El recompte no substitueix la comprovació de mida; la política de formats es concreta a Q7.

**DECISIÓ APROVADA — Q7:** llista explícita de formats permesos, configurable per l’administrador ISP i comuna a API i SMTP. Catàleg inicial indicat per l’usuari: **PDF, JPG, PNG, TXT, CSV, DOCX i XLSX**. La validació ha d’anar més enllà de l’extensió del nom. El criteri és equilibrar utilitat, seguretat i manteniment, evitant sistemes excessivament complexos en l’MVP. Q8–Q10 concreten antivirus, documents amb contrasenya i contingut actiu; els controls estructurals conserven les seves limitacions.

**DECISIÓ APROVADA — Q8:** ajornar ClamAV i qualsevol promesa d’escaneig antivirus en l’MVP. Es prioritzen validació de formats, estructura, mida i nombre d’adjunts, autenticació, quotes i prevenció d’abusos. **Risc residual acceptat explícitament:** un adjunt admès pot contenir malware; aquestes validacions no substitueixen un antivirus ni garanteixen contingut innocu. La integració ClamAV/Rspamd queda com a ampliació possible si hi ha temps i recursos, per no sobrecarregar infraestructura ni desenvolupament ara.

**DECISIÓ APROVADA — Q9:** rebutjar en l’MVP els adjunts que requereixen contrasenya per accedir al contingut, tant per API com per SMTP. No es gestionen contrasenyes de documents. Els fitxers amb restriccions d’edició continuen admesos si es poden obrir i validar sense credencials i compleixen la resta de controls; la presència de xifrat per si sola no implica rebuig. Es prioritzen simplicitat i validació; el suport de documents que necessiten contrasenya queda com a possible ampliació futura.

**DECISIÓ APROVADA — Q10:** rebutjar els adjunts en què es detectin macros, scripts o contingut actiu potencialment perillós, tant per API com per SMTP. Fer comprovacions estructurals amb biblioteques existents, sense desenvolupar sistemes d’anàlisi complexos ni prometre detecció de totes les amenaces. El risc residual acceptat a Q8 es manté.

**Prioritat de la revisió per al 23/11, confirmada després de Q10:** tancar primer arquitectura i funcionament globals; infraestructura ISP i viabilitat d’Azure; eines que instal·larem/configurarem/programarem; integració SMTP/API/web; limitacions, costos i competitivitat respecte de Brevo. Els detalls secundaris d’adjunts i implementació passen a una fase posterior. Els acords Q2–Q10 es conserven, però no han de desplaçar la justificació global del projecte.

**DECISIÓ APROVADA — Q11:** arquitectura inicial d’una única VM Linux administrada per l’ISP, amb serveis separats lògicament, per reduir costos, desplegament i manteniment. Possibilitat de distribuir components més endavant. Arquitectura portable entre entorns, amb **Docker Compose com a opció preferida**. Azure for Students es manté com a entorn admissible de desenvolupament/validació controlada; no s’hi pressuposa lliurament SMTP directe per TCP/25. El desplegament definitiu es planteja en un servidor de l’ISP hipotètic, amb IP pública, DNS invers i sortida SMTP permesa; aquestes condicions s’han de verificar i no acrediten recursos ja disponibles. Són dos entorns del mateix sistema, no una arquitectura híbrida repartida obligatòriament entre dos hosts.

**DECISIÓ APROVADA CONDICIONADA — Q12:** stack inicial Postfix, Dovecot només per autenticació SMTP, Rspamd, FastAPI, PostgreSQL, web pròpia HTML/CSS/JavaScript, Caddy, Docker Compose i Mailpit exclusiu del laboratori. Aprovació condicionada a viabilitat tècnica i complexitat d’integració, especialment Postfix/Dovecot/Rspamd/FastAPI. Reconsiderar qualsevol peça que introdueixi complexitat desproporcionada; modularitat, cost, seguretat i manteniment prevalen sobre conservar una llista d’eines. La selecció no acredita una integració provada ni confirma els detalls interns encara proposats.

**DECISIÓ APROVADA — Q13:** l’ISP identifica els abonats, autoritza l’alta, activa el servei, assigna quotes i en supervisa el funcionament. La provisió i la configuració s’executen automàticament, sense editar manualment Postfix ni altres components per cada client. Després, el client autogestiona dominis, configuració DNS, credencials API/SMTP, consum i historial des del portal. L’alta completament autònoma queda com a possible ampliació futura. L’automatització busca evitar creixement proporcional de feina administrativa; el cost real de suport i incidències s’ha de mesurar.

**DECISIÓ APROVADA — Q15:** escenari inicial A de 10 clients actius × 10.000 enviaments mensuals = 100.000/mes i anàlisi complementària B de 50 clients × 10.000 = 500.000/mes. Comptar infraestructura, emmagatzematge, manteniment, suport i incidències; els crèdits gratuïts d’Azure no són estalvi permanent. Són hipòtesis de càlcul, no demanda prevista, capacitats demostrades, quotes ni tarifes definitives. Prioritat explícita: estimació econòmica realista i comparació equivalent amb Brevo. Resultats i sensibilitat: model econòmic (referència històrica externa: `../research/10-model-economic-i-comparacio-brevo.md`).

**DECISIÓ APROVADA — Q16:** suport tècnic en horari laboral amb configuració assistida, resolució d’incidències i assessorament sobre el funcionament del servei. Integració específica en aplicacions dels clients fora del suport estàndard. Objectiu de funcionament continu de la infraestructura, amb monitoratge automatitzat, alertes crítiques i mecanismes de recuperació; no implica atenció humana 24/7 ni intervenció immediata fora d’horari. Cap SLA contractual fins a justificar-lo tècnicament i econòmicament. Horari concret i temps de resposta sense fixar.

**DECISIÓ APROVADA — Q17:** desenvolupament com a inversió inicial de l’ISP, recuperada progressivament amb ingressos del servei, per facilitar adopció sense mensualitats elevades o quotes d’alta dissuasives. El model mostrarà inversió inicial, recurrents, marges possibles i punt d’equilibri en escenaris de 10/50 clients, sense creixement garantit. Imports, preus, termini i pressupost real no queden aprovats per implicació. Detall: model econòmic (referència històrica externa: `../research/10-model-economic-i-comparacio-brevo.md`).

Hi ha tres principals: **operador ISP**, **administrador del client** i **aplicació emissora**. Un client pot tenir diverses credencials; totes comparteixen quota i dominis autoritzats. Una credencial no representa un client nou. El [glossari](../../GLOSSARY.md) fixa la terminologia; la correspondència amb taules i components és al document 02.

**Recorregut funcional proposat amb responsabilitats aprovades Q13:** ISP identifica l’abonat, autoritza/activa el servei i assigna quotes → provisió automàtica → client registra el domini i gestiona la configuració DNS → servei comprova control del domini i autenticació DNS → client crea credencials → envia per SMTP/API quan es compleixen les condicions d’admissió → consulta consum i historial. L’activació del servei no autoritza dominis encara no verificats ni acredita una ruta pública operativa. Una alta pot quedar pendent de DNS sense exigir configuracions manuals repetides de l’MTA.

**Concreció DNS posterior:** el portal ha de permetre gestionar la configuració i verificar-ne l’estat; publicar directament registres depèn de qui controli la zona i de les integracions disponibles. Q13 no acredita accés a proveïdors DNS externs. Aquest límit s’ha de considerar en automatització i suport sense canviar l’autogestió aprovada.

## Abast compromès i concrecions tècniques proposades

Les funcions de producte aprovades i els requisits docents són compromisos de disseny, sense implementació acreditada. Els valors, rutes i mecanismes de laboratori no aprovats explícitament continuen sent propostes. La síntesi (referència històrica externa: `07-proposta-consolidada-23-11.md`) i la [revisió crítica](08-revisio-final-requisits-i-validacions.md) separen compromisos, ampliacions i hipòtesis.

| Dimensió | Requisit o concreció proposada |
|---|---|
| Clients i dominis | Dos clients A/B, un administrador i un domini emissor actiu per client; cap domini exacte compartit. No s’autoritzen subdominis implícitament |
| Canals | API JSON sobre HTTPS i SMTP 587 amb STARTTLS obligatori abans d’AUTH; la web utilitza els recursos `/v1` de la mateixa API |
| Formats i adjunts | **Aprovat Q3/Q4:** text pla, HTML i adjunts per API i SMTP, aportats per l’aplicació, sense editor visual |
| Mida total | **Aprovat Q5:** 20 MiB inicials per missatge complet, incloent capçaleres, cos i adjunts codificats; mateix criteri API/SMTP, configurable per l’administrador ISP segons client/pla/recursos |
| Nombre d’adjunts | **Aprovat Q6:** màxim inicial de 10 per missatge, igual per API/SMTP i configurable per l’administrador ISP; també s’aplica la mida total efectiva |
| Formats d’adjunts | **Aprovat Q7:** llista explícita configurable per ISP, comuna API/SMTP; inicialment PDF, JPG, PNG, TXT, CSV, DOCX i XLSX. Validació més enllà de l’extensió |
| Validació i antivirus | **Aprovat Q8:** formats, estructura, mida i nombre es validen; ClamAV ajornat. Risc residual de malware admès acceptat; autenticació, quotes i controls d’abús continuen prioritaris |
| Documents protegits | **Aprovat Q9:** rebutjar si cal contrasenya per accedir al contingut; admetre restriccions d’edició si es pot validar sense credencials. Mateix criteri API/SMTP, sense gestió de contrasenyes de documents |
| Contingut actiu | **Aprovat Q10:** rebutjar macros, scripts o contingut actiu potencialment perillós quan es detectin amb comprovacions estructurals i biblioteques existents; detecció no exhaustiva |
| Altres límits del contingut | **Pendents, fase tècnica posterior:** eventual màxim per fitxer i detalls de validació/recompte MIME. **Encara proposat:** UTF-8, adreces ASCII, un remitent i un destinatari d’envelope, exclusió de Cc/Bcc i múltiples destinataris |
| Identitat | `From` d’un domini verificat del client; envelope inicial autoritzat i després substituït per un retorn opac del servei. Sense bústia obligatòria per cada `no-reply` |
| Credencials | Claus API per aplicació amb permisos `send` i/o `read`; credencials SMTP separades, només d’enviament; creació, llistat sense secret i revocació |
| Quota | **Proposta de laboratori:** 100 reserves d’admissió/client/dia UTC; perfil de prova de 10. No cobreix 10.000 enviaments mensuals de Q15 ni és una quota comercial. Agregada entre SMTP/API i totes les claus; excés rebutjat, sense retenir nou correu per quota |
| Seguiment | Acceptació local confirmada o incerta, cua, ajornament, acceptació remota, fallada definitiva i rebot posterior; diagnòstic sanejat i cronologia |
| Delegació | **Aprovat Q13:** ISP identifica abonats, autoritza/activa, assigna quotes i supervisa; client autogestiona dominis/DNS, credencials API/SMTP, consum i historial propis. **Requisit docent:** automatitzar també baixa/suspensió i revocació; tractament exacte de cua, dades i retenció pendent de validar |
| Automatització | **Aprovat Q13:** alta i configuració amb provisió automàtica, sense editar Postfix ni altres components per client. **Proposta de validació:** operacions repetibles sense duplicats, desplegament reproduïble i migracions; cap SQL manual com a procediment normal |
| Operació | **Aprovat Q16:** objectiu de funcionament continu, monitoratge automatitzat, alertes crítiques i mecanismes de recuperació; atenció humana laboral, sense SLA contractual inicial. **Validació futura proposada:** logs limitats, mètriques/probes, alerta demostrada, còpia externa xifrada i restauració assajada |
| Protecció de la cua | **Requisit aprovat Q5:** control d’ocupació i límits d’emmagatzematge contra saturació per pendents; valors i mecanisme encara per decidir |

La unitat de quota és una **reserva d’admissió**, no un missatge llegit ni una factura per lliurament. Errors anteriors a reservar no consumeixen quota; un resultat incert després de reservar continua comptant fins a reconciliació. Els reintents de transport d’un missatge ja en cua no consumeixen una nova unitat. La semàntica completa és al [document 02](02-arquitectura-i-stack.md).

**PROPOSTA:** les credencials API i de portal tenen autorització sobre els mateixos recursos. La sessió humana usa una cookie segura i CSRF; l’aplicació usa Bearer. «La mateixa API» vol dir els mateixos contractes i regles de negoci, amb autenticacions adequades a cada consumidor, sense accés de la web a la BD o a Postfix.

## Tall entre presentació de plantejament, primer desplegament i MVP

**FET–E:** el PDF diu «plantejament i primer desplegament» per al 23/11 (p.3). **FET–F:** l’aclariment posterior del professor elimina l’exigència d’implementació o desplegament funcional per a aquesta fita. **M0 documental — 23/11:** proposta de producte i valor, abast, arquitectura justificada, responsabilitat de cada eina, funcionament previst, alternatives, limitacions i pla de validació. La revisió estratègica ha finalitzat amb Q18; les concrecions i capacitats no verificades es presenten com a pendents de desenvolupament.

**PROPOSTA T0 — primer desplegament posterior, sense data compromesa:** una instal·lació privada amb transport, API pròpia, persistència i receptor controlat, més una pàgina mínima que consumeixi l’API. Es concretarà després de revisar arquitectura, recursos i dedicació. No és un lliurable del 23/11. No obrir el servei públic abans dels controls d’admissió i aïllament.

**PROPOSTA M1:** el contracte íntegre de l’MVP és l’objectiu del 14/12. El PDF només diu «desenvolupament i funcionalitats implementades»; exigir-hi tot l’MVP és una fita pròpia més exigent. Oral 14/01 i informe 21/01 completen el calendari. Els anys 2026–2027 són una inferència de planificació: el PDF no els escriu.

## Funcions ajornades i exclusions

| Tractament | Funcionalitats |
|---|---|
| Després del mínim, si hi ha marge | ClamAV integrat amb Rspamd si hi ha temps i recursos (**ajornament aprovat Q8**); altres ampliacions encara proposades: més dominis/destinataris, rotació DKIM automatitzada, idempotència pública de peticions, filtres avançats i 465 |
| Futur amb nova estimació | Webhooks de clients, informes DMARC automatitzats, domini de retorn personalitzat, rols/equips complexos, catàleg comercial de plans, facturació i pagaments automàtics, IP dedicada, HA i diverses regions |
| Ampliació possible segons Q13 | Alta completament autònoma; mantenir verificació de condició d’abonat i controls d’activació/abús |
| Ampliació possible segons Q9 | Documents que necessiten contrasenya per obrir-los; revisar utilitat, política de validació i complexitat abans d’incorporar-los |
| Fora del producte actual | IMAP/POP3, webmail, bústies humanes, newsletters, campanyes de màrqueting i seguiment d’obertures/clics |

Ajornar automatització de rotació DKIM no elimina la generació de claus segures ni el procediment manual documentat. Ajornar webhooks no elimina la ingesta interna d’esdeveniments i rebots. Ajornar idempotència pública obliga a explicar que repetir una petició incerta pot duplicar un enviament.

## Límits comercials i preguntes

**PROPOSTA:** oferta acadèmica «Sandbox» amb receptor controlat i «Pilot transaccional» amb sortida pròpia validada i límit diari. **Q16 aprova** suport en horari laboral, configuració assistida, incidències i assessorament del servei; integracions específiques excloses. Funcionament continu com a objectiu, sense garantia d’intervenció immediata fora d’horari ni SLA contractual inicial. Sense inbox garantit ni tarifa definitiva. La reputació d’una IP compartida i el temps de suport formen part del cost.

El grilling estratègic queda tancat per Q18; la proposta per al 23/11 (referència històrica externa: `07-proposta-consolidada-23-11.md`) és la base definitiva d’aquesta fita. Les decisions Q2–Q17 es mantenen i no es reprenen qüestions secundàries. Els pendents són validacions de desenvolupament, no decisions que bloquegin la presentació. Les propostes escrites no equivalen a decisions confirmades. Recursos reals, accés DNS/PTR i política del compte són **gates de desplegament**, amb alternatives al document 05. La fase actual és documental, abans d’implementar o contractar infraestructura.
