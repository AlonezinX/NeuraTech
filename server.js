import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import chalk from 'chalk';
import cors from 'cors';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


export function createWebsiteServer() {
    const app = express();
    const PORT = 28131;
    const HOST = '0.0.0.0';

    // Middleware
    app.use(cors());
    app.use(express.json());
    app.use(express.static(path.join(__dirname, 'public')));

    // ========== ROTAS SUB-BOTS ==========
    app.get('/api/subbots', (req, res) => {
        try {
            const subbotsPath = './src/storage/settings/subbots.json';
            if (fs.existsSync(subbotsPath)) {
                const data = JSON.parse(fs.readFileSync(subbotsPath, 'utf8'));
                res.json({ success: true, data });
            } else {
                res.json({ success: false, data: [] });
            }
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    app.post('/api/subbot/update', (req, res) => {
        try {
            const { index, updates } = req.body;
            const subbotsPath = './src/storage/settings/subbots.json';
            
            if (!fs.existsSync(subbotsPath)) {
                return res.json({ success: false, error: 'Arquivo não encontrado' });
            }

            const subbotsData = JSON.parse(fs.readFileSync(subbotsPath, 'utf8'));
            const subbotIndex = subbotsData.findIndex(sb => sb.index === index);
            
            if (subbotIndex === -1) {
                return res.json({ success: false, error: 'Sub-bot não encontrado' });
            }

            // Aplicar todas as atualizações
            Object.keys(updates).forEach(field => {
                if (field === 'isSubBotOfc') {
                    subbotsData[subbotIndex][field] = updates[field] === 'true' || updates[field] === true;
                } else {
                    subbotsData[subbotIndex][field] = updates[field];
                }
            });
            
            // Salvar alterações
            fs.writeFileSync(subbotsPath, JSON.stringify(subbotsData, null, 2));
            
            res.json({ 
                success: true, 
                message: 'Sub-bot atualizado com sucesso!',
                data: subbotsData[subbotIndex] 
            });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    app.post('/api/subbot/create', async (req, res) => {
        try {
            const { number, nomebot, de_qm } = req.body;
            const subbotsPath = './src/storage/settings/subbots.json';
            
            let subbotsData = [];
            if (fs.existsSync(subbotsPath)) {
                subbotsData = JSON.parse(fs.readFileSync(subbotsPath, 'utf8'));
            }

            // Gerar novo índice
            const newIndex = subbotsData.length > 0 ? Math.max(...subbotsData.map(sb => sb.index)) + 1 : 0;

            // Adicionar novo sub-bot
            const newSubbot = {
                index: newIndex,
                number: number.replace(/[^0-9]/g, ''),
                nomebot: nomebot || "NeuraBOT",
                isSubBotOfc: false,
                de_qm: de_qm || "Website"
            };

            subbotsData.push(newSubbot);
            fs.writeFileSync(subbotsPath, JSON.stringify(subbotsData, null, 2));

            res.json({ 
                success: true, 
                message: 'Sub-bot criado com sucesso!', 
                data: newSubbot 
            });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    app.delete('/api/subbot/delete/:index', (req, res) => {
        try {
            const { index } = req.params;
            const subbotsPath = './src/storage/settings/subbots.json';
            
            if (!fs.existsSync(subbotsPath)) {
                return res.json({ success: false, error: 'Arquivo não encontrado' });
            }

            let subbotsData = JSON.parse(fs.readFileSync(subbotsPath, 'utf8'));
            const initialLength = subbotsData.length;
            
            subbotsData = subbotsData.filter(sb => sb.index !== parseInt(index));
            
            if (subbotsData.length === initialLength) {
                return res.json({ success: false, error: 'Sub-bot não encontrado' });
            }

            fs.writeFileSync(subbotsPath, JSON.stringify(subbotsData, null, 2));

            res.json({ success: true, message: 'Sub-bot deletado com sucesso!' });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // ========== ROTAS GRUPOS ==========
    app.get('/api/grupos', async (req, res) => {
        try {
            const gruposDir = './src/storage/jsonGrupos';
            if (!fs.existsSync(gruposDir)) {
                return res.json({ success: true, data: [] });
            }

            const gruposFiles = fs.readdirSync(gruposDir).filter(file => file.endsWith('.json'));
            const gruposData = [];

            for (const file of gruposFiles) {
                try {
                    const filePath = path.join(gruposDir, file);
                    const grupoData = JSON.parse(fs.readFileSync(filePath, 'utf8'));
                    
                    if (grupoData && grupoData[0]) {
                        gruposData.push({
                            file: file,
                            id: grupoData[0].groupiD,
                            nome: grupoData[0].name || 'Sem nome',
                            criadoPor: grupoData[0].criadoPor || 'Desconhecido',
                            criadoEm: grupoData[0].criadoEm || 'Data desconhecida',
                            configs: {
                                antilink: grupoData[0].antilinkhard || false,
                                soadm: grupoData[0].soadm || false,
                                welcome: grupoData[0].wellcome?.[0]?.welkom || false,
                                antifake: grupoData[0].antifake || false
                            },
                            data: grupoData[0]
                        });
                    }
                } catch (error) {
                    console.error(`Erro ao ler arquivo ${file}:`, error);
                }
            }

            res.json({ success: true, data: gruposData });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    app.get('/api/grupo/:id', (req, res) => {
        try {
            const { id } = req.params;
            const grupoPath = `./src/storage/jsonGrupos/${id}.json`;
            
            if (!fs.existsSync(grupoPath)) {
                return res.json({ success: false, error: 'Grupo não encontrado' });
            }

            const grupoData = JSON.parse(fs.readFileSync(grupoPath, 'utf8'));
            res.json({ success: true, data: grupoData });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    app.post('/api/grupo/update/:id', (req, res) => {
        try {
            const { id } = req.params;
            const { campo, valor } = req.body;
            const grupoPath = `./src/storage/jsonGrupos/${id}.json`;
            
            if (!fs.existsSync(grupoPath)) {
                return res.json({ success: false, error: 'Grupo não encontrado' });
            }

            const grupoData = JSON.parse(fs.readFileSync(grupoPath, 'utf8'));
            
            // Atualizar campo (suporte a nested paths)
            const campos = campo.split('.');
            let target = grupoData[0];
            
            for (let i = 0; i < campos.length - 1; i++) {
                if (!target[campos[i]]) target[campos[i]] = {};
                target = target[campos[i]];
            }
            
            target[campos[campos.length - 1]] = valor;
            
            // Salvar alterações
            fs.writeFileSync(grupoPath, JSON.stringify(grupoData, null, 2));
            
            res.json({ success: true, message: 'Configuração atualizada com sucesso!' });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // ========== ROTAS BOT STATUS ==========
    app.get('/api/bot/status', async (req, res) => {
    try {
        const uptimeMs = process.uptime() * 1000;
        const totalSegundos = Math.floor(uptimeMs / 1000);
        const horas = Math.floor(totalSegundos / 3600);
        const minutos = Math.floor((totalSegundos % 3600) / 60);
        const segundos = totalSegundos % 60;

        const uptimeFormatado = 
            (horas > 0 ? `${horas}h ` : '') +
            (minutos > 0 ? `${minutos}m ` : '') +
            `${segundos}s`;

        // 🔥 Contar grupos pelo diretório
        let gruposCount = 0;
        try {
            const gruposDir = './src/storage/jsonGrupos';

            if (fs.existsSync(gruposDir)) {
                gruposCount = fs.readdirSync(gruposDir)
                    .filter(file => file.endsWith('.json')).length;
            }
        } catch (error) {
            console.error('Erro ao contar arquivos de grupos:', error);
        }

        res.json({
            success: true,
            data: {
                uptime: uptimeFormatado,
                grupos: gruposCount,
                hora: new Date().toLocaleTimeString('pt-BR'),
                status: 'online'
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

    // Iniciar servidor
    const server = app.listen(PORT, HOST, () => {
        console.log(chalk.cyan(`🌐 Servidor online`));
       // console.log(chalk.cyan(`📱 Acesso Local: http://localhost:${PORT}`));
     //   console.log(chalk.cyan(`🌍 Acesso Externo: http://sd-br3.blazebr.com:${PORT}`));
      //  console.log(chalk.cyan(`🔗 Outras pessoas podem acessar via: http://sd-br3.blazebr.com:28131`));
    });

    return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    console.log(chalk.green("🔧 Inicializando Website Standalone (via fork)..."));
    createWebsiteServer();
}

// Exportação padrão para compatibilidade
export default { createWebsiteServer };