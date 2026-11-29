
const htmlAlertas = document.getElementById("lista-alertas");
const htmlBuscaServidor = document.getElementById("buscar-servidor");
const htmlFiltroStatus = document.getElementById("filtro-status");
const htmlMensagem = document.getElementById("mensagem-alertas");
const htmlAtualizar = document.getElementById("atualizar-alertas");
const htmlBaixarRelatorio = document.getElementById("baixar-relatorio");
const htmlModalErroDownload = document.getElementById("modal-erro-download");
const htmlFecharModalErro = document.getElementById("fechar-modal-erro");
const htmlCarregarMais = document.getElementById("mais-alertas");
const mobileSidebar = document.getElementById("mobileSidebar");
const sidebarOverlay = document.getElementById("sidebar-overlay");

let paginaAtual = 0;
let totalExibido = 0;
let carregando = false;

if (sessionStorage.NOME_USUARIO) {
    document.getElementById("b_usuario").textContent = sessionStorage.NOME_USUARIO;
    document.getElementById("b_usuario_mobile").textContent = sessionStorage.NOME_USUARIO;
}

document.getElementById("open-sidebar-btn").onclick = function () {
    mobileSidebar.classList.add("active");
    sidebarOverlay.classList.add("active");
};

document.getElementById("close-sidebar-btn").onclick = fecharMenu;
sidebarOverlay.onclick = fecharMenu;

function fecharMenu() {
    mobileSidebar.classList.remove("active");
    sidebarOverlay.classList.remove("active");
}


htmlBuscaServidor.onchange = filtrarAlertas;
htmlFiltroStatus.onchange = filtrarAlertas;
htmlAtualizar.onclick = filtrarAlertas;
htmlBaixarRelatorio.onclick = baixarRelatorio;
htmlFecharModalErro.onclick = fecharModalErroDownload;
htmlCarregarMais.onclick = function () {
    carregarAlertas(paginaAtual + 1);
};

function filtrarAlertas() {
    return carregarAlertas(1);
}

// Busca uma página de alertas. A API identifica a empresa pela sessão do login.
function carregarAlertas(pagina) {
    if (carregando) return;
    const idUsuario = sessionStorage.getItem("ID_USUARIO");
    if (!idUsuario) {
        window.location.href = "./login.html";
        return;
    }
    alterarCarregamento(true);
    htmlMensagem.textContent = "Carregando alertas…";

    if (pagina === 1) {
        htmlAlertas.innerHTML = "";
        htmlCarregarMais.hidden = true;
        totalExibido = 0;
    }

    const servidor = encodeURIComponent(htmlBuscaServidor.value.trim());
    const status = encodeURIComponent(htmlFiltroStatus.value);
    const url = `/alertas?idUsuario=${encodeURIComponent(idUsuario)}&servidor=${servidor}&status=${status}&pagina=${pagina}`;

    return fetch(url, { credentials: "same-origin", cache: "no-store" })
        .then(function (resposta) {
            if (resposta.status === 401) {
                window.location.href = "./login.html";
                throw new Error("Entre novamente para consultar os alertas.");
            }
            return resposta.json().then(function (dados) {
                if (!resposta.ok) throw new Error(dados.erro || "Erro ao buscar alertas.");
                if (!Array.isArray(dados.alertas)) throw new Error("Resposta de alertas inválida.");
                return dados;
            });
        })
        .then(function (dados) {
            exibirAlertas(dados.alertas);
            paginaAtual = pagina;
            totalExibido += dados.alertas.length;
            htmlCarregarMais.hidden = !dados.temMais;
            htmlMensagem.textContent = totalExibido === 0
                ? "Nenhum alerta encontrado com esses filtros."
                : `${totalExibido} alerta(s) exibido(s), do mais recente ao mais antigo.`;
        })
        .catch(function (erro) {
            htmlMensagem.textContent = erro.message + " Use Atualizar para tentar novamente.";
        })
        .finally(function () {
            alterarCarregamento(false);
        });
}

// Desabilita os filtros enquanto a consulta acontece para evitar buscas sobrepostas.
function alterarCarregamento(valor) {
    carregando = valor;
    htmlBuscaServidor.disabled = valor;
    htmlFiltroStatus.disabled = valor;
    htmlAtualizar.disabled = valor;
    htmlBaixarRelatorio.disabled = valor;
    htmlCarregarMais.disabled = valor;
}

async function baixarRelatorio() {
    const idUsuario = sessionStorage.getItem("ID_USUARIO");
    if (!idUsuario) {
        window.location.href = "./login.html";
        return;
    }

    const conteudoBotao = htmlBaixarRelatorio.innerHTML;
    const mensagemOriginal = htmlMensagem.textContent;
    htmlBaixarRelatorio.disabled = true;
    htmlBaixarRelatorio.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Baixando…';
    htmlMensagem.textContent = "Baixando relatório…";

    try {
        const resposta = await fetch(`/alertas/relatorio?idUsuario=${encodeURIComponent(idUsuario)}`, {
            credentials: "same-origin",
            cache: "no-store"
        });
        const tipoConteudo = resposta.headers.get("Content-Type") || "";

        if (!resposta.ok) {
            const dados = await resposta.json().catch(function () { return {}; });
            throw new Error(dados.erro || "Não foi possível baixar o relatório.");
        }
        if (!tipoConteudo.includes("application/pdf")) {
            throw new Error("O servidor não retornou um PDF.");
        }

        const url = URL.createObjectURL(await resposta.blob());
        const link = document.createElement("a");
        link.href = url;
        link.download = obterNomeArquivo(resposta.headers.get("Content-Disposition")) || "relatorio.pdf";
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        htmlMensagem.textContent = "Download do relatório iniciado.";
    } catch (erro) {
        htmlMensagem.textContent = mensagemOriginal;
        abrirModalErroDownload();
    } finally {
        htmlBaixarRelatorio.disabled = false;
        htmlBaixarRelatorio.innerHTML = conteudoBotao;
    }
}

function abrirModalErroDownload() {
    htmlModalErroDownload.hidden = false;
    htmlModalErroDownload.classList.add("ativo");
    htmlFecharModalErro.focus();
}

function fecharModalErroDownload() {
    htmlModalErroDownload.classList.remove("ativo");
    htmlModalErroDownload.hidden = true;
    htmlBaixarRelatorio.focus();
}

function obterNomeArquivo(disposicao) {
    if (!disposicao) return "";
    const nomeUtf8 = disposicao.match(/filename\*=UTF-8''([^;]+)/i);
    if (nomeUtf8) {
        try {
            return decodeURIComponent(nomeUtf8[1].trim().replace(/^"|"$/g, ""));
        } catch (erro) {
            return nomeUtf8[1].trim().replace(/^"|"$/g, "");
        }
    }
    const nomeSimples = disposicao.match(/filename="([^"]+)"/i);
    return nomeSimples ? nomeSimples[1] : "";
}

// Monta as linhas, como os itens de ambientes e nodes na dashboard do operador.
function exibirAlertas(alertas) {
    const nomesStatus = {
        aberto: "Em aberto",
        em_andamento: "Em aberto",
        resolvido: "Fechado",
        fechado: "Fechado"
    };
    let linhas = "";

    alertas.forEach(alerta => {
        let classeStatus = "badge-status";
        if (alerta.status === "aberto") classeStatus = "badge-status-alert";
        if (alerta.status === "em_andamento") classeStatus = "badge-status-alert";
        const nomeStatus = nomesStatus[alerta.status] || "Não informado";
        const atendimento = alerta.situacao_atendimento || "nao_visto";

        linhas += `
            <tr>
                <td><strong>${escaparHtml(alerta.servidor)}</strong></td>
                <td>${escaparHtml(alerta.componente)}</td>
                <td title="${escaparHtml(alerta.descricao)}">${escaparHtml(alerta.titulo || alerta.descricao)}</td>
                <td>${escaparHtml(formatarData(alerta.data_hora))}</td>
                <td><span class="${classeStatus}">${nomeStatus}</span></td>
                <td>
                    <div class="atendimento-controles"><select id="atendimento-${Number(alerta.id_alerta)}" class="filter-select" aria-label="Atendimento do alerta ${Number(alerta.id_alerta)}">
                        <option value="nao_visto" ${atendimento === "nao_visto" ? "selected" : ""}>Não visto</option>
                        <option value="ciente" ${atendimento === "ciente" ? "selected" : ""}>Ciente</option>
                        <option value="em_analise" ${atendimento === "em_analise" ? "selected" : ""}>Em análise</option>
                    </select>
                    <button type="button" class="atendimento-salvar" onclick="salvarAtendimento(${Number(alerta.id_alerta)}, this)">Salvar</button></div>
                    <span id="resultado-atendimento-${Number(alerta.id_alerta)}" role="status" aria-live="polite"></span>
                </td>
            </tr>
        `;
    });

    htmlAlertas.innerHTML += linhas;
}

async function salvarAtendimento(idAlerta, botao) {
    const campo = document.getElementById("atendimento-" + idAlerta);
    const resultado = document.getElementById("resultado-atendimento-" + idAlerta);
    const idUsuario = sessionStorage.getItem("ID_USUARIO");
    if (!idUsuario) {
        window.location.href = "./login.html";
        return;
    }
    campo.disabled = true;
    botao.disabled = true;
    resultado.textContent = "Salvando…";
    botao.textContent = "Salvando…";
    try {
        const resposta = await fetch(`/alertas/${idAlerta}/atendimento`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({ idUsuario: idUsuario, situacao: campo.value })
        });
        const dados = await resposta.json();
        if (!resposta.ok) throw new Error(dados.erro || "Não foi possível salvar.");
        resultado.textContent = "Salvo.";
    } catch (erro) {
        resultado.textContent = "Não salvo. " + erro.message;
    } finally {
        campo.disabled = false;
        botao.disabled = false;
        botao.textContent = "Salvar";
    }
}

function formatarData(valor) {
    if (!valor) return "—";
    // O banco entrega AAAA-MM-DD HH:mm:ss. Mantém o horário gravado.
    const partes = valor.split(" ");
    if (partes.length !== 2) return "—";
    const data = partes[0].split("-");
    return `${data[2]}/${data[1]}/${data[0]} - ${partes[1].substring(0, 5)}`;
}

// Ao usar template strings, escapa o texto do banco antes de inserir no HTML.
function escaparHtml(valor) {
    if (valor === null || valor === undefined || valor === "") return "—";
    return String(valor)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function encerrarSessao() {
    sessionStorage.clear();
    window.location.href = "./login.html";
}

carregarAlertas(1);
