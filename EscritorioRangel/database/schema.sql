PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS Usuario (
    id_usuario INTEGER PRIMARY KEY AUTOINCREMENT,
    ativo INTEGER NOT NULL DEFAULT 1,
    perfil TEXT NOT NULL CHECK (perfil IN ('CLIENTE', 'ADVOGADO')),
    email TEXT NOT NULL UNIQUE,
    senha_hash TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS Cliente (
    id_cliente INTEGER PRIMARY KEY AUTOINCREMENT,
    cpf TEXT NOT NULL UNIQUE,
    telefone TEXT,
    nome_completo TEXT NOT NULL,
    idUsuario INTEGER NOT NULL UNIQUE,
    FOREIGN KEY (idUsuario) REFERENCES Usuario (id_usuario) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS Advogado (
    id_advogado INTEGER PRIMARY KEY AUTOINCREMENT,
    idUsuario INTEGER NOT NULL UNIQUE,
    especialidade TEXT NOT NULL,
    nome_completo TEXT NOT NULL,
    oab TEXT NOT NULL UNIQUE,
    FOREIGN KEY (idUsuario) REFERENCES Usuario (id_usuario) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS Area_Atuacao (
    id_area INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL UNIQUE,
    descricao TEXT
);

CREATE TABLE IF NOT EXISTS Processo (
    id_processo INTEGER PRIMARY KEY AUTOINCREMENT,
    status TEXT NOT NULL DEFAULT 'Em andamento' CHECK (status IN ('Em andamento', 'Concluído', 'Suspenso')),
    ultima_movimentacao DATETIME DEFAULT CURRENT_TIMESTAMP,
    tribunal_vara TEXT NOT NULL,
    numero_acao TEXT NOT NULL UNIQUE,
    idCliente INTEGER NOT NULL,
    idArea_Atuacao INTEGER NOT NULL,
    idAdvogado INTEGER NOT NULL,
    FOREIGN KEY (idCliente) REFERENCES Cliente (id_cliente),
    FOREIGN KEY (idArea_Atuacao) REFERENCES Area_Atuacao (id_area),
    FOREIGN KEY (idAdvogado) REFERENCES Advogado (id_advogado)
);

CREATE TABLE IF NOT EXISTS Andamento (
    id_andamento INTEGER PRIMARY KEY AUTOINCREMENT,
    idProcesso INTEGER NOT NULL,
    titulo TEXT NOT NULL,
    descricao TEXT NOT NULL,
    concluido INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (idProcesso) REFERENCES Processo (id_processo) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS Conversa_Chat (
    id_conversa INTEGER PRIMARY KEY AUTOINCREMENT,
    criada_em DATETIME DEFAULT CURRENT_TIMESTAMP,
    ativa INTEGER NOT NULL DEFAULT 1,
    idProcesso INTEGER NOT NULL UNIQUE,
    FOREIGN KEY (idProcesso) REFERENCES Processo (id_processo) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS Compromisso (
    id_compromisso INTEGER PRIMARY KEY AUTOINCREMENT,
    idProcesso INTEGER NOT NULL,
    concluido INTEGER NOT NULL DEFAULT 0,
    data_hora DATETIME NOT NULL,
    titulo TEXT NOT NULL,
    tipo TEXT NOT NULL CHECK (tipo IN ('Audiência', 'Prazo Judicial', 'Reunião')),
    FOREIGN KEY (idProcesso) REFERENCES Processo (id_processo) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS Anexo (
    id_anexo INTEGER PRIMARY KEY AUTOINCREMENT,
    idProcesso INTEGER NOT NULL,
    data_upload DATETIME DEFAULT CURRENT_TIMESTAMP,
    categoria TEXT NOT NULL DEFAULT 'Outros',
    extensao TEXT NOT NULL,
    caminho_cifrado TEXT NOT NULL,
    nome_original TEXT NOT NULL,
    FOREIGN KEY (idProcesso) REFERENCES Processo (id_processo) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS Mensagem (
    id_mensagem INTEGER PRIMARY KEY AUTOINCREMENT,
    conteudo_cifrado TEXT NOT NULL,
    enviado_em DATETIME DEFAULT CURRENT_TIMESTAMP,
    lida INTEGER NOT NULL DEFAULT 0,
    idConversa_Chat INTEGER NOT NULL,
    idRemetente INTEGER NOT NULL,
    FOREIGN KEY (idConversa_Chat) REFERENCES Conversa_Chat (id_conversa) ON DELETE CASCADE,
    FOREIGN KEY (idRemetente) REFERENCES Usuario (id_usuario)
);
