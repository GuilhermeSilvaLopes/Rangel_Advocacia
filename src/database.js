const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const CryptoService = require('./cryptoService');

const dbDir = path.join(__dirname, '..', 'EscritorioRangel', 'database');
const dbPath = path.join(dbDir, 'advocacia_rangel.db');
const db = new DatabaseSync(dbPath);

function inicializarBanco() {
    const schema = fs.readFileSync(path.join(dbDir, 'schema.sql'), 'utf8');
    const seed = fs.readFileSync(path.join(dbDir, 'seed.sql'), 'utf8');

    db.exec(schema);
    db.exec(seed);

    const qtdMsgs = db.prepare('SELECT COUNT(*) AS total FROM Mensagem').get().total;
    if (qtdMsgs === 0) {
        const msgInicial = CryptoService.cifrarTexto(
            'Olá! Bem-vindo ao canal seguro da Rangel Advocacia. Seu processo já está vinculado.'
        );
        db.prepare('INSERT INTO Mensagem (conteudo_cifrado, idConversa_Chat, idRemetente) VALUES (?, 1, 2)')
          .run(msgInicial);
    }
}

inicializarBanco();

module.exports = db;
