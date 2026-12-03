const crypto = require('crypto');

const CHAVE_AES = crypto.createHash('sha256').update('RangelAdvocaciaChaveSecreta2026').digest();

class CryptoService {
    static gerarHashSenha(senha) {
        return crypto.createHash('sha256').update(senha).digest('hex');
    }

    static cifrarTexto(texto) {
        const iv = crypto.randomBytes(16);
        const cipher = crypto.createCipheriv('aes-256-cbc', CHAVE_AES, iv);
        let cifrado = cipher.update(texto, 'utf8', 'hex');
        cifrado += cipher.final('hex');
        return `${iv.toString('hex')}:${cifrado}`;
    }

    static decifrarTexto(textoCifrado) {
        try {
            const [ivHex, dadosHex] = textoCifrado.split(':');
            const iv = Buffer.from(ivHex, 'hex');
            const decipher = crypto.createDecipheriv('aes-256-cbc', CHAVE_AES, iv);
            let decifrado = decipher.update(dadosHex, 'hex', 'utf8');
            decifrado += decipher.final('utf8');
            return decifrado;
        } catch {
            return textoCifrado;
        }
    }
}

module.exports = CryptoService;
