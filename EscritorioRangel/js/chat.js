class ChatManager {
    constructor() {
        this.sessao = JSON.parse(sessionStorage.getItem('sessaoRangel'));
        if (!this.sessao) {
            window.location.href = 'login.html';
            return;
        }

        this.idProcesso = null;
        this.idConversa = null;

        this.areaMensagens = document.getElementById('areaMensagens');
        this.formMensagem = document.getElementById('formMensagem');
        this.inputMensagem = document.getElementById('inputMensagem');
        this.formAnexo = document.getElementById('formAnexo');
        this.listaAnexos = document.getElementById('listaAnexos');

        document.getElementById('usuarioLogadoInfo').textContent =
            `${this.sessao.nome} (${this.sessao.perfil})`;

        document.getElementById('btnSair').addEventListener('click', () => {
            sessionStorage.removeItem('sessaoRangel');
            window.location.href = 'login.html';
        });

        this.formMensagem.addEventListener('submit', (e) => this.enviarMensagem(e));
        this.formAnexo.addEventListener('submit', (e) => this.enviarAnexo(e));

        this.carregarPainel();
    }

    async carregarPainel() {
        const resposta = await fetch(`/api/meu-painel/${this.sessao.id_usuario}`);
        const dados = await resposta.json();

        this.idProcesso = dados.processo.id_processo;
        this.idConversa = dados.id_conversa;

        document.getElementById('tituloProcesso').textContent =
            `Processo nº ${dados.processo.numero_acao} — ${dados.processo.area_nome}`;
        document.getElementById('detalhesProcesso').textContent =
            `Cliente: ${dados.processo.cliente_nome} | Responsável: ${dados.processo.advogado_nome} | ${dados.processo.tribunal_vara}`;

        this.renderizarMensagens(dados.mensagens);
        this.renderizarAnexos(dados.anexos);
    }

    renderizarMensagens(mensagens) {
        this.areaMensagens.innerHTML = '';
        mensagens.forEach((msg) => {
            const souEu = msg.idRemetente === this.sessao.id_usuario;
            const div = document.createElement('div');
            div.className = `msg-bubble ${souEu ? 'msg-enviada' : 'msg-recebida'}`;
            div.innerHTML = `
                <div>${msg.texto}</div>
                <div class="msg-meta">${msg.nome_remetente} • ${msg.enviado_em}</div>
            `;
            this.areaMensagens.appendChild(div);
        });
        this.areaMensagens.scrollTop = this.areaMensagens.scrollHeight;
    }

    renderizarAnexos(anexos) {
        this.listaAnexos.innerHTML = '';
        if (anexos.length === 0) {
            this.listaAnexos.innerHTML = '<p class="text-muted">Nenhum arquivo anexado ainda.</p>';
            return;
        }

        anexos.forEach((anexo) => {
            const item = document.createElement('div');
            item.className = 'anexo-item';
            item.innerHTML = `
                <div>
                    <strong>${anexo.nome_original}</strong>
                    <div class="text-muted small">Categoria: ${anexo.categoria} | Formato: ${anexo.extensao} | ${anexo.data_upload}</div>
                </div>
                <a href="${anexo.caminho_cifrado}" target="_blank" class="btn btn-sm btn-outline-primary">Abrir</a>
            `;
            this.listaAnexos.appendChild(item);
        });
    }

    async enviarMensagem(event) {
        event.preventDefault();
        const texto = this.inputMensagem.value.trim();
        if (!texto) return;

        await fetch('/api/mensagens', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                id_conversa: this.idConversa,
                id_remetente: this.sessao.id_usuario,
                texto
            })
        });

        this.inputMensagem.value = '';
        this.carregarPainel();
    }

    async enviarAnexo(event) {
        event.preventDefault();
        const inputArquivo = document.getElementById('arquivoAnexo');
        const categoria = document.getElementById('categoriaAnexo').value;

        if (!inputArquivo.files.length) return;

        const formData = new FormData();
        formData.append('arquivo', inputArquivo.files[0]);
        formData.append('id_processo', this.idProcesso);
        formData.append('id_conversa', this.idConversa);
        formData.append('id_remetente', this.sessao.id_usuario);
        formData.append('categoria', categoria);

        await fetch('/api/anexos', {
            method: 'POST',
            body: formData
        });

        this.formAnexo.reset();
        this.carregarPainel();
    }
}

document.addEventListener('DOMContentLoaded', () => new ChatManager());
