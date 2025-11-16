class NeuraBotManager {
    constructor() {
        this.subbots = [];
        this.grupos = [];
        this.pendingChanges = null;
        this.init();
    }

    async init() {
        this.setupEventListeners();
        this.setupTabs();
        this.setupConfirmationSystem();
        await this.loadSubbots();
        await this.loadGrupos();
        this.startStatusUpdates();
        this.configureServer();
    }

    setupEventListeners() {
        // Formulário de criação de sub-bot
        document.getElementById('createForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.createSubbot();
        });

        // Formulário de edição de sub-bot
        document.getElementById('editSubbotForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.updateSubbotWithConfirmation();
        });
    }

    setupConfirmationSystem() {
        document.getElementById('confirmYes').addEventListener('click', () => {
            this.executePendingChanges();
        });

        document.getElementById('confirmNo').addEventListener('click', () => {
            this.cancelPendingChanges();
        });
    }

    setupTabs() {
        // A aba padrão (subbots) já está ativa
    }

    // ========== FUNÇÕES DE ABA ==========
    openTab(tabName) {
        // Esconder todas as abas
        document.querySelectorAll('.tab-pane').forEach(tab => {
            tab.classList.remove('active');
        });
        
        // Mostrar aba selecionada
        document.getElementById(tabName).classList.add('active');
        
        // Atualizar botões
        document.querySelectorAll('.tab-button').forEach(button => {
            button.classList.remove('active');
        });
        event.target.classList.add('active');

        // Carregar dados específicos da aba
        if (tabName === 'grupos') {
            this.loadGrupos();
        } else if (tabName === 'status') {
            this.updateStatusInfo();
        }
    }

    // ========== SUB-BOTS ==========
    async loadSubbots() {
        try {
            const response = await fetch('/api/subbots');
            const result = await response.json();
            
            if (result.success) {
                this.subbots = result.data;
                this.renderSubbots();
            } else {
                this.showMessage('Erro ao carregar sub-bots', 'error');
            }
        } catch (error) {
            this.showMessage('Erro de conexão', 'error');
        }
    }

    renderSubbots() {
        const container = document.getElementById('subbotsList');
        
        if (this.subbots.length === 0) {
            container.innerHTML = '<p style="text-align: center; color: #666;">Nenhum sub-bot criado</p>';
            return;
        }

        container.innerHTML = this.subbots.map(subbot => `
            <div class="subbot-item" onclick="neuraManager.openEditSubbotModal(${subbot.index})">
                <div class="subbot-header">
                    <span class="subbot-name">${subbot.nomebot}</span>
                    <span class="subbot-status ${subbot.isSubBotOfc ? 'status-active' : 'status-inactive'}">
                        ${subbot.isSubBotOfc ? 'OFICIAL' : 'PERSONALIZADO'}
                    </span>
                </div>
                <div class="subbot-details">
                    <strong>Número:</strong> ${subbot.number}<br>
                    <strong>Responsável:</strong> ${subbot.de_qm || 'Não definido'}<br>
                    <strong>Índice:</strong> ${subbot.index}
                </div>
            </div>
        `).join('');
    }

    async createSubbot() {
        const formData = {
            number: document.getElementById('number').value,
            nomebot: document.getElementById('nomebot').value,
            de_qm: document.getElementById('de_qm').value
        };

        try {
            const response = await fetch('/api/subbot/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });

            const result = await response.json();
            
            if (result.success) {
                this.showMessage('Sub-bot criado com sucesso!', 'success');
                document.getElementById('createForm').reset();
                await this.loadSubbots();
            } else {
                this.showMessage(result.error, 'error');
            }
        } catch (error) {
            this.showMessage('Erro ao criar sub-bot', 'error');
        }
    }

    openEditSubbotModal(index) {
        const subbot = this.subbots.find(sb => sb.index === index);
        
        if (!subbot) return;

        document.getElementById('editSubbotIndex').value = subbot.index;
        document.getElementById('editSubbotNomebot').value = subbot.nomebot;
        document.getElementById('editSubbotNumber').value = subbot.number;
        document.getElementById('editSubbotDeQm').value = subbot.de_qm || '';
        document.getElementById('editSubbotIsSubBotOfc').checked = subbot.isSubBotOfc;

        this.openModal('editSubbotModal');
    }

    async updateSubbotWithConfirmation() {
        const index = parseInt(document.getElementById('editSubbotIndex').value);
        const currentSubbot = this.subbots.find(sb => sb.index === index);
        
        if (!currentSubbot) return;

        // Coletar novos valores
        const newValues = {
            nomebot: document.getElementById('editSubbotNomebot').value,
            number: document.getElementById('editSubbotNumber').value,
            de_qm: document.getElementById('editSubbotDeQm').value,
            isSubBotOfc: document.getElementById('editSubbotIsSubBotOfc').checked
        };

        // Identificar mudanças
        const changes = {};
        Object.keys(newValues).forEach(field => {
            const oldValue = currentSubbot[field];
            const newValue = newValues[field];
            
            // Converter para string para comparação
            const oldStr = String(oldValue || '');
            const newStr = String(newValue || '');
            
            if (oldStr !== newStr) {
                changes[field] = {
                    old: this.formatValue(oldValue),
                    new: this.formatValue(newValue)
                };
            }
        });

        // Se não há mudanças
        if (Object.keys(changes).length === 0) {
            this.showMessage('ℹ️ Nenhuma alteração detectada', 'info');
            return;
        }

        // Mostrar confirmação
        this.showConfirmationModal(changes, {
            index: index,
            updates: newValues,
            onSuccess: () => {
                this.closeModal('editSubbotModal');
            }
        });
    }

    formatValue(value) {
        if (value === null || value === undefined) return '(vazio)';
        if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
        return String(value);
    }

    getFieldName(field) {
        const fieldNames = {
            'nomebot': 'Nome do Bot',
            'number': 'Número',
            'de_qm': 'Responsável',
            'isSubBotOfc': 'Status Oficial'
        };
        return fieldNames[field] || field;
    }

    showConfirmationModal(changes, callback) {
        this.pendingChanges = { changes, callback };
        
        const changesHtml = Object.keys(changes).map(field => {
            const oldValue = changes[field].old;
            const newValue = changes[field].new;
            return `
                <div class="change-item">
                    <span><strong>${this.getFieldName(field)}:</strong></span>
                    <div>
                        <span class="change-old">${oldValue}</span> 
                        <span>→</span>
                        <span class="change-new">${newValue}</span>
                    </div>
                </div>
            `;
        }).join('');

        document.getElementById('confirmMessage').innerHTML = `
            <h3>Você está prestes a alterar:</h3>
            <div class="changes-preview">
                ${changesHtml}
            </div>
            <p><strong>Deseja confirmar estas alterações?</strong></p>
        `;

        this.openModal('confirmModal');
    }

    async executePendingChanges() {
        if (!this.pendingChanges) return;

        try {
            const { callback } = this.pendingChanges;
            
            const response = await fetch('/api/subbot/update', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    index: callback.index,
                    updates: callback.updates
                })
            });

            const result = await response.json();
            
            if (result.success) {
                this.showMessage('✅ Alterações confirmadas e salvas!', 'success');
                this.closeModal('confirmModal');
                
                // Executar callback de sucesso
                if (callback && callback.onSuccess) {
                    callback.onSuccess();
                }
                
                // Recarregar dados
                await this.loadSubbots();
            } else {
                this.showMessage('❌ Erro ao salvar: ' + result.error, 'error');
            }
        } catch (error) {
            this.showMessage('❌ Erro de conexão', 'error');
        } finally {
            this.pendingChanges = null;
        }
    }

    cancelPendingChanges() {
        this.pendingChanges = null;
        this.closeModal('confirmModal');
        this.showMessage('⚠️ Alterações canceladas', 'warning');
    }

    async deleteSubbot() {
        const index = document.getElementById('editSubbotIndex').value;
        
        if (!confirm('Tem certeza que deseja deletar este sub-bot?')) return;

        try {
            const response = await fetch(`/api/subbot/delete/${index}`, {
                method: 'DELETE'
            });

            const result = await response.json();
            
            if (result.success) {
                this.showMessage('Sub-bot deletado com sucesso!', 'success');
                this.closeModal('editSubbotModal');
                await this.loadSubbots();
            } else {
                this.showMessage(result.error, 'error');
            }
        } catch (error) {
            this.showMessage('Erro ao deletar sub-bot', 'error');
        }
    }

    // ========== GRUPOS ==========
    async loadGrupos() {
        try {
            const response = await fetch('/api/grupos');
            const result = await response.json();
            
            if (result.success) {
                this.grupos = result.data;
                this.renderGrupos();
            } else {
                this.showMessage('Erro ao carregar grupos', 'error');
            }
        } catch (error) {
            this.showMessage('Erro de conexão', 'error');
        }
    }

    renderGrupos() {
        const container = document.getElementById('gruposList');
        
        if (this.grupos.length === 0) {
            container.innerHTML = '<p style="text-align: center; color: #666;">Nenhum grupo encontrado</p>';
            return;
        }

        container.innerHTML = this.grupos.map(grupo => `
            <div class="grupo-item" onclick="neuraManager.openConfigGrupoModal('${grupo.id}')">
                <div class="grupo-header">
                    <span class="grupo-name">${grupo.nome}</span>
                    <span class="subbot-status ${grupo.configs.antilink ? 'status-active' : 'status-inactive'}">
                        ${grupo.configs.antilink ? 'PROTEGIDO' : 'NORMAL'}
                    </span>
                </div>
                <div class="grupo-id">ID: ${grupo.id}</div>
                <div class="grupo-details">
                    <strong>Criado por:</strong> ${grupo.criadoPor}<br>
                    <strong>Em:</strong> ${grupo.criadoEm}<br>
                    <strong>Configs:</strong> 
                    ${grupo.configs.antilink ? '🔗' : ''}
                    ${grupo.configs.soadm ? '👑' : ''}
                    ${grupo.configs.welcome ? '👋' : ''}
                    ${grupo.configs.antifake ? '🚫' : ''}
                </div>
            </div>
        `).join('');
    }

    async openConfigGrupoModal(grupoId) {
        try {
            const response = await fetch(`/api/grupo/${grupoId}`);
            const result = await response.json();
            
            if (result.success) {
                const grupo = result.data[0];
                
                document.getElementById('configGrupoId').value = grupoId;
                document.getElementById('configAntilink').checked = grupo.antilinkhard || false;
                document.getElementById('configSoadm').checked = grupo.soadm || false;
                document.getElementById('configWelcome').checked = grupo.wellcome?.[0]?.welkom || false;
                document.getElementById('configAntifake').checked = grupo.antifake || false;
                
                document.getElementById('grupoInfo').innerHTML = `
                    <div style="background: #f0f8ff; padding: 10px; border-radius: 5px; margin-bottom: 15px;">
                        <strong>${grupo.name || 'Sem nome'}</strong><br>
                        <small>ID: ${grupoId}</small>
                    </div>
                `;
                
                this.openModal('configGrupoModal');
            }
        } catch (error) {
            this.showMessage('Erro ao carregar dados do grupo', 'error');
        }
    }

    async updateGrupoConfig(campo, valor) {
        const grupoId = document.getElementById('configGrupoId').value;
        
        try {
            const response = await fetch(`/api/grupo/update/${grupoId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ campo, valor })
            });

            const result = await response.json();
            
            if (result.success) {
                this.showMessage('Configuração atualizada!', 'success');
                await this.loadGrupos();
            } else {
                this.showMessage(result.error, 'error');
            }
        } catch (error) {
            this.showMessage('Erro ao atualizar configuração', 'error');
        }
    }

    // ========== STATUS ==========
    async updateStatusInfo() {
        try {
            const response = await fetch('/api/bot/status');
            const result = await response.json();
            
            if (result.success) {
                const status = result.data;
                
                document.getElementById('statusUptime').textContent = status.uptime;
                document.getElementById('statusGrupos').textContent = status.grupos;
                document.getElementById('statusSubbots').textContent = this.subbots.length;
                
                // Atualizar status bar
                document.getElementById('uptime').textContent = `Tempo: ${status.uptime}`;
                document.getElementById('gruposCount').textContent = `Grupos: ${status.grupos}`;
                document.getElementById('horaAtual').textContent = `Hora: ${status.hora}`;
            }
        } catch (error) {
            console.error('Erro ao atualizar status:', error);
        }
    }

    startStatusUpdates() {
        // Atualizar status a cada 30 segundos
        setInterval(() => {
            this.updateStatusInfo();
        }, 30000);
        
        // Primeira atualização
        this.updateStatusInfo();
    }

    // ========== CONFIGURAÇÃO DO SERVIDOR ==========
    configureServer() {
        
        const localUrl = `http://localhost:28131`;
        const externalUrl = `http://sd-br3.blazebr.com:28131`;
        console.log("servidor online")
    }

    // ========== UTILITÁRIOS ==========
    openModal(modalId) {
        document.getElementById(modalId).style.display = 'block';
    }

    closeModal(modalId) {
        document.getElementById(modalId).style.display = 'none';
    }

    showMessage(message, type) {
        const messageDiv = document.createElement('div');
        messageDiv.textContent = message;
        messageDiv.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 15px 20px;
            border-radius: 5px;
            color: white;
            font-weight: bold;
            z-index: 10000;
            background: ${type === 'success' ? '#28a745' : 
                         type === 'error' ? '#dc3545' : 
                         type === 'warning' ? '#ffc107' : 
                         type === 'info' ? '#17a2b8' : '#667eea'};
            color: ${type === 'warning' ? '#212529' : 'white'};
        `;
        
        document.body.appendChild(messageDiv);
        
        setTimeout(() => {
            if (document.body.contains(messageDiv)) {
                document.body.removeChild(messageDiv);
            }
        }, 3000);
    }
}

// Funções globais para os event listeners do HTML
function openTab(tabName) {
    neuraManager.openTab(tabName);
}

function closeModal(modalId) {
    neuraManager.closeModal(modalId);
}

function deleteSubbot() {
    neuraManager.deleteSubbot();
}

function updateGrupoConfig(campo, valor) {
    neuraManager.updateGrupoConfig(campo, valor);
}

function filterGrupos() {
    const searchTerm = document.getElementById('searchGrupos').value.toLowerCase();
    const grupos = document.querySelectorAll('.grupo-item');
    
    grupos.forEach(grupo => {
        const text = grupo.textContent.toLowerCase();
        grupo.style.display = text.includes(searchTerm) ? 'block' : 'none';
    });
}

// Inicializar o gerenciador
const neuraManager = new NeuraBotManager();