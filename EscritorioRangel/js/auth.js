class AuthManager {
    constructor() {
        this.formLogin = document.getElementById('formLogin');
        this.selectPerfil = document.getElementById('perfil');
        this.inputIdentificador = document.getElementById('identificador');
        this.labelIdentificador = document.getElementById('labelIdentificador');
        this.inputSenha = document.getElementById('senha');
        this.alertaErro = document.getElementById('alertaErro');

        this.formCadastro = document.getElementById('formCadastro');
        this.selectCadPerfil = document.getElementById('cadPerfil');
        this.grupoCadCpf = document.getElementById('grupoCadCpf');
        this.grupoCadOab = document.getElementById('grupoCadOab');
        this.inputCadCpf = document.getElementById('cadCpf');
        this.inputCadOab = document.getElementById('cadOab');
        this.inputCadTelefone = document.getElementById('cadTelefone');
        this.alertaCadastro = document.getElementById('alertaCadastro');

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
        this.formCadastro.addEventListener('submit', (e) => this.realizarCadastro(e));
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
        return valor
            .replace(/\D/g, '')
            .slice(0, 11)
            .replace(/^(\d{2})(\d)/g, '($1) $2')
            .replace(/(\d{5})(\d)/, '$1-$2');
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

    async realizarCadastro(event) {
        event.preventDefault();
        this.alertaCadastro.classList.add('d-none');

        const payload = {
            perfil: this.selectCadPerfil.value,
            nome: document.getElementById('cadNome').value.trim(),
            email: document.getElementById('cadEmail').value.trim(),
            cpf: this.inputCadCpf.value.trim(),
            oab: this.inputCadOab.value.trim(),
            telefone: this.inputCadTelefone.value.trim(),
            senha: document.getElementById('cadSenha').value
        };

        const resposta = await fetch('/api/cadastro', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const dados = await resposta.json();
        if (!resposta.ok) {
            this.alertaCadastro.className = 'alert alert-danger py-2';
            this.alertaCadastro.textContent = dados.erro;
            return;
        }

        this.alertaCadastro.className = 'alert alert-success py-2';
        this.alertaCadastro.textContent = 'Cadastro salvo no banco! Redirecionando...';

        sessionStorage.setItem('sessaoRangel', JSON.stringify(dados.usuario));
        setTimeout(() => {
            window.location.href = 'chat.html';
        }, 1000);
    }
}

document.addEventListener('DOMContentLoaded', () => new AuthManager());
