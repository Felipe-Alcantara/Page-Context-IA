// ==UserScript==
// @name         Page Context AI (Gemini Flash)
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  Envia o contexto da página para o Gemini Flash para responder perguntas.
// @author       Você
// @match        *://*/*
// @grant        GM_xmlhttpRequest
// @grant        GM_setValue
// @grant        GM_getValue
// ==/UserScript==

(function() {
    'use strict';

    // Configuração do Modelo
    const MODEL_NAME = 'gemini-1.5-flash'; // Alterar para 'gemini-2.5-flash' se/quando disponível
    const GOOGLE_API_KEY = ''; // <-- COLOQUE SUA API KEY AQUI (opcional)
    const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_NAME}:generateContent`;

    // Estilos CSS
    const styles = `
        #pc-ai-button {
            position: fixed;
            bottom: 20px;
            right: 20px;
            z-index: 9999;
            background-color: #4285f4;
            color: white;
            border: none;
            border-radius: 50%;
            width: 50px;
            height: 50px;
            font-size: 24px;
            cursor: pointer;
            box-shadow: 0 4px 8px rgba(0,0,0,0.2);
            transition: transform 0.2s;
        }
        #pc-ai-button:hover {
            transform: scale(1.1);
        }
        #pc-ai-panel {
            position: fixed;
            bottom: 80px;
            right: 20px;
            width: 350px;
            height: 500px;
            background: white;
            border-radius: 12px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.2);
            z-index: 9999;
            display: none;
            flex-direction: column;
            font-family: sans-serif;
            overflow: hidden;
            border: 1px solid #ddd;
        }
        #pc-ai-header {
            background: #4285f4;
            color: white;
            padding: 15px;
            font-weight: bold;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        #pc-ai-close {
            cursor: pointer;
            font-size: 18px;
        }
        #pc-ai-content {
            flex: 1;
            padding: 15px;
            overflow-y: auto;
            display: flex;
            flex-direction: column;
            gap: 10px;
            background: #f9f9f9;
        }
        .pc-ai-message {
            padding: 10px;
            border-radius: 8px;
            max-width: 85%;
            word-wrap: break-word;
            font-size: 14px;
            line-height: 1.4;
        }
        .pc-ai-user {
            background: #e3f2fd;
            align-self: flex-end;
            color: #333;
        }
        .pc-ai-bot {
            background: white;
            align-self: flex-start;
            border: 1px solid #eee;
            color: #333;
        }
        .pc-ai-system {
            font-size: 12px;
            color: #666;
            text-align: center;
            margin: 5px 0;
        }
        #pc-ai-input-area {
            padding: 15px;
            border-top: 1px solid #eee;
            background: white;
            display: flex;
            gap: 10px;
        }
        #pc-ai-input {
            flex: 1;
            padding: 8px;
            border: 1px solid #ddd;
            border-radius: 4px;
            outline: none;
        }
        #pc-ai-send {
            background: #4285f4;
            color: white;
            border: none;
            padding: 8px 15px;
            border-radius: 4px;
            cursor: pointer;
        }
        #pc-ai-send:disabled {
            background: #ccc;
        }
        #pc-ai-settings {
            padding: 10px;
            background: #eee;
            font-size: 12px;
            display: none;
        }
        #pc-ai-apikey {
            width: 100%;
            padding: 5px;
            margin-top: 5px;
            box-sizing: border-box;
        }
    `;

    // Injetar CSS
    const styleSheet = document.createElement("style");
    styleSheet.innerText = styles;
    document.head.appendChild(styleSheet);

    // Criar UI
    const button = document.createElement("button");
    button.id = "pc-ai-button";
    button.innerHTML = "🤖";
    button.title = "Perguntar à IA sobre esta página";
    document.body.appendChild(button);

    const panel = document.createElement("div");
    panel.id = "pc-ai-panel";
    panel.innerHTML = `
        <div id="pc-ai-header">
            <span>Page Context AI</span>
            <div style="display:flex; gap:10px;">
                <span id="pc-ai-config-btn" style="cursor:pointer;">⚙️</span>
                <span id="pc-ai-close">✕</span>
            </div>
        </div>
        <div id="pc-ai-settings">
            <label>API Key (Google Gemini):</label>
            <input type="password" id="pc-ai-apikey" placeholder="Cole sua API Key aqui...">
            <button id="pc-ai-save-key" style="margin-top:5px; width:100%;">Salvar</button>
        </div>
        <div id="pc-ai-content">
            <div class="pc-ai-system">Bem-vindo! Configure sua API Key e faça uma pergunta sobre o conteúdo desta página.</div>
        </div>
        <div id="pc-ai-input-area">
            <input type="text" id="pc-ai-input" placeholder="Faça uma pergunta...">
            <button id="pc-ai-send">Enviar</button>
        </div>
    `;
    document.body.appendChild(panel);

    // Elementos
    const closeBtn = document.getElementById('pc-ai-close');
    const configBtn = document.getElementById('pc-ai-config-btn');
    const settingsDiv = document.getElementById('pc-ai-settings');
    const apiKeyInput = document.getElementById('pc-ai-apikey');
    const saveKeyBtn = document.getElementById('pc-ai-save-key');
    const contentDiv = document.getElementById('pc-ai-content');
    const inputField = document.getElementById('pc-ai-input');
    const sendBtn = document.getElementById('pc-ai-send');

    // Estado
    let apiKey = GOOGLE_API_KEY || GM_getValue('gemini_api_key', '');
    if (apiKey) apiKeyInput.value = apiKey;

    // Event Listeners
    button.addEventListener('click', () => {
        panel.style.display = panel.style.display === 'flex' ? 'none' : 'flex';
        if (panel.style.display === 'flex' && !apiKey) {
            settingsDiv.style.display = 'block';
        }
    });

    closeBtn.addEventListener('click', () => {
        panel.style.display = 'none';
    });

    configBtn.addEventListener('click', () => {
        settingsDiv.style.display = settingsDiv.style.display === 'none' ? 'block' : 'none';
    });

    saveKeyBtn.addEventListener('click', () => {
        const key = apiKeyInput.value.trim();
        if (key) {
            GM_setValue('gemini_api_key', key);
            apiKey = key;
            settingsDiv.style.display = 'none';
            addMessage('system', 'API Key salva com sucesso!');
        }
    });

    sendBtn.addEventListener('click', handleSend);
    inputField.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSend();
    });

    // Funções Principais
    function getPageContent() {
        const seen = new Set();

        function isVisible(elem) {
            if (!elem) return false;
            if (elem.id === 'pc-ai-panel' || elem.id === 'pc-ai-button') return false; // Ignorar nossa própria UI
            
            // Usa API nativa moderna se disponível (muito mais rápido)
            if (typeof elem.checkVisibility === 'function') {
                return elem.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
            }
            
            // Fallback para navegadores antigos
            const style = window.getComputedStyle(elem);
            return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
        }

        function traverse(node) {
            if (seen.has(node)) return '';
            seen.add(node);

            let text = '';
            
            // Texto
            if (node.nodeType === Node.TEXT_NODE) {
                const val = node.textContent.trim();
                return val.length > 0 ? val + ' ' : '';
            }
            
            // Elementos
            if (node.nodeType === Node.ELEMENT_NODE) {
                if (!isVisible(node)) return '';

                const tagName = node.tagName;

                // Inputs e Textareas
                if (tagName === 'INPUT' || tagName === 'TEXTAREA') {
                    const type = node.type ? node.type.toLowerCase() : '';
                    if (type !== 'password' && type !== 'hidden' && type !== 'submit' && type !== 'button') {
                         text += (node.value || '') + ' ';
                    }
                }
                // Selects
                else if (tagName === 'SELECT') {
                     const selected = node.options[node.selectedIndex];
                     if (selected) text += selected.text + ' ';
                }
                // Imagens
                else if (tagName === 'IMG' && node.alt) {
                    text += `[Imagem: ${node.alt}] `;
                }
                // Iframes (mesma origem)
                else if (tagName === 'IFRAME') {
                    try {
                        if (node.contentDocument && node.contentDocument.body) {
                            text += traverse(node.contentDocument.body);
                        }
                    } catch (e) {
                        // Cross-origin, ignora silenciosamente
                    }
                }

                // Shadow DOM
                if (node.shadowRoot) {
                    Array.from(node.shadowRoot.childNodes).forEach(child => {
                        text += traverse(child);
                    });
                }

                // Filhos normais
                Array.from(node.childNodes).forEach(child => {
                    text += traverse(child);
                });
                
                // Quebra de linha para elementos de bloco (lista simplificada para performance)
                const blockTags = ['DIV', 'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'SECTION', 'ARTICLE', 'MAIN', 'HEADER', 'FOOTER', 'TR', 'BR', 'TABLE'];
                if (blockTags.includes(tagName)) {
                    text += '\n';
                }
            }
            return text;
        }

        // Começa do body
        let content = traverse(document.body);
        
        // Limpeza final
        return content.replace(/\n\s*\n/g, '\n').replace(/[ \t]+/g, ' ').trim().substring(0, 100000);
    }

    function addMessage(type, text) {
        const msgDiv = document.createElement('div');
        msgDiv.className = `pc-ai-message pc-ai-${type}`;
        msgDiv.innerText = text;
        contentDiv.appendChild(msgDiv);
        contentDiv.scrollTop = contentDiv.scrollHeight;
    }

    async function handleSend() {
        const question = inputField.value.trim();
        if (!question) return;
        if (!apiKey) {
            addMessage('system', 'Por favor, configure sua API Key primeiro (ícone de engrenagem).');
            settingsDiv.style.display = 'block';
            return;
        }

        inputField.value = '';
        inputField.disabled = true;
        sendBtn.disabled = true;
        addMessage('user', question);
        addMessage('system', 'Lendo página e pensando...');

        const pageContext = getPageContent();

        try {
            const response = await callGeminiAPI(question, pageContext);
            // Remove a mensagem de "pensando..." (opcional, aqui apenas adicionamos a resposta)
            const botResponse = response.candidates?.[0]?.content?.parts?.[0]?.text || "Desculpe, não consegui gerar uma resposta.";
            addMessage('bot', botResponse);
        } catch (error) {
            console.error(error);
            addMessage('system', 'Erro ao conectar com a API: ' + error.message);
        } finally {
            inputField.disabled = false;
            sendBtn.disabled = false;
            inputField.focus();
        }
    }

    function callGeminiAPI(question, context) {
        return new Promise((resolve, reject) => {
            const prompt = `
Contexto da página web atual:
---
${context}
---

Pergunta do usuário: ${question}

Responda com base no contexto acima. Se a resposta não estiver no contexto, diga isso.
            `;

            GM_xmlhttpRequest({
                method: "POST",
                url: `${API_URL}?key=${apiKey}`,
                headers: {
                    "Content-Type": "application/json"
                },
                data: JSON.stringify({
                    contents: [{
                        parts: [{
                            text: prompt
                        }]
                    }]
                }),
                onload: function(response) {
                    if (response.status >= 200 && response.status < 300) {
                        try {
                            const json = JSON.parse(response.responseText);
                            resolve(json);
                        } catch (e) {
                            reject(new Error("Falha ao processar resposta JSON"));
                        }
                    } else {
                        reject(new Error(`Erro API: ${response.status} - ${response.responseText}`));
                    }
                },
                onerror: function(err) {
                    reject(new Error("Erro de rede"));
                }
            });
        });
    }
})();
