class AuthManager {
    constructor() {
        this.formLogin = document.getElementById('formLogin');
        this.selectPerfil = document.getElementById('perfil');
        this.inputIdentificador = document.getElementById('identificador');
        this.labelIdentificador = document.getElementById('labelIdentificador');
        this.inputSenha = document.getElementById('senha');
        this.alertaErro = document.getElementById('alertaErro');

        this.formCadastro = document.getElementById('formCadastro');
        this.formConfirmarCadastro = document.getElementById('formConfirmarCadastro');
        this.selectCadPerfil = document.getElementById('cadPerfil');
        this.grupoCadCpf = document.getElementById('grupoCadCpf');
        this.grupoCadOab = document.getElementById('grupoCadOab');
        this.inputCadCpf = document.getElementById('cadCpf');
        this.inputCadOab = document.getElementById('cadOab');
        this.inputCadTelefone = document.getElementById('cadTelefone');
        this.inputCadEmail = document.getElementById('cadEmail');
        this.inputCadCodigo = document.getElementById('cadCodigo');
        this.alertaCadastro = document.getElementById('alertaCadastro');
        this.btnEnviarCadastro = document.getElementById('btnEnviarCadastro');
        this.btnConfirmarCadastro = document.getElementById('btnConfirmarCadastro');
        this.btnVoltarCadastro = document.getElementById('btnVoltarCadastro');

        this.formSolicitarCodigo = document.getElementById('formSolicitarCodigo');
        this.formRedefinirSenha = document.getElementById('formRedefinirSenha');
        this.inputRecEmail = document.getElementById('recEmail');
        this.inputRecCodigo = document.getElementById('recCodigo');
        this.inputRecNovaSenha = document.getElementById('recNovaSenha');
        this.alertaRecuperacao = document.getElementById('alertaRecuperacao');
        this.btnEnviarCodigo = document.getElementById('btnEnviarCodigo');
        this.btnReenviarCodigo = document.getElementById('btnReenviarCodigo');

        this.inicializarEventos();
    }

    inicializarEventos() {
        this.selectPerfil.addEventListener('change', () => this.atualizarCampoLogin());
        this.inputIdentificador.addEventListener('input', (e) => {
            if (this.selectPerfil.value === 'CLIENTE') {
                e.target.value = this.mascaraCpf(e.target.value);
            }
        });
        this.formLogin.addEventListener('submit', (e) => this.realizarLogin(e));

        this.selectCadPerfil.addEventListener('change', () => this.alternarCamposCadastro());
        this.inputCadCpf.addEventListener('input', (e) => {
            e.target.value = this.mascaraCpf(e.target.value);
        });
        this.inputCadTelefone.addEventListener('input', (e) => {
            e.target.value = this.mascaraTelefone(e.target.value);
        });
        this.formCadastro.addEventListener('submit', (e) => this.enviarCodigoCadastro(e));
        this.formConfirmarCadastro.addEventListener('submit', (e) => this.confirmarCadastro(e));
        this.btnVoltarCadastro.addEventListener('click', () => {
            this.alertaCadastro.classList.add('d-none');
            this.formConfirmarCadastro.classList.add('d-none');
            this.formCadastro.classList.remove('d-none');
        });

        this.formSolicitarCodigo.addEventListener('submit', (e) => this.solicitarCodigoRecuperacao(e));
        this.formRedefinirSenha.addEventListener('submit', (e) => this.redefinirSenha(e));
        this.btnReenviarCodigo.addEventListener('click', () => {
            this.alertaRecuperacao.classList.add('d-none');
            this.formRedefinirSenha.classList.add('d-none');
            this.formSolicitarCodigo.classList.remove('d-none');
        });
    }

    mascaraCpf(valor) {
        return valor
            .replace(/\D/g, '')
            .slice(0, 11)
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    }

    mascaraTelefone(valor) {
        const nums = valor.replace(/\D/g, '').slice(0, 11);
        if (nums.length <= 10) {
            return nums
                .replace(/^(\d{2})(\d)/g, '($1) $2')
                .replace(/(\d{4})(\d)/, '$1-$2');
        }
        return nums
            .replace(/^(\d{2})(\d)/g, '($1) $2')
            .replace(/(\d{5})(\d)/, '$1-$2');
    }

    validarCpfReal(cpf) {
        const limpo = cpf.replace(/\D/g, '');
        if (limpo.length !== 11 || /^(\d)\1{10}$/.test(limpo)) return false;

        let soma = 0;
        for (let i = 0; i < 9; i++) {
            soma += parseInt(limpo.charAt(i)) * (10 - i);
        }
        let resto = (soma * 10) % 11;
        if (resto === 10 || resto === 11) resto = 0;
        if (resto !== parseInt(limpo.charAt(9))) return false;

        soma = 0;
        for (let i = 0; i < 10; i++) {
            soma += parseInt(limpo.charAt(i)) * (11 - i);
        }
        resto = (soma * 10) % 11;
        if (resto === 10 || resto === 11) resto = 0;
        return resto === parseInt(limpo.charAt(10));
    }

    validarEmailReal(email) {
        const regex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
        if (!regex.test(email)) return false;

        const dominiosBloqueados = ['teste.com', 'exemplo.com', 'example.com', 'mailinator.com', 'tempmail.com'];
        const dominio = email.split('@')[1].toLowerCase();
        return !dominiosBloqueados.includes(dominio);
    }

    validarTelefoneReal(telefone) {
        const limpo = telefone.replace(/\D/g, '');
        if (limpo.length !== 10 && limpo.length !== 11) return false;
        if (/^(\d)\1+$/.test(limpo)) return false;

        const dddsValidos = [
            11,12,13,14,15,16,17,18,19,21,22,24,27,28,31,32,33,34,35,37,38,
            41,42,43,44,45,46,47,48,49,51,53,54,55,61,62,63,64,65,66,67,68,69,
            71,73,74,75,77,79,81,82,83,84,85,86,87,88,89,91,92,93,94,95,96,97,98,99
        ];
        const ddd = parseInt(limpo.substring(0, 2));
        if (!dddsValidos.includes(ddd)) return false;

        const numero = limpo.substring(2);
        if (/^(\d)\1+$/.test(numero)) return false;
        if (limpo.length === 11 && numero.charAt(0) !== '9') return false;

        return true;
    }

    atualizarCampoLogin() {
        this.inputIdentificador.value = '';
        this.alertaErro.classList.add('d-none');
        if (this.selectPerfil.value === 'CLIENTE') {
            this.labelIdentificador.textContent = 'CPF';
            this.inputIdentificador.placeholder = '000.000.000-00';
        } else {
            this.labelIdentificador.textContent = 'E-mail / OAB';
            this.inputIdentificador.placeholder = 'renato@rangeladvocacia.com.br';
        }
    }

    alternarCamposCadastro() {
        if (this.selectCadPerfil.value === 'CLIENTE') {
            this.grupoCadCpf.classList.remove('d-none');
            this.inputCadCpf.required = true;
            this.grupoCadOab.classList.add('d-none');
            this.inputCadOab.required = false;
        } else {
            this.grupoCadCpf.classList.add('d-none');
            this.inputCadCpf.required = false;
            this.grupoCadOab.classList.remove('d-none');
            this.inputCadOab.required = true;
        }
    }

    exibirErroCadastro(mensagem) {
        this.alertaCadastro.className = 'alert alert-danger py-2';
        this.alertaCadastro.textContent = mensagem;
    }

    async realizarLogin(event) {
        event.preventDefault();
        this.alertaErro.classList.add('d-none');

        const resposta = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                perfil: this.selectPerfil.value,
                identificador: this.inputIdentificador.value.trim(),
                senha: this.inputSenha.value
            })
        });

        const dados = await resposta.json();
        if (!resposta.ok) {
            this.alertaErro.textContent = dados.erro;
            this.alertaErro.classList.remove('d-none');
            return;
        }

        sessionStorage.setItem('sessaoRangel', JSON.stringify(dados.usuario));
        window.location.href = 'chat.html';
    }

    async enviarCodigoCadastro(event) {
        event.preventDefault();
        this.alertaCadastro.classList.add('d-none');

        const perfil = this.selectCadPerfil.value;
        const nome = document.getElementById('cadNome').value.trim();
        const email = this.inputCadEmail.value.trim();
        const cpf = this.inputCadCpf.value.trim();
        const oab = this.inputCadOab.value.trim();
        const telefone = this.inputCadTelefone.value.trim();
        const senha = document.getElementById('cadSenha').value;

        if (nome.split(/\s+/).length < 2) {
            return this.exibirErroCadastro('Informe seu nome completo (nome e sobrenome).');
        }

        if (!this.validarEmailReal(email)) {
            return this.exibirErroCadastro('Informe um endereço de e-mail real e válido.');
        }

        if (perfil === 'CLIENTE' && !this.validarCpfReal(cpf)) {
            return this.exibirErroCadastro('CPF inválido. Verifique os dígitos informados.');
        }

        if (!this.validarTelefoneReal(telefone)) {
            return this.exibirErroCadastro('Telefone inválido. Informe um DDD e número real.');
        }

        this.btnEnviarCadastro.disabled = true;
        this.btnEnviarCadastro.textContent = 'ENVIANDO CÓDIGO...';

        try {
            const payload = { perfil, nome, email, cpf, oab, telefone, senha };

            const resposta = await fetch('/api/enviar-codigo-cadastro', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const dados = await resposta.json();
            if (!resposta.ok) {
                return this.exibirErroCadastro(dados.erro);
            }

            this.alertaCadastro.className = 'alert alert-success py-2';
            this.alertaCadastro.textContent = dados.mensagem;
            this.formCadastro.classList.add('d-none');
            this.formConfirmarCadastro.classList.remove('d-none');
            this.inputCadCodigo.value = '';
            this.inputCadCodigo.focus();
        } catch (erro) {
            this.exibirErroCadastro('Falha de conexão ao enviar o código. Tente novamente.');
        } finally {
            this.btnEnviarCadastro.disabled = false;
            this.btnEnviarCadastro.textContent = 'CONTINUAR E VERIFICAR E-MAIL';
        }
    }

    async confirmarCadastro(event) {
        event.preventDefault();
        this.alertaCadastro.classList.add('d-none');

        const email = this.inputCadEmail.value.trim();
        const codigo = this.inputCadCodigo.value.trim();

        if (codigo.length !== 6) {
            return this.exibirErroCadastro('Digite os 6 dígitos do código enviado para o seu e-mail.');
        }

        this.btnConfirmarCadastro.disabled = true;
        this.btnConfirmarCadastro.textContent = 'CONFIRMANDO...';

        try {
            const resposta = await fetch('/api/confirmar-cadastro', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, codigo })
            });

            const dados = await resposta.json();
            if (!resposta.ok) {
                return this.exibirErroCadastro(dados.erro);
            }

            this.alertaCadastro.className = 'alert alert-success py-2';
            this.alertaCadastro.textContent = 'E-mail confirmado e cadastro concluído! Redirecionando...';

            sessionStorage.setItem('sessaoRangel', JSON.stringify(dados.usuario));
            setTimeout(() => {
                window.location.href = 'chat.html';
            }, 1200);
        } catch (erro) {
            this.exibirErroCadastro('Erro ao confirmar cadastro. Tente novamente.');
        } finally {
            this.btnConfirmarCadastro.disabled = false;
            this.btnConfirmarCadastro.textContent = 'CONFIRMAR E CONCLUIR CADASTRO';
        }
    }

    async solicitarCodigoRecuperacao(event) {
        event.preventDefault();
        this.alertaRecuperacao.classList.add('d-none');
        this.btnEnviarCodigo.disabled = true;
        this.btnEnviarCodigo.textContent = 'ENVIANDO E-MAIL...';

        try {
            const resposta = await fetch('/api/esqueci-senha', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: this.inputRecEmail.value.trim() })
            });

            const dados = await resposta.json();
            if (!resposta.ok) {
                this.alertaRecuperacao.className = 'alert alert-danger py-2';
                this.alertaRecuperacao.textContent = dados.erro;
                return;
            }

            this.alertaRecuperacao.className = 'alert alert-success py-2';
            this.alertaRecuperacao.textContent = dados.mensagem;
            this.formSolicitarCodigo.classList.add('d-none');
            this.formRedefinirSenha.classList.remove('d-none');
        } finally {
            this.btnEnviarCodigo.disabled = false;
            this.btnEnviarCodigo.textContent = 'ENVIAR CÓDIGO POR E-MAIL';
        }
    }

    async redefinirSenha(event) {
        event.preventDefault();
        this.alertaRecuperacao.classList.add('d-none');

        const resposta = await fetch('/api/redefinir-senha', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: this.inputRecEmail.value.trim(),
                codigo: this.inputRecCodigo.value.trim(),
                novaSenha: this.inputRecNovaSenha.value
            })
        });

        const dados = await resposta.json();
        if (!resposta.ok) {
            this.alertaRecuperacao.className = 'alert alert-danger py-2';
            this.alertaRecuperacao.textContent = dados.erro;
            return;
        }

        this.alertaRecuperacao.className = 'alert alert-success py-2';
        this.alertaRecuperacao.textContent = dados.mensagem;

        setTimeout(() => {
            const modal = bootstrap.Modal.getInstance(document.getElementById('modalRecuperarSenha'));
            if (modal) modal.hide();
            this.formRedefinirSenha.reset();
            this.formSolicitarCodigo.reset();
            this.formRedefinirSenha.classList.add('d-none');
            this.formSolicitarCodigo.classList.remove('d-none');
            this.alertaRecuperacao.classList.add('d-none');
        }, 1800);
    }
}

document.addEventListener('DOMContentLoaded', () => new AuthManager());
