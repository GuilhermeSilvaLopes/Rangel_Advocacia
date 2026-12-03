INSERT OR IGNORE INTO Area_Atuacao (id_area, nome, descricao) VALUES
(1, 'Direito Civil e Família', 'Divórcios, inventários, contratos e responsabilidade civil.'),
(2, 'Direito Trabalhista', 'Reclamações trabalhistas, rescisões e acordos.'),
(3, 'Direito Previdenciário', 'Aposentadorias, benefícios INSS e revisões.');

INSERT OR IGNORE INTO Usuario (id_usuario, ativo, perfil, email, senha_hash) VALUES
(1, 1, 'CLIENTE', 'cliente@email.com', '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92'),
(2, 1, 'ADVOGADO', 'renato@rangeladvocacia.com.br', '240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9');

INSERT OR IGNORE INTO Cliente (id_cliente, cpf, telefone, nome_completo, idUsuario) VALUES
(1, '123.456.789-00', '(61) 99999-1234', 'Carlos Eduardo Silva', 1);

INSERT OR IGNORE INTO Advogado (id_advogado, idUsuario, especialidade, nome_completo, oab) VALUES
(1, 2, 'Direito Civil e Família', 'Dr. Renato Rangel', 'OAB/DF 52.787');

INSERT OR IGNORE INTO Processo (id_processo, status, tribunal_vara, numero_acao, idCliente, idArea_Atuacao, idAdvogado) VALUES
(1, 'Em andamento', '3ª Vara Cível de Brasília - TJDFT', '0712489-44.2026.8.07.0001', 1, 1, 1);

INSERT OR IGNORE INTO Conversa_Chat (id_conversa, ativa, idProcesso) VALUES
(1, 1, 1);
