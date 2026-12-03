const express = require('express');
const path = require('path');
const fs = require('fs');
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

app.post('/api/cadastro', (req, res) => {
    const { perfil, nome, email, cpf, oab, telefone, senha } = req.body;
    const senhaHash = CryptoService.gerarHashSenha(senha);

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

        res.status(201).json({
            mensagem: 'Cadastro realizado com sucesso!',
            usuario: { id_usuario: idUsuario, nome, perfil }
        });
    } catch (erro) {
        try { db.exec('ROLLBACK'); } catch {}
        console.error('Erro no cadastro:', erro);
        if (erro.message.includes('UNIQUE')) {
            return res.status(400).json({ erro: 'E-mail, CPF ou OAB já cadastrado no sistema.' });
        }
        res.status(500).json({ erro: 'Erro ao salvar no banco: ' + erro.message });
    }
});

app.post('/api/login', (req, res) => {
    const { perfil, identificador, senha } = req.body;
    const senhaHash = CryptoService.gerarHashSenha(senha);

    let usuario;
    if (perfil === 'CLIENTE') {
        usuario = db.prepare(`
            SELECT u.id_usuario, u.perfil, c.nome_completo AS nome, c.id_cliente
            FROM Usuario u
            JOIN Cliente c ON c.idUsuario = u.id_usuario
            WHERE u.perfil = 'CLIENTE' AND c.cpf = ? AND u.senha_hash = ? AND u.ativo = 1
        `).get(identificador, senhaHash);
    } else {
        usuario = db.prepare(`
            SELECT u.id_usuario, u.perfil, a.nome_completo AS nome, a.id_advogado
            FROM Usuario u
            JOIN Advogado a ON a.idUsuario = u.id_usuario
            WHERE u.perfil = 'ADVOGADO' AND (u.email = ? OR a.oab = ?) AND u.senha_hash = ? AND u.ativo = 1
        `).get(identificador, identificador, senhaHash);
    }

    if (!usuario) {
        return res.status(401).json({ erro: 'Credenciais inválidas. Verifique CPF/E-mail e senha.' });
    }

    res.json({ usuario });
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
