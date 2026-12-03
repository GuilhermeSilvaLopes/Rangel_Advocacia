const express = require('express');
const path = require('path');
const fs = require('fs');
const dns = require('dns').promises;
const crypto = require('crypto');
const multer = require('multer');
const db = require('./src/database');
const CryptoService = require('./src/cryptoService');

const app = express();
const PORT = process.env.PORT || 3000;

const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/\s+/g, '_')}`)
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

app.use(express.json());
app.use(express.static(path.join(__dirname, 'EscritorioRangel')));
app.use('/uploads', express.static(uploadDir));

const codigosRecuperacao = new Map();
const cadastrosPendentes = new Map();

function validarCpfReal(cpf) {
    const limpo = (cpf || '').replace(/\D/g, '');
    if (limpo.length !== 11 || /^(\d)\1{10}$/.test(limpo)) return false;

    let soma = 0;
    for (let i = 0; i < 9; i++) soma += parseInt(limpo.charAt(i)) * (10 - i);
    let resto = (soma * 10) % 11;
    if (resto === 10 || resto === 11) resto = 0;
    if (resto !== parseInt(limpo.charAt(9))) return false;

    soma = 0;
    for (let i = 0; i < 10; i++) soma += parseInt(limpo.charAt(i)) * (11 - i);
    resto = (soma * 10) % 11;
    if (resto === 10 || resto === 11) resto = 0;
    return resto === parseInt(limpo.charAt(10));
}

function validarTelefoneReal(telefone) {
    const limpo = (telefone || '').replace(/\D/g, '');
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

async function validarEmailReal(email) {
    const regex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!regex.test(email)) return false;

    const dominio = email.split('@')[1].toLowerCase();
    const bloqueados = ['teste.com', 'exemplo.com', 'example.com', 'mailinator.com', 'tempmail.com'];
    if (bloqueados.includes(dominio)) return false;

    try {
        const registrosMx = await dns.resolveMx(dominio);
        return Array.isArray(registrosMx) && registrosMx.length > 0;
    } catch {
        return false;
    }
}

app.post('/api/enviar-codigo-cadastro', async (req, res) => {
    const { perfil, nome, email, cpf, oab, telefone, senha } = req.body;
    const emailLimpo = (email || '').trim().toLowerCase();
    const cpfLimpo = (cpf || '').trim();
    const oabLimpa = (oab || '').trim().toUpperCase();
    const telefoneLimpo = (telefone || '').trim();
    const nomeLimpo = (nome || '').trim();

    try {
        if (nomeLimpo.split(/\s+/).length < 2) {
            return res.status(400).json({ erro: 'Informe nome e sobrenome completos.' });
        }

        const emailValido = await validarEmailReal(emailLimpo);
        if (!emailValido) {
            return res.status(400).json({ erro: 'E-mail inválido ou domínio inexistente.' });
        }

        if (!validarTelefoneReal(telefoneLimpo)) {
            return res.status(400).json({ erro: 'Número de telefone ou DDD inválido.' });
        }

        if (perfil === 'CLIENTE' && !validarCpfReal(cpfLimpo)) {
            return res.status(400).json({ erro: 'CPF inválido. Dígitos verificadores não conferem.' });
        }

        if (!senha || senha.length < 4) {
            return res.status(400).json({ erro: 'A senha deve ter pelo menos 4 caracteres.' });
        }

        const emailExiste = db.prepare('SELECT id_usuario FROM Usuario WHERE LOWER(email) = ?').get(emailLimpo);
        if (emailExiste) {
            return res.status(400).json({ erro: 'Este e-mail já está cadastrado no sistema.' });
        }

        if (perfil === 'CLIENTE') {
            const cpfExiste = db.prepare('SELECT id_cliente FROM Cliente WHERE cpf = ?').get(cpfLimpo);
            if (cpfExiste) {
                return res.status(400).json({ erro: 'Este CPF já está cadastrado no sistema.' });
            }

            const telExiste = db.prepare('SELECT id_cliente FROM Cliente WHERE telefone = ?').get(telefoneLimpo);
            if (telExiste) {
                return res.status(400).json({ erro: 'Este telefone já está cadastrado no sistema.' });
            }
        } else {
            const oabExiste = db.prepare('SELECT id_advogado FROM Advogado WHERE UPPER(oab) = ?').get(oabLimpa);
            if (oabExiste) {
                return res.status(400).json({ erro: 'Este número de OAB já está cadastrado no sistema.' });
            }
        }

        if (!process.env.BREVO_API_KEY || !process.env.EMAIL_USER) {
            return res.status(500).json({ erro: 'Serviço de e-mail não configurado no servidor.' });
        }

        const codigo = crypto.randomInt(100000, 999999).toString();
        const senhaHash = CryptoService.gerarHashSenha(senha);

        cadastrosPendentes.set(emailLimpo, {
            codigo,
            expiraEm: Date.now() + 15 * 60 * 1000,
            dados: {
                perfil,
                nome: nomeLimpo,
                email: emailLimpo,
                cpf: cpfLimpo,
                oab: oabLimpa,
                telefone: telefoneLimpo,
                senhaHash
            }
        });

        const respostaEmail = await fetch('https://api.brevo.com/v3/smtp/email', {
            method: 'POST',
            headers: {
                'accept': 'application/json',
                'api-key': process.env.BREVO_API_KEY,
                'content-type': 'application/json'
            },
            body: JSON.stringify({
                sender: { name: 'Rangel Advocacia', email: process.env.EMAIL_USER },
                to: [{ email: emailLimpo }],
                subject: 'Confirme seu Cadastro - Rangel Advocacia',
                htmlContent: `
                    <div style="font-family: Georgia, serif; max-width: 520px; margin: auto; border: 1px solid #C5A059; border-radius: 8px; overflow: hidden;">
                        <div style="background-color: #021A32; color: #C5A059; padding: 20px; text-align: center;">
                            <h2 style="margin: 0;">Rangel Advocacia</h2>
                            <p style="margin: 5px 0 0; color: #F4F4F4; font-size: 14px;">Confirmação de Novo Cadastro</p>
                        </div>
                        <div style="padding: 25px; font-family: Arial, sans-serif; color: #222; line-height: 1.6;">
                            <p>Olá, <strong>${nomeLimpo}</strong>,</p>
                            <p>Para concluir a criação da sua conta na Área Restrita, informe o código de verificação abaixo:</p>
                            <div style="background-color: #F4F4F4; border-left: 4px solid #C5A059; padding: 14px; text-align: center; font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #021A32; margin: 20px 0;">
                                ${codigo}
                            </div>
                            <p style="font-size: 13px; color: #555;">Este código expira em <strong>15 minutos</strong>.</p>
                        </div>
                    </div>
                `
            })
        });

        if (!respostaEmail.ok) {
            const detalhe = await respostaEmail.text();
            console.error('Erro API Brevo no cadastro:', detalhe);
            return res.status(500).json({ erro: 'Não foi possível enviar o e-mail de confirmação.' });
        }

        res.json({ mensagem: 'Código de confirmação enviado para o seu e-mail!' });
    } catch (erro) {
        console.error('Erro ao iniciar cadastro:', erro);
        res.status(500).json({ erro: 'Erro interno ao processar cadastro.' });
    }
});

app.post('/api/confirmar-cadastro', (req, res) => {
    const emailLimpo = (req.body.email || '').trim().toLowerCase();
    const codigoInformado = (req.body.codigo || '').trim();

    const pendente = cadastrosPendentes.get(emailLimpo);
    if (!pendente) {
        return res.status(400).json({ erro: 'Nenhuma solicitação de cadastro pendente para este e-mail.' });
    }

    if (Date.now() > pendente.expiraEm) {
        cadastrosPendentes.delete(emailLimpo);
        return res.status(400).json({ erro: 'Código expirado. Preencha o cadastro novamente.' });
    }

    if (pendente.codigo !== codigoInformado) {
        return res.status(400).json({ erro: 'Código incorreto. Verifique o e-mail recebido.' });
    }

    const { perfil, nome, email, cpf, oab, telefone, senhaHash } = pendente.dados;

    try {
        db.exec('BEGIN');

        const infoUser = db.prepare(
            'INSERT INTO Usuario (perfil, email, senha_hash) VALUES (?, ?, ?)'
        ).run(perfil, email, senhaHash);

        const idUsuario = Number(infoUser.lastInsertRowid);

        if (perfil === 'CLIENTE') {
            const infoCliente = db.prepare(
                'INSERT INTO Cliente (cpf, telefone, nome_completo, idUsuario) VALUES (?, ?, ?, ?)'
            ).run(cpf, telefone, nome, idUsuario);

            const advPadrao = db.prepare('SELECT id_advogado FROM Advogado LIMIT 1').get();
            const areaPadrao = db.prepare('SELECT id_area FROM Area_Atuacao LIMIT 1').get();

            const numAcao = `07${Math.floor(10000 + Math.random() * 90000)}-12.2026.8.07.0001`;
            const infoProc = db.prepare(
                'INSERT INTO Processo (tribunal_vara, numero_acao, idCliente, idArea_Atuacao, idAdvogado) VALUES (?, ?, ?, ?, ?)'
            ).run(
                'Vara Cível de Brasília - TJDFT',
                numAcao,
                Number(infoCliente.lastInsertRowid),
                areaPadrao ? areaPadrao.id_area : 1,
                advPadrao ? advPadrao.id_advogado : 1
            );

            db.prepare('INSERT INTO Conversa_Chat (idProcesso) VALUES (?)').run(Number(infoProc.lastInsertRowid));
        } else {
            db.prepare(
                'INSERT INTO Advogado (idUsuario, especialidade, nome_completo, oab) VALUES (?, ?, ?, ?)'
            ).run(idUsuario, 'Direito Geral', nome, oab);
        }

        db.exec('COMMIT');
        cadastrosPendentes.delete(emailLimpo);

        res.status(201).json({
            mensagem: 'E-mail confirmado e cadastro concluído com sucesso!',
            usuario: { id_usuario: idUsuario, nome, perfil }
        });
    } catch (erro) {
        try { db.exec('ROLLBACK'); } catch {}
        console.error('Erro ao confirmar cadastro:', erro);
        if (erro.message.includes('UNIQUE')) {
            return res.status(400).json({ erro: 'Estes dados já foram cadastrados no sistema.' });
        }
        res.status(500).json({ erro: 'Erro ao finalizar cadastro: ' + erro.message });
    }
});

app.post('/api/login', (req, res) => {
    const { perfil, identificador, senha } = req.body;
    const idLimpo = (identificador || '').trim();
    const senhaHash = CryptoService.gerarHashSenha(senha);

    let usuario;
    if (perfil === 'CLIENTE') {
        usuario = db.prepare(`
            SELECT u.id_usuario, u.perfil, c.nome_completo AS nome, c.id_cliente
            FROM Usuario u
            JOIN Cliente c ON c.idUsuario = u.id_usuario
            WHERE u.perfil = 'CLIENTE' AND c.cpf = ? AND u.senha_hash = ?
        `).get(idLimpo, senhaHash);
    } else {
        usuario = db.prepare(`
            SELECT u.id_usuario, u.perfil, a.nome_completo AS nome, a.id_advogado
            FROM Usuario u
            JOIN Advogado a ON a.idUsuario = u.id_usuario
            WHERE u.perfil = 'ADVOGADO' AND (LOWER(u.email) = LOWER(?) OR UPPER(a.oab) = UPPER(?)) AND u.senha_hash = ?
        `).get(idLimpo, idLimpo, senhaHash);
    }

    if (!usuario) {
        return res.status(401).json({ erro: 'Credenciais inválidas. Verifique o CPF e a senha.' });
    }

    res.json({ usuario });
});

app.post('/api/esqueci-senha', async (req, res) => {
    const emailLimpo = (req.body.email || '').trim().toLowerCase();

    if (!emailLimpo) {
        return res.status(400).json({ erro: 'Informe o e-mail cadastrado.' });
    }

    const usuario = db.prepare('SELECT id_usuario FROM Usuario WHERE LOWER(email) = ?').get(emailLimpo);
    if (!usuario) {
        return res.status(404).json({ erro: 'Nenhuma conta encontrada com este e-mail.' });
    }

    if (!process.env.BREVO_API_KEY || !process.env.EMAIL_USER) {
        return res.status(500).json({ erro: 'Serviço de e-mail não configurado no servidor (BREVO_API_KEY / EMAIL_USER).' });
    }

    const codigo = crypto.randomInt(100000, 999999).toString();
    codigosRecuperacao.set(emailLimpo, {
        codigo,
        expiraEm: Date.now() + 15 * 60 * 1000
    });

    try {
        const respostaEmail = await fetch('https://api.brevo.com/v3/smtp/email', {
            method: 'POST',
            headers: {
                'accept': 'application/json',
                'api-key': process.env.BREVO_API_KEY,
                'content-type': 'application/json'
            },
            body: JSON.stringify({
                sender: { name: 'Rangel Advocacia', email: process.env.EMAIL_USER },
                to: [{ email: emailLimpo }],
                subject: 'Código de Recuperação de Senha - Rangel Advocacia',
                htmlContent: `
                    <div style="font-family: Georgia, serif; max-width: 520px; margin: auto; border: 1px solid #C5A059; border-radius: 8px; overflow: hidden;">
                        <div style="background-color: #021A32; color: #C5A059; padding: 20px; text-align: center;">
                            <h2 style="margin: 0;">Rangel Advocacia</h2>
                            <p style="margin: 5px 0 0; color: #F4F4F4; font-size: 14px;">Recuperação de Acesso à Área Restrita</p>
                        </div>
                        <div style="padding: 25px; font-family: Arial, sans-serif; color: #222; line-height: 1.6;">
                            <p>Olá,</p>
                            <p>Recebemos uma solicitação para redefinir a senha da sua conta. Utilize o código abaixo para cadastrar uma nova senha:</p>
                            <div style="background-color: #F4F4F4; border-left: 4px solid #C5A059; padding: 14px; text-align: center; font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #021A32; margin: 20px 0;">
                                ${codigo}
                            </div>
                            <p style="font-size: 13px; color: #555;">Este código é válido por <strong>15 minutos</strong>. Caso você não tenha solicitado esta alteração, ignore este e-mail.</p>
                        </div>
                    </div>
                `
            })
        });

        if (!respostaEmail.ok) {
            const detalhe = await respostaEmail.text();
            console.error('Erro API Brevo:', detalhe);
            return res.status(500).json({ erro: 'Não foi possível enviar o e-mail pelo provedor.' });
        }

        res.json({ mensagem: 'Código de verificação enviado para o seu e-mail!' });
    } catch (erro) {
        console.error('Erro ao enviar e-mail de recuperação:', erro);
        res.status(500).json({ erro: 'Falha de conexão ao enviar o e-mail. Tente novamente.' });
    }
});

app.post('/api/redefinir-senha', (req, res) => {
    const emailLimpo = (req.body.email || '').trim().toLowerCase();
    const codigoInformado = (req.body.codigo || '').trim();
    const novaSenha = req.body.novaSenha || '';

    const registro = codigosRecuperacao.get(emailLimpo);
    if (!registro) {
        return res.status(400).json({ erro: 'Solicite um código de recuperação primeiro.' });
    }

    if (Date.now() > registro.expiraEm) {
        codigosRecuperacao.delete(emailLimpo);
        return res.status(400).json({ erro: 'Código expirado. Solicite um novo código.' });
    }

    if (registro.codigo !== codigoInformado) {
        return res.status(400).json({ erro: 'Código incorreto. Verifique o e-mail recebido.' });
    }

    if (novaSenha.length < 4) {
        return res.status(400).json({ erro: 'A nova senha deve ter pelo menos 4 caracteres.' });
    }

    const novaSenhaHash = CryptoService.gerarHashSenha(novaSenha);
    db.prepare('UPDATE Usuario SET senha_hash = ? WHERE LOWER(email) = ?').run(novaSenhaHash, emailLimpo);

    codigosRecuperacao.delete(emailLimpo);

    res.json({ mensagem: 'Senha redefinida com sucesso! Você já pode fazer login.' });
});

app.get('/api/meu-painel/:idUsuario', (req, res) => {
    const { idUsuario } = req.params;
    const user = db.prepare('SELECT id_usuario, perfil FROM Usuario WHERE id_usuario = ?').get(idUsuario);

    if (!user) return res.status(404).json({ erro: 'Usuário não encontrado.' });

    let processo;
    if (user.perfil === 'CLIENTE') {
        processo = db.prepare(`
            SELECT p.*, c.nome_completo AS cliente_nome, a.nome_completo AS advogado_nome, ar.nome AS area_nome
            FROM Processo p
            JOIN Cliente c ON p.idCliente = c.id_cliente
            JOIN Advogado a ON p.idAdvogado = a.id_advogado
            JOIN Area_Atuacao ar ON p.idArea_Atuacao = ar.id_area
            WHERE c.idUsuario = ?
            ORDER BY p.id_processo DESC LIMIT 1
        `).get(idUsuario);
    } else {
        processo = db.prepare(`
            SELECT p.*, c.nome_completo AS cliente_nome, a.nome_completo AS advogado_nome, ar.nome AS area_nome
            FROM Processo p
            JOIN Cliente c ON p.idCliente = c.id_cliente
            JOIN Advogado a ON p.idAdvogado = a.id_advogado
            JOIN Area_Atuacao ar ON p.idArea_Atuacao = ar.id_area
            ORDER BY p.id_processo DESC LIMIT 1
        `).get();
    }

    if (!processo) {
        return res.status(404).json({ erro: 'Nenhum processo vinculado a este usuário.' });
    }

    const conversa = db.prepare('SELECT id_conversa FROM Conversa_Chat WHERE idProcesso = ?').get(processo.id_processo);

    const mensagensRaw = db.prepare(`
        SELECT m.id_mensagem, m.conteudo_cifrado, m.enviado_em, m.idRemetente, u.perfil AS perfil_remetente,
               COALESCE(c.nome_completo, a.nome_completo) AS nome_remetente
        FROM Mensagem m
        JOIN Usuario u ON m.idRemetente = u.id_usuario
        LEFT JOIN Cliente c ON c.idUsuario = u.id_usuario
        LEFT JOIN Advogado a ON a.idUsuario = u.id_usuario
        WHERE m.idConversa_Chat = ?
        ORDER BY m.id_mensagem ASC
    `).all(conversa.id_conversa);

    const mensagens = mensagensRaw.map((m) => ({
        ...m,
        texto: CryptoService.decifrarTexto(m.conteudo_cifrado)
    }));

    const anexos = db.prepare('SELECT * FROM Anexo WHERE idProcesso = ? ORDER BY id_anexo DESC').all(processo.id_processo);

    res.json({ processo, id_conversa: conversa.id_conversa, mensagens, anexos });
});

app.post('/api/mensagens', (req, res) => {
    const { id_conversa, id_remetente, texto } = req.body;
    const cifrado = CryptoService.cifrarTexto(texto);

    db.prepare('INSERT INTO Mensagem (conteudo_cifrado, idConversa_Chat, idRemetente) VALUES (?, ?, ?)')
      .run(cifrado, id_conversa, id_remetente);

    res.status(201).json({ sucesso: true });
});

app.post('/api/anexos', upload.single('arquivo'), (req, res) => {
    const { id_processo, id_conversa, id_remetente, categoria } = req.body;
    const file = req.file;

    if (!file) return res.status(400).json({ erro: 'Nenhum arquivo enviado.' });

    const extensao = path.extname(file.originalname).replace('.', '').toUpperCase();
    const caminhoRelativo = `/uploads/${file.filename}`;

    db.prepare(`
        INSERT INTO Anexo (idProcesso, categoria, extensao, caminho_cifrado, nome_original)
        VALUES (?, ?, ?, ?, ?)
    `).run(id_processo, categoria, extensao, caminhoRelativo, file.originalname);

    const avisoChat = CryptoService.cifrarTexto(`📎 Novo arquivo anexado (${categoria}): ${file.originalname}`);
    db.prepare('INSERT INTO Mensagem (conteudo_cifrado, idConversa_Chat, idRemetente) VALUES (?, ?, ?)')
      .run(avisoChat, id_conversa, id_remetente);

    res.status(201).json({ sucesso: true });
});

app.listen(PORT, () => {
    console.log(`Servidor Advocacia Rangel rodando em http://localhost:${PORT}/login.html`);
});
