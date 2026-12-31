<!-- =============================================================================
EH3D-STUDIO
Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
GPL-3.0-or-later - see LICENSE
============================================================================= -->

<p align="center">
  <img src="images/EH3D_BANNER.svg" alt="EH3D-STUDIO banner" width="100%">
</p>

# 🧭 EH3D-STUDIO

<p align="center"><a href="README.md">🇺🇸 English</a> | <a href="README_spa.md">🇪🇸 Español</a> | <a href="README_fra.md">🇫🇷 Français</a> | <a href="README_ita.md">🇮🇹 Italiano</a> | <a href="README_deu.md">🇩🇪 Deutsch</a> | <a href="README_zho.md">🇨🇳 中文</a> | <a href="README_jpn.md">🇯🇵 日本語</a> | 🇵🇹 <b>Português</b></p>

### O painel de configuração do servidor EH3D: as máquinas e as suas estações, os trabalhos, os utilizadores e os tokens dos programas, tudo estruturado e com o aspeto do BUNGARD-GUI, em 8 idiomas.

<p align="center">
  <img src="https://img.shields.io/badge/License-GPL%203.0--or--later-blue.svg" alt="GPL 3.0 or later">
  <img src="https://img.shields.io/badge/Stack-React%20%2B%20TypeScript-00599C.svg" alt="React and TypeScript">
  <img src="https://img.shields.io/badge/Languages-8-00E5FF.svg" alt="Languages">
  <img src="https://img.shields.io/badge/Version-0.4.1-0f6cbd.svg" alt="Version">
  <img src="https://img.shields.io/badge/Maturity-functional-4CAF50.svg" alt="Maturity">
</p>

---

**Verificação de honestidade - o que corre hoje:** uma aplicação web em React e TypeScript que entra no EH3D-SERVER e mostra e altera o que ele guarda: as máquinas com a sua estação, o seu nó e os ficheiros de configuração, os trabalhos, os utilizadores e os tokens, os eventos em direto. O cliente da API, as regras dos formulários, o menu por perfil e os 8 idiomas estão cobertos por 1206 testes, e as páginas foram vistas num navegador contra um servidor local com máquinas simuladas. **Não foi usada com máquinas numa bancada**, e o servidor ainda não termina TLS.

---

> **Estado de segurança (safety) e de segurança informática:** isto não é um sistema de segurança (safety). O Studio altera o que guarda um servidor que move máquinas: um endereço ou um token de nó errados, uma estação errada ou uma máquina apagada podem parar uma oficina ou dirigir um trabalho para a máquina errada, e um token criado aqui permite a um programa enviar trabalhos. O servidor verifica o perfil da pessoa em cada pedido; esconder um botão é apenas uma comodidade. Numa rede sem cifra o token viaja em claro (o servidor ainda não termina TLS): use-o na rede de casa ou por VPN. O projeto é independente: não é feito, aprovado nem apoiado pela Bungard Elektronik.

## 📋 Num relance

| | |
|---|---|
| Versão | `0.4.1` |
| Maturidade | Funcional |
| Testes | 1206 testes (`npm test`) |
| Tecnologias | React 19, TypeScript, Vite |
| Em hardware real | Não com máquinas numa bancada: vista num navegador contra um servidor local com máquinas simuladas |

**Ir para:** [Visão geral](#-visão-geral) · [Arquitetura](#-arquitetura) · [Início rápido](#-início-rápido) · [Testes](#-testes) · [Estrutura](#-estrutura-do-repositório) · [Relacionados](#-projetos-relacionados)

## 🚦 Estado do projeto

Cada linha é uma parte deste repositório e a luz diz até onde chega hoje. É escrita com o que o repositório consegue demonstrar (testes, compilações, execuções), não com o que está previsto.

🟢 Feito e verificado · 🟡 Funciona, com limites conhecidos · 🟠 Feito a meio ou ainda por verificar · 🔴 Por fazer ou a não funcionar

| Área | Estado | O que significa aqui |
|---|---|---|
| Software | 🟡 | A aplicação compila sem avisos (tipos, lint, compilação) e é servida pelo servidor na raiz do seu endereço; já correu num navegador contra um servidor local. |
| Testes | 🟡 | Passam 1206 testes (`npm test`): o cliente da API com os seus erros, as regras de nomes, palavras-passe e endereços, o menu por perfil, a frota por estação, as ações de um trabalho, os 8 idiomas e o cliente perante um servidor simulado que cai, recusa, não diz nada, faz caducar a sessão ou falha ao acaso. |
| Páginas | 🟡 | Resumo, máquinas por estação, trabalhos, eventos em direto, máquinas, utilizadores e tokens, servidor, conta, preferências e acerca de estão escritos; os trabalhos e as máquinas gerem-se com a API real do servidor. Nenhuma página foi experimentada por alguém que não seja o autor. |
| Serviços comuns | 🟠 | Projetos, máquinas e trabalhos, segurança e relatórios de projeto estão escritos e testados contra um substituto do servidor; não contra o EH3D-SERVER em funcionamento nem no CM5. |
| Idiomas | 🟡 | 8 idiomas em cada texto, incluindo as recusas do servidor; os textos são lidos por um teste, mas só o inglês e algumas frases dos outros foram lidos por uma pessoa. |
| Máquinas reais | 🔴 | Nada se fez com ela numa bancada: nenhuma máquina adicionada, nenhum nó alcançado e nenhum trabalho executado por ela numa máquina real. |
| Documentação | 🟡 | README em oito idiomas, as definições do servidor e como pôr o Studio na CM5. |

## 🎯 Visão geral

* **Monitorização:** o resumo (máquinas livres, em curso e à espera, trabalhos prontos, ativos, terminados e falhados), as máquinas sob as suas estações com o progresso de cada trabalho, a lista de trabalhos com filtros e ações, e os eventos em direto do servidor pelo seu websocket.
* **Configuração:** as máquinas (identificador, nome, modelo, estação, um nó com o seu endereço e token ou o simulador, o texto dos dois ficheiros de configuração e o ficheiro de máquina), os utilizadores com o seu perfil, os tokens dos programas e as definições do servidor, desenhadas a partir do seu contrato: cada definição e interruptor, alterados aqui quando o servidor permite alterá-los com ele a funcionar. Um acesso que não é de administrador lê a vista leve, só de leitura, dos valores em vigor (com ETag) e vê-os com os textos da cópia do contrato guardada no Studio; o Studio avisa quando o hash do contrato do servidor não é o dessa cópia.
* **Conta:** a palavra-passe da pessoa, o idioma, o tema e de quanto em quanto tempo as páginas voltam a perguntar ao servidor.
* **O aspeto do BUNGARD-GUI:** o tema Forge por omissão (preto quente, âmbar, cartões com dois cantos cortados, botões com contorno âmbar) e mais três: Papel, Néon e Meia-noite.
* **Servido pelo servidor:** com `studio_dir` em `server.cfg` o servidor serve estas páginas na raiz do seu próprio endereço, por isso não há mais nada a instalar nem definição de origem cruzada.
* **Um resumo antes de iniciar um trabalho:** o botão Iniciar de um trabalho abre uma janela com o que o trabalho faz, quanto demora, até onde vai cada eixo (a simulação em seco do plano exato que o servidor mede) e o que parece errado no ficheiro (uma unidade provavelmente errada, um trabalho maior do que a mesa, uma escala diferente de 1, um eixo que sairia do seu curso); Iniciar na janela inicia-o. As preferências têm um interruptor (ativado por defeito); desativado, o botão pergunta «Tem a certeza?» como antes.
* **Nós pick-and-place e autorização de um trabalho:** o separador Nós da página de trabalhos lista os nós de alimentadores e de cabeça que o servidor guarda, com o seu estado, se estão prontos e o que disseram por último, e atualiza-se sozinho quando o servidor avisa pelo seu websocket de que um nó mudou; um operador pode consultar um nó de imediato e um administrador regista, altera e remove nós (cada ação é pedida duas vezes e o token nunca é mostrado). A fila mostra o hash de cada trabalho e quem o autorizou; quem tem o âmbito `jobs:authorize` autoriza-o, o início envia o hash que foi mostrado, e um trabalho que mudou depois de autorizado é recusado e mostrado de novo com o seu novo hash. Testado contra um servidor simulado; nunca com um alimentador, uma cabeça nem uma máquina reais. Um nó de cabeça com motores que diz que os seus bicos não estão confirmados como estacionados tem o botão «Bicos estacionados»: um operador olha para a cabeça, assinala que olhou, confirma duas vezes e, com o início de sessão bloqueado, escreve a palavra-passe; nunca é enviado sozinho. Testado apenas contra um simulador.
* **Atualização do firmware dos nós de furação:** com o interruptor `node_update_enabled` do servidor ativado (desativado de origem), um administrador com sessão iniciada regista um nó no separador Nós (a chave é mostrada uma vez), escolhe a imagem assinada de uma versão, vê de que versão para qual passaria, confirma e acompanha o nó até este indicar a nova versão; cada recusa do servidor é explicada nos 8 idiomas. Experimentado apenas contra um duplo do servidor; nunca com um nó nem uma imagem reais.
* **Impressoras 3D, só leitura:** o separador Impressoras da página de trabalhos mostra as impressoras vigiadas pelo servidor (Bambu Lab em modo LAN, Klipper através do Moonraker, ou simuladas): estado, temperaturas com os objetivos, progresso, tempo restante, camadas, câmara e uma caixa de avisos, com uma linha de novidades quando surge um novo problema ou termina uma impressão. Não tem qualquer comando: a partir do Studio nada pode ser enviado a uma impressora. Visto apenas com um simulador.
* **As impressoras em palavras simples e as suas últimas impressões:** por baixo da tabela das impressoras, um cartão mostra o que cada impressora diz numa frase curta com a urgência, cada alerta explicado no idioma do Studio e como correram as suas últimas impressões (lidas do servidor, que apenas põe em palavras o que as impressoras disseram). O Studio toca a nota dos alertas uma vez pelo que é novo e oferece ler o texto em voz alta quando o servidor dá um que merece uma voz e o navegador tem voz. Um servidor que ainda não o tem é avisado com uma frase. Visto apenas contra um simulador; nada correu com uma impressora real. Quando o servidor diz que tem uma voz própria (o interruptor `voice_engine`, desligado por predefinição), um segundo botão reproduz o som que ele gera, e uma caixa, desligada de cada vez que a página é aberta, reproduz-o sozinha nos novos avisos urgentes; se for recusada, recorre-se à voz do navegador.
* **Partilha, artefactos, tarefas, laminação e cópias nas impressoras livres:** um trabalho Gerber mostra as suas camadas e as deteções da sua verificação (só leitura, por páginas, filtradas por gravidade, camada e regra); o separador Partilha lista os projetos e os artefactos do servidor e com quem são partilhados (partilhar pede-se duas vezes e retirar também) e as tarefas de cálculo, que nunca tocam numa máquina; o separador das impressoras lamina um STL ou 3MF num programa G-code dentro dos limites de uma impressora do servidor (só faz o programa) e distribui cópias de uma impressão pelas filas das impressoras livres, onde uma pessoa inicia cada uma. Mover à mão uma máquina CNC e o disparo de teste de um laser voltam a pedir a palavra-passe e só atuam enquanto o botão está premido; largá-lo, perder o foco ou sair da página para-os. Testado apenas contra um servidor simulado. Ambos estão desligados no servidor até um administrador ativar `hand_motion_enabled`, e armar o painel pede uma confirmação de cada vez.
* **As máquinas do servidor, uma a uma:** uma impressora Bambu Lab é lida a pedido (estado, temperaturas, impressão, bobinas e alertas) e um administrador pode fazer o servidor esquecer o certificado que memorizou; uma impressora 3D mostra os aquecedores e a camada, aceita uma temperatura dentro do seu limite (perguntada duas vezes) e permite criar, substituir ou retirar a chave para programas Moonraker e OctoPrint; uma máquina CNC mostra onde está; uma máquina pick and place lista os alimentadores e aceita o reabastecimento. As definições do servidor podem ser procuradas e reduzidas às que diferem da predefinição. Experimentado apenas com um servidor simulado.
* **Revisões, registos e ficheiros da impressora:** o separador Partilha lista as revisões de cada projeto, que o proprietário ou um administrador retira e repõe (nenhum ficheiro é apagado); o separador Nós mostra os processos das placas de colocação; o separador Laser guarda os resultados dos testes de material; e de uma impressora Bambu Lab lida pela rede um operador lista e transfere os ficheiros. Precisa de um servidor que os tenha; testado apenas contra duplos.

## 🧩 Papel no EH3D

O EH3D-STUDIO está para o EH3D-SERVER como o ARMOR-STUDIO está para o servidor do ARMOR: o único sítio onde se configura e acompanha tudo o que o servidor guarda, estruturado e classificado. Os programas (EH3D-DRILLPRO, EH3D-ROUTEPRO, EH3D-BUNGARD-GUI, o ecrã tátil da máquina) usam os tokens criados aqui e as máquinas definidas aqui; as máquinas em si são alcançadas pelos seus nós.

## 🏛️ Arquitetura

<p align="center">
  <img src="images/architecture.svg" alt="Arquitetura de EH3D-STUDIO: quem o usa, o que contém e de que depende" width="100%">
</p>

Como as partes deste repositório se encaixam: quem fala com ele, o que contém e de que depende. O desenho sai de `docs/architecture.json` e é verificado contra o código.

## 🖼️ Capturas de ecrã

<p align="center">
  <img src="images/screenshots/overview.png" alt="overview" width="100%">
</p>

<p align="center"><em>O resumo: máquinas livres, em curso e à espera, e os trabalhos por estado.</em></p>

<p align="center">
  <img src="images/screenshots/fleet.png" alt="fleet" width="100%">
</p>

<p align="center"><em>As máquinas sob as suas estações, com o estado e o progresso de cada trabalho.</em></p>

<p align="center">
  <img src="images/screenshots/jobs.png" alt="jobs" width="100%">
</p>

<p align="center"><em>Os trabalhos com os filtros e as ações que o perfil permite.</em></p>

<p align="center">
  <img src="images/screenshots/prepare.png" alt="prepare" width="100%">
</p>

<p align="center"><em>Preparar um trabalho: o trabalho escrito, o plano e o tempo calculado pelo servidor.</em></p>

<p align="center">
  <img src="images/screenshots/job.png" alt="job" width="100%">
</p>

<p align="center"><em>Um trabalho: o plano com os furos já feitos, quanto já leva e os botões do seu estado.</em></p>

<p align="center">
  <img src="images/screenshots/machine.png" alt="machine" width="100%">
</p>

<p align="center"><em>Uma máquina: o que faz, o que a espera e os últimos trabalhos que terminou.</em></p>

<p align="center">
  <img src="images/screenshots/machines.png" alt="machines" width="100%">
</p>

<p align="center"><em>As máquinas do servidor: estação, nó e ficheiros de configuração.</em></p>

<p align="center">
  <img src="images/screenshots/access.png" alt="access" width="100%">
</p>

<p align="center"><em>Os utilizadores com o seu perfil, e os tokens dos programas.</em></p>

<p align="center">
  <img src="images/screenshots/server.png" alt="server" width="100%">
</p>

<p align="center"><em>As definições do servidor, desenhadas a partir do seu contrato: um administrador altera as que o servidor deixa um cliente alterar.</em></p>

<p align="center">
  <img src="images/screenshots/updates.png" alt="updates" width="100%">
</p>

<p align="center"><em>A página Atualizações: o que está instalado, a última versão no GitHub e o que fez o ajudante do servidor.</em></p>

<p align="center">
  <img src="images/screenshots/preferences.png" alt="preferences" width="100%">
</p>

<p align="center"><em>As preferências: idioma, tema e atualização.</em></p>

## ✨ Funcionalidades

* **Cada perfil vê o seu menu:** um observador vê as páginas de Monitorização, a página do Servidor e as de Conta; um administrador vê também Máquinas e Utilizadores e tokens.
* **Verificações antes de enviar:** os nomes, as palavras-passe e os endereços de nó são verificados no formulário, e a recusa do servidor aparece como uma frase no idioma da pessoa.
* **Tokens mostrados uma vez:** o token de um programa aparece ao ser criado e nunca mais; o token de um nó nunca é mostrado depois de guardado. A um token que não expirou pode ser dado um segredo novo depois de uma confirmação: o atual deixa de funcionar de imediato e o novo é mostrado uma só vez.
* **Acompanha o servidor:** a frota e os trabalhos atualizam-se sozinhos (ou só quando se pede), e a página em direto volta a ligar-se quando a ligação cai.
* **Atualizações:** uma página para o administrador compara o servidor e o Studio instalados com as últimas versões do GitHub, verifica quando se pede e atualiza o que é mais novo, mostrando o que o ajudante do servidor faz enquanto trabalha; quando o próprio servidor reinicia, a página volta sozinha. A atualização precisa de `updates_dir` em `server.cfg` e do ajudante do EH3D-SERVER instalado; foi testada com simulações do GitHub e do systemd, nunca numa instalação real. Um administrador também pode repor a versão que a última atualização deixou para trás e limpar o histórico das atualizações. Quando a máquina tem o ficheiro de assinantes permitidos (`/etc/eh3d-update.signers`), o auxiliar só instala uma versão que publique ao lado de cada ficheiro um `.sig` válido; esta página não mostra se uma versão está assinada.
* **Estado, suporte e cópia cifrada:** na página Servidor, um administrador vê o processador, a memória, o disco e a temperatura do computador do servidor com os seus avisos, descarrega um pacote de suporte sem nomes nem segredos e, se o servidor tiver `backup_enabled`, faz uma cópia da pasta de dados cifrada com uma palavra-passe e repõe-na (aplicada quando o servidor voltar a arrancar). A palavra-passe não é guardada em lado nenhum. Experimentado apenas contra um duplo do servidor.
* **Fabrico (código e firmware):** em Desenho e fábrica edita-se o que uma fábrica precisa de um ficheiro `.eh3d` de um projeto: projetos de software e os seus ficheiros-fonte, chips, imagens com SHA-256, passos de gravação com os irreversíveis confirmados por uma pessoa e o inventário de licenças com o aviso copyleft. Requer `fabrication_enabled` no servidor (desligado de origem); o Studio não compila, não grava nem assina nada. Testado apenas com duplos.
* **Fabrico (montagem, ensaios e produto):** o mesmo cartão edita também a montagem (peças e passos com imagens e binários de aperto), o plano de ensaio (instrumentos, limites, critérios, dispositivos) e o produto (variantes, etiquetas, embalagem, manuais, declarações, peças sobresselentes, apoio). Testado apenas com simulações e um servidor local: nenhuma fábrica nem instrumento.
* **Pacote para a fábrica e os seus resultados:** exporta um pacote assinado para um de cinco perfis de fábrica (as fontes só quando assinaladas, palavra-passe opcional por ramo), assinado fora do navegador com `eh3d-project sign-request`; importa um lote devolvido apenas se a assinatura for verificada e for do mesmo projeto, e mostra cada unidade com o número de série, o hash gravado, os ensaios e as não conformidades. Experimentado só contra duplos: nenhuma fábrica nem assinatura real.
* **Preparar um trabalho aqui:** escolha a máquina e indique o trabalho como os ficheiros que os programas leem (`.NCD` com o seu `.DTD`, `.PLT` com o seu `.RTD`) ou como furos escritos à mão (ferramenta, x e y, com o avanço, a velocidade e o curso extra de cada ferramenta); veja o plano, o tempo e o percurso que o servidor calcula, e deixe o trabalho pronto. Um trabalho nunca arranca sozinho. Um ficheiro de furação que não declara como estão escritos os números não é adivinhado: uma lista envia o formato escolhido (`drill_format`) e a recusa diz nas oito línguas o que escolher.
* **Uma página para cada trabalho:** o plano com os furos já feitos preenchidos e o seguinte circundado, quanto já leva, quem o fez e quando, as ferramentas, e os botões que correspondem ao seu estado (iniciar, confirmar, parar, apagar). Os trabalhos que esperam pelo operador estão no topo do resumo com o seu botão Confirmar.
* **Iniciar pede mais uma confirmação:** o botão Iniciar da página do trabalho, da lista do Monitor e da fila de uma máquina precisa de um segundo toque (o primeiro muda o botão para «Tem a certeza?» e sair dele cancela), para que um toque por engano não ponha a máquina em marcha.
* **Confirmar e Retomar também perguntam:** em todos os sítios onde um trabalho em espera ou suspenso pode avançar, o primeiro clique só muda o botão para «Tem a certeza?»; o segundo envia a ordem.
* **Parar todas as máquinas:** um botão vermelho em todas as páginas (dois cliques) pede ao servidor que pare todas as máquinas que comanda e mostra como terminou cada uma. É uma paragem por software, não uma paragem de emergência física.
* **Uma lista com que se pode trabalhar:** pesquisa por nome, máquina, pessoa ou estado, cinco ordenações, um CSV do que se vê e um botão que remove os trabalhos terminados; o resumo soma o que as máquinas fizeram (trabalhos, furos, horas).
* **Avisos:** o título do separador conta os trabalhos que esperam pelo operador e, se a pessoa o ativar, um som e uma notificação do navegador avisam quando um novo começa a esperar.
* **As máquinas passam de um servidor para outro:** cada máquina pode ser copiada, e as máquinas de um servidor podem ser exportadas para um ficheiro e importadas noutro (os tokens de acesso dos nós nunca são exportados).
* **O painel web de um nó, a um clique:** a página das máquinas e o formulário de uma máquina com nó EH3D ligam ao painel do próprio nó, onde as opções de paragem (a paragem esvazia a FIFO de transmissão, estado seguro ao reiniciar) se alteram com a palavra-passe. O Studio não altera nenhuma e nunca envia essa palavra-passe. Não experimentado numa placa.
* **Uma página para cada máquina, cópias e servidor em baixo:** a página de uma máquina mostra o que faz, os trabalhos que a esperam com o seu tempo total e os últimos que terminou; um trabalho pode ficar pronto em várias cópias de uma vez (a mesma placa muitas vezes); o desenho de um plano guarda-se como SVG; e uma linha vermelha avisa quando o servidor deixa de responder, até voltar a responder.
* **O nó da cabeça de furação na página de uma máquina:** quando a configuração da máquina indica o nó (`head_address`), a página mostra a velocidade do seu fuso, a sua temperatura com o veredicto do nó, a saída de proteção e o modelo de câmara, um botão que mostra a sua câmara (MJPEG) e, para um operador, um botão que mede a mesa sob a cabeça; tudo passa pelo EH3D-SERVER, que guarda o token do nó. Testado com um simulado, nunca com um nó real.
* **O fuso na página de uma máquina:** todos leem que fuso a máquina leva (o original ou o do variador), o que acontece a um trabalho que pede mais do que ele dá, os limites do fuso em uso e a velocidade máxima a definir no nó da máquina; um administrador muda o fuso e o interruptor de segurança (recusar o trabalho, que é o valor por omissão, ou avisar e cortar as rotações ao máximo do fuso). Ao preparar um trabalho com o interruptor em `warn`, o plano lista o que passa do fuso, ferramenta a ferramenta; com `reject` o servidor recusa-o e o Studio diz porquê. Não testado numa máquina real.
* **Trabalhos G-code livres e máquinas GRBL:** uma máquina pode ser um controlador GRBL numa porta série do servidor (porta e velocidade em baud; o servidor tem de ser compilado com `--features serial`), e um administrador adiciona-a ou altera-a em Configuração. Em Preparar, um programa G-code (colado ou carregado de um ficheiro) é pré-visualizado e deixado pronto como qualquer trabalho, com um interruptor de segurança para voltar a ligar o refrigerante ao continuar, desligado por omissão. O fuso não depende desse interruptor: o servidor arranca o que o programa tinha ligado depois de o operador confirmar a retoma, e o trabalho avisa antes; quando o servidor não continua por si só um trabalho parado, a página do trabalho guarda o motivo. Um trabalho G-code em curso é pausado e retomado a partir da lista, da sua página e do resumo, que dizem a linha a que chegou e o que espera (uma pausa, ou a espera antes do primeiro movimento de um trabalho que continua); um trabalho que parou oferece continuar de onde parou: o servidor guardou o pedido, por isso não é preciso escolher o ficheiro outra vez. Os trabalhos de furação e fresagem aceitam as ferramentas desligadas e os furos ou trajetos já feitos, e a referência das definições do servidor lista `gcode_finish_wait_s` e `updates_dir`. Experimentado no simulador e com um substituto, nunca com um controlador GRBL real. Um administrador pode permitir por máquina as linhas `$` do GRBL (como `$H`) com um interruptor de segurança em Configuração, desligado por omissão e com um aviso.
* **Pausar um trabalho de furação ou fresagem, e o raio da fresa:** Pausar também para um trabalho de furação ou fresagem, que vai até ao fim do furo ou percurso e espera com a cabeça afastada; Retomar deixa-o continuar e, com o fuso parado, pergunta duas vezes, nunca as duas com um clique. Um trabalho de fresagem diz quando os percursos estão deslocados pelo raio da fresa, avisa quando são usados tal como foram enviados e volta a ser visto quando o servidor diz que mudaram. Verificado apenas contra um servidor simulado; não experimentado numa máquina.
* **O anel de LEDs e a última verificação de qualidade na página de uma máquina:** um operador liga ou desliga o anel e define o seu nível e tom, e todos leem o veredicto da última verificação do trabalho. Testado com um substituto, nunca com um nó real.
* **Um tempo máximo em cada pedido e tokens que se podem auditar:** um pedido sem resposta termina como erro aos 5 a 60 segundos, uma página que volta a perguntar espera pelo último pedido, a lista de tokens dos programas diz quando cada um foi usado pela última vez e quando expira (e marca os que não se usam há 90 dias e permite indicar os dias de validade de um token novo), um trabalho diz quem o iniciou e quem o parou, a página Servidor mostra os interruptores que o servidor em execução indica, e cada recusa do servidor tem uma frase nos 8 idiomas, verificada contra a lista de códigos que o servidor publica.
* **Os serviços comuns do servidor (não testados com o servidor real):** o explorador do armazém de projetos (árvore, versões com SHA-256, carregamento, `.eh3dproj`, bloqueio de edição, conflitos de `If-Match` avisados), as máquinas e trabalhos dos plugins com o fluxo de eventos, as posições das ferramentas no trocador, as sessões e a política do acesso e os relatórios de projeto. Cada perfil vê e faz só o seu; no fim decide o servidor.
* **Páginas dos plugins de placa, laser e CAD, e anexos de um ficheiro `.eh3d`:** *Máquinas e trabalhos* tem uma página para `pcb`, `laser` e `cad` com as suas máquinas, pedidos de exemplo que preenchem o formulário da fila (daí nada é enviado) e o relatório de cada trabalho; os três são simuladores do servidor. *Projetos* abre um ficheiro `.eh3d` no navegador, lista os anexos, mostra textos e imagens e guarda uma cópia do resto, perguntando primeiro no que pode ser executado; o ficheiro não é enviado para lado nenhum.

## 🔒 Segurança e proteção

| Ameaça | Defesa |
|---|---|
| Alguém que não entrou | toda a página precisa de uma entrada; o servidor recusa todo o pedido sem um token válido (`401`), e cinco palavras-passe erradas bloqueiam o nome durante um tempo |
| Uma pessoa que faz mais do que o seu perfil permite | o menu e os botões seguem o perfil, e o servidor volta a verificar o perfil em cada pedido |
| Um token lido por outra pessoa | o token de um programa é mostrado uma vez, o de um nó nunca mais; o token de sessão vive só no navegador da pessoa (em `sessionStorage`, pelo que desaparece ao fechar o separador; em `localStorage` apenas se a pessoa marcar «Lembrar-me» ao iniciar sessão) e vai só para o servidor de onde a página veio; se o servidor tiver `auth_remember_cookie` ativo, «Lembrar-me» não deixa token nenhum na página: vive num cookie HttpOnly que nenhum script consegue ler |
| Uma chave de posto retirada de um navegador | a chave do posto (`eh3dst_...`, `eh3d-studio.station-key` em `localStorage`) mantém-se depois de terminar a sessão, pelo que quem puder usar esse navegador pode copiá-la; esquece-se no cartão dos postos da página de Segurança, e um administrador apaga o posto no servidor |
| Um valor errado enviado ao servidor | os nomes, palavras-passe e endereços são verificados antes de enviar, e o servidor volta a verificá-los e recusa uma configuração com uma chave que não existe |

**O que não está defendido:** o servidor ainda não termina TLS, por isso numa rede sem cifra o token e as palavras-passe viajam em claro; um navegador que outra pessoa possa usar continua com a sessão aberta até a pessoa fechar o separador (até sair, se «Lembrar-me» estava marcado) ou a sessão terminar (12 horas por omissão). O Studio não teve revisão independente, e as verificações de um formulário são uma comodidade: só o servidor merece confiança.

## 🔌 Interfaces

| Interface | O que é | Onde |
|---|---|---|
| API REST | tudo o que as páginas mostram e alteram passa por `/api/v1/` do EH3D-SERVER, com o token de sessão como token portador | `src/api.ts` |
| Websocket | `/api/v1/events?ticket=...` para a página em direto, com uma religação que espera mais de cada vez | `src/pages/Monitor.tsx` |
| Eventos do servidor | `/api/v1/events/stream` com bilhete, `Last-Event-ID` e uma religação que espera mais de cada vez | `src/services/events.ts` |
| Armazenamento do navegador | o token de sessão (`sessionStorage`, ou `localStorage` com «Lembrar-me»; só uma nota, `eh3d-studio.cookie`, quando a sessão está num cookie), o idioma, o tema, a atualização, os avisos, o resumo antes de iniciar (`confirm_start`), o último formato de furação (`drillFormat`) e a chave do posto (`station-key`), sob `eh3d-studio.*`; os últimos 8 programas G-code sob `eh3d.gcode.*`, apagados ao terminar a sessão | `src/App.tsx`, `src/tokenstore.ts`, `src/stationkey.ts`, `src/jobtools.ts` |

## ⚙️ Configuração

O Studio não tem ficheiro de definições próprio: as definições do servidor estão no seu `server.cfg` (a página Servidor mostra-as e altera as que o servidor deixa alterar com ele a funcionar), e o que uma pessoa escolhe fica guardado no seu navegador.

| Definição | Omissão | Intervalo | O que faz |
|---|---|---|---|
| `studio_dir` | none | a folder | no `server.cfg` do servidor: serve as páginas desta pasta na sua raiz |
| `EH3D_SERVER` | `http://127.0.0.1:18200` | a URL | em desenvolvimento (`run.sh`): o servidor com que as páginas falam |
| `eh3d-studio.lang` | the browser's | `en es it de fr pt zh ja` | o idioma da página |
| `eh3d-studio.theme` | `forge` | `forge paper neon midnight` | o tema da página |
| `eh3d-studio.refresh` | 5 | 0, 2, 5, 10, 30 | segundos entre duas leituras do servidor (0: só quando se pede) |

## 🚀 Início rápido

Precisa de Node 22 ou mais recente. Para usar o Studio na CM5, compile as páginas e diga ao servidor onde estão.

```bash
build.bat            # install and build the pages into build/web/  -  ./build.sh on Linux
test.bat             # type check, lint and tests
python -I tools/ci_validate.py
```

Copie `build/web/` para a CM5 (por exemplo para `/opt/eh3d-studio`), ponha `studio_dir = /opt/eh3d-studio` no `server.cfg` do servidor e reinicie-o: o Studio abre-se no endereço do servidor, por exemplo `http://cm5:18200/`. Da primeira vez, a página pede o código de configuração que o servidor mostra na consola e cria o administrador.

## 🧪 Testes

`npm test` executa 1206 testes e passam todos: o cliente da API (o token, o corpo, a consulta, os erros, uma rede que falha, os caminhos com nomes que precisam de escape), as regras de nomes, palavras-passe e endereços de nó, o que está errado numa máquina, o menu de cada perfil, as máquinas agrupadas por estação, as contagens e as ações de um trabalho, e os 8 idiomas (cada idioma tem todos os textos, os mesmos marcadores em todo o lado, as duas variantes só com chaves da fonte, chinês e japonês na sua escrita, nenhum escrito da direita para a esquerda). `npm run typecheck` e `npm run lint` também passam. Também lê os exemplos de respostas que os testes do servidor produzem, de modo que uma resposta que muda sem que o Studio a acompanhe falha aqui. Também testa o tempo máximo de cada pedido (com um relógio movido à mão), a consulta que espera pelo último pedido, os textos contra o catálogo de códigos de erro do servidor e as regras dos tokens dos programas. Também testa a segurança das máquinas dos plugins: o distintivo de uma máquina que só correu contra um simulador, os bloqueios a vermelho, a paragem de emergência sem pergunta para um operador e a libertação de um bloqueio só para um administrador (pedida duas vezes), a impressão de uma impressora 3D que uma pessoa inicia e os quatro interruptores do servidor que estão desligados, contra o servidor simulado e, ao lado do repositório do servidor, contra o seu contrato. Também testa o ecrã das definições do servidor: a cópia do seu contrato face ao ficheiro do servidor, os grupos, o controlo de cada tipo, o texto no idioma da pessoa, o valor por omissão que se pode repor, o intervalo verificado antes de enviar, o reinício necessário, o papel que pode alterar uma definição, o segredo que nunca é mostrado, as recusas do servidor com o seu texto e uma chave que ninguém descreveu. Testa também que uma ordem que move uma máquina é enviada uma só vez (um duplo clique não responde à pergunta seguinte), que o segundo clique de um duplo clique não confirma um arranque, que uma ordem sem resposta e uma paragem que não chegou são ditas tal como são e que nada arranca a partir de uma página com dados antigos.

## 🏗️ Compilação e publicação

A versão vive em `package.json` e em `eh3d.project.json`, e cada versão tem a sua entrada em [CHANGELOG.md](CHANGELOG.md). `build.sh` / `build.bat` instalam o necessário da primeira vez e compilam as páginas em `build/web/`; `test.sh` / `test.bat` executam a verificação de tipos, o lint e os testes; `run.sh` / `run.bat` abrem o Studio em desenvolvimento contra um servidor (`run.sh http://cm5:18200`).

## 🩺 Resolução de problemas

| Sintoma | O que fazer |
|---|---|
| A página diz que o servidor não responde | Abra `http://ENDEREÇO/api/v1/health` no navegador: deve responder `eh3d-server` e uma versão. Se o servidor serve o Studio, o endereço da página é o do servidor. |
| A página pede um código de configuração | O servidor ainda não tem utilizadores: o código está na sua consola (na CM5: `journalctl -u eh3d-server`). |
| Uma página de que preciso não está no menu | O menu segue o perfil: as máquinas e os utilizadores e tokens são para administradores. |
| Guardar uma máquina é recusado com um erro de configuração | O ficheiro de máquina tem uma chave que não existe ou um valor fora do intervalo; o servidor recusa-o em vez de o ignorar. |

## 📂 Estrutura do repositório

<p align="center">
  <img src="images/repository-structure.svg" alt="Estrutura do repositório EH3D-STUDIO" width="100%">
</p>

<details>
<summary>Versão em texto da árvore</summary>

```text
EH3D-STUDIO/
├── src/
│   ├── App.tsx context.tsx                      a estrutura, o menu em quatro grupos, o que as páginas partilham
│   ├── api.ts types.ts                          o cliente da API do servidor
│   ├── services/                                clientes, regras e eventos dos quatro serviços
│   ├── data/                                    a cópia do contrato de definições do servidor
│   ├── model.ts                                 perfis, regras dos formulários, frota e trabalhos
│   ├── jobtools.ts attention.ts                 as ferramentas dos trabalhos: furos, pedidos, plano, pesquisa, CSV
│   ├── tokenstore.ts                            onde o token de sessão é guardado: este separador, ou o navegador se lembrado
│   ├── i18n.ts texts.ts                         os 8 idiomas
│   ├── pages/                                   Monitorização, Serviços, Configuração, Conta e entrada
│   └── styles.css                               o tema Forge e mais três
├── tools/
│   ├── demo_seed.mjs shots.mjs                  dados de demonstração e as imagens do README
│   ├── ci_validate.py                           verificação de CI e de README
│   └── sync_settings_contract.py                verifica a cópia do contrato de definições
├── docs/                                        as fontes dos dois desenhos
├── public/                                      o ícone da página
├── images/                                      banner, desenhos e capturas
├── .github/                                     fluxo de CI e modelos
├── index.html                                   a página que carrega a aplicação
├── package.json                                 o pacote, os seus scripts e versões
├── vite.config.ts                               definições de compilação e lint
├── eslint.config.js                             definições de compilação e lint
├── tsconfig.json                                definições de tipos
├── tsconfig.app.json                            definições de tipos
├── build.sh build.bat                           instalar e compilar as páginas
├── run.sh run.bat                               abrir o Studio em desenvolvimento
├── eh3d.project.json bump_manifest_version.py   manifesto e utilitário de versão
├── CHANGELOG.md                                 o que mudou em cada versão
├── SECURITY.md SUPPORT.md                       vulnerabilidades e suporte
└── CONTRIBUTING.md CODE_OF_CONDUCT.md LICENSE   como contribuir e a licença
```

</details>

## 🗺️ Roteiro e limites conhecidos

**Limites conhecidos hoje**

* Não foi usada com máquinas numa bancada: nenhuma máquina de uma oficina foi configurada por ela e nenhum trabalho correu a partir dela numa máquina real.
* O servidor não termina TLS, por isso o token e as palavras-passe viajam em claro numa rede sem cifra.
* O Studio altera as definições para as quais o servidor oferece uma rota: as da página de segurança e algumas de `server.cfg` que esperam por um reinício do servidor; as restantes são mostradas só para leitura. Sem o contrato do servidor, o Studio mostra a sua própria cópia, só para leitura. Outros 32 limites (tamanhos, quantidades e tempos, como o corpo maior ou o máximo de tarefas) só se podem baixar: a página aceita um valor desde o mínimo do intervalo até ao menor entre o valor em vigor e o que está à espera, diz que subi-lo se faz em `server.cfg` e não oferece o valor por omissão se for mais alto; a recusa `setting_not_stricter` (`422`) tem a sua frase em oito idiomas.
* Só o dono olhou para as páginas; os textos dos idiomas que não o inglês não foram lidos por falantes nativos.
* Ainda não há página do visor de um trabalho (a planta dos furos).
* As páginas dos serviços comuns só correram contra um substituto do servidor; as rotas que agora usam para a execução do projeto, a auditoria, as chaves, as alterações da política e a quota foram escritas a partir do contrato do EH3D-SERVER e não foram experimentadas contra um servidor em funcionamento. A execução do projeto precisa de um servidor preparado para isso (senão responde 501) e não foi experimentada com o programa de projeto real.

**A seguir**

* Experimentá-la com as máquinas de uma bancada: juntar cada máquina, chegar ao seu nó e executar um trabalho a partir da página dos trabalhos.
* Uma página para ver um trabalho (a planta dos furos e onde vai).
* Terminar TLS no servidor, ou documentar um proxy inverso, e mostrar o estado da ligação.
* Alterar a partir do Studio as restantes definições de `server.cfg`, quando o servidor der uma rota para elas.

## 🌍 Idiomas

As páginas falam os oito idiomas oficiais do ecossistema: inglês, espanhol, italiano, alemão, francês, português europeu, chinês e japonês. O README existe nos mesmos oito.

O idioma escolhe-se por esta ordem: o guardado no navegador (o seletor da página de entrada e das Preferências, que mostra cada idioma com o seu próprio nome), o idioma do navegador (qualquer região dá o seu idioma principal: o Brasil dá português europeu, o Canadá dá francês) e, por fim, inglês; um idioma que não seja um dos oito (por exemplo, guardado por uma versão anterior) passa para o idioma do navegador, inglês ou espanhol incluídos. Um texto que um idioma não tem é tirado do inglês e depois do espanhol. Nenhum dos oito se escreve da direita para a esquerda, pelo que o Studio não tem disposição da direita para a esquerda.

| Código | Idioma | Código | Idioma | Código | Idioma |
|---|---|---|---|---|---|
| `en` | English | `es` | Español | `it` | Italiano |
| `de` | Deutsch | `fr` | Français | `pt` | Português (Portugal) |
| `zh` | 中文 | `ja` | 日本語 |  |  |

## 🔗 Projetos relacionados

* [EH3D-SERVER](https://github.com/JuanenRac/EH3D-SERVER): o servidor que este painel configura
* [EH3D-DRILLPRO](https://github.com/JuanenRac/EH3D-DRILLPRO): o programa de furação, cliente do servidor
* [EH3D-ROUTEPRO](https://github.com/JuanenRac/EH3D-ROUTEPRO): o programa de fresagem, cliente do servidor
* [EH3D-BUNGARD-GUI](https://github.com/JuanenRac/EH3D-BUNGARD-GUI): a interface moderna das máquinas Bungard, com uma janela de máquinas e estações
* [EH3D-NODE-BUNGARD-HMI](https://github.com/JuanenRac/EH3D-NODE-BUNGARD-HMI): o ecrã tátil da máquina, mais um cliente do servidor
* [EH3D-BUNGARD-GUI](https://github.com/JuanenRac/EH3D-BUNGARD-GUI): o aspeto que este painel segue

## 📚 Documentação

* A API do servidor com que o Studio fala: `docs/API.md` do EH3D-SERVER.
* Como pôr o servidor e o Studio na CM5: `docs/DEPLOY.md` do EH3D-SERVER.
* Páginas dos serviços comuns: [projetos](docs/PROJECTS_AND_FILES.md), [máquinas e trabalhos](docs/MACHINES_AND_JOBS.md), [segurança](docs/USERS_AND_SECURITY.md), [projeto e fábrica](docs/DESIGN_AND_FACTORY.md) e [o que faria falta ao servidor](docs/DESIGN_FACTORY_CONTRACT_NEEDS.md).
* [Registo de alterações](CHANGELOG.md)

## 🤝 Contribuir e comunidade

* Antes de um pull request execute `npm run typecheck`, `npm run lint`, `npm test` e `npm run build`, e `python -I tools/ci_validate.py`: tudo tem de passar. Veja [CONTRIBUTING.md](CONTRIBUTING.md) e o [código de conduta](CODE_OF_CONDUCT.md).
* O README existe em oito idiomas: uma alteração do texto faz-se nos oito ficheiros, e os dois desenhos saem de `docs/architecture.json` e `docs/structure.json` com `tools/make_architecture.py` e `tools/make_structure.py`.
* Os oito idiomas são uma linha de oito por texto em `src/texts.ts`; um teste lê cada texto de cada idioma.
* Comunique uma vulnerabilidade em privado: [SECURITY.md](SECURITY.md). Perguntas, ideias e relatórios: electrohobby3d@gmail.com ([SUPPORT.md](SUPPORT.md)).

## 👤 AUTOR

**JuanenRac (Electro Hobby 3D)** · electrohobby3d@gmail.com

## 📜 LICENÇA

Software: GPL-3.0-or-later. Ver [LICENSE](LICENSE). Os projetos de hardware da suite usam a CERN OHL-S.
