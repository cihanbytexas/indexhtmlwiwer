document.addEventListener("DOMContentLoaded", () => {
    
    // --- State Management & Virtual File System ---
    const STORAGE_KEY = "webstudio_project";
    
    // Default project template
    const defaultFiles = {
        "index.html": {
            content: `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>Document</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <div class="hero">\n    <h1>Welcome to WebStudio! 🚀</h1>\n    <p>Start typing to see live updates.</p>\n  </div>\n  <script src="script.js"><\/script>\n</body>\n</html>`,
            type: "html"
        },
        "style.css": {
            content: `body {\n  font-family: system-ui, sans-serif;\n  background: #0f172a;\n  color: white;\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  height: 100vh;\n  margin: 0;\n}\n\n.hero {\n  text-align: center;\n  background: rgba(255,255,255,0.1);\n  padding: 2rem;\n  border-radius: 12px;\n  backdrop-filter: blur(10px);\n  box-shadow: 0 4px 30px rgba(0,0,0,0.1);\n}`,
            type: "css"
        },
        "script.js": {
            content: `console.log("WebStudio IDE initialized successfully.");\n// Add your interactive JavaScript here`,
            type: "javascript"
        }
    };

    let files = JSON.parse(localStorage.getItem(STORAGE_KEY)) || defaultFiles;
    let currentFile = "index.html";
    let editorInstance = null;
    let autoSaveTimeout = null;

    // --- Layout Initialization (Split.js) ---
    if (window.innerWidth > 768) {
        Split(['#sidebar', '#editor-area', '#preview-area'], {
            sizes: [15, 45, 40],
            minSize: [150, 300, 300],
            gutterSize: 6,
            snapOffset: 0
        });
    }

    // --- Monaco Editor Initialization ---
    require.config({ paths: { 'vs': 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.39.0/min/vs' }});
    require(['vs/editor/editor.main'], function() {
        
        document.querySelector('.loading-editor').style.display = 'none';
        
        editorInstance = monaco.editor.create(document.getElementById('monaco-container'), {
            value: files[currentFile].content,
            language: files[currentFile].type,
            theme: document.body.getAttribute('data-theme') === 'dark' ? 'vs-dark' : 'vs',
            automaticLayout: true,
            minimap: { enabled: true },
            fontSize: 14,
            fontFamily: "'Fira Code', monospace",
            wordWrap: "on",
            padding: { top: 16 }
        });

        // Listen for typing
        editorInstance.onDidChangeModelContent(() => {
            files[currentFile].content = editorInstance.getValue();
            showSaveStatus("Saving...", false);
            
            clearTimeout(autoSaveTimeout);
            autoSaveTimeout = setTimeout(() => {
                saveProject();
                updateLivePreview();
            }, 800); // 800ms debounce
        });

        renderFileTree();
        renderTabs();
        updateLivePreview();
    });

    // --- UI Rendering Functions ---
    function renderFileTree() {
        const tree = document.getElementById("file-tree");
        tree.innerHTML = "";
        
        Object.keys(files).forEach(filename => {
            const ext = filename.split('.').pop();
            const iconClass = ext === 'html' ? 'ph-file-html' : ext === 'css' ? 'ph-file-css' : 'ph-file-js';
            
            const item = document.createElement("div");
            item.className = `file-item ${filename === currentFile ? 'active' : ''}`;
            item.innerHTML = `<i class="ph ${iconClass}"></i> <span>${filename}</span>`;
            
            item.addEventListener('click', () => switchFile(filename));
            tree.appendChild(item);
        });
    }

    function renderTabs() {
        const tabsBar = document.getElementById("tabs-bar");
        tabsBar.innerHTML = "";
        
        // For simplicity in this demo, all files are tabs
        Object.keys(files).forEach(filename => {
            const tab = document.createElement("div");
            tab.className = `tab ${filename === currentFile ? 'active' : ''}`;
            tab.innerHTML = `
                <span>${filename}</span>
            `;
            tab.addEventListener('click', () => switchFile(filename));
            tabsBar.appendChild(tab);
        });
        
        // Update footer language
        if(files[currentFile]) {
            document.getElementById('current-language').innerText = files[currentFile].type.toUpperCase();
        }
    }

    function switchFile(filename) {
        if (!files[filename] || filename === currentFile) return;
        currentFile = filename;
        
        // Update Monaco
        if(editorInstance) {
            monaco.editor.setModelLanguage(editorInstance.getModel(), files[filename].type);
            editorInstance.setValue(files[filename].content);
        }
        
        renderFileTree();
        renderTabs();
    }

    // --- Live Preview Engine ---
    function updateLivePreview() {
        const iframe = document.getElementById("live-iframe");
        
        // Extract HTML, CSS, JS
        const html = files["index.html"] ? files["index.html"].content : "";
        const css = files["style.css"] ? files["style.css"].content : "";
        const js = files["script.js"] ? files["script.js"].content : "";

        // Construct injected document
        const injectedHTML = `
            <!DOCTYPE html>
            <html>
            <head>
                <style>${css}</style>
                <script>
                    // Catch console logs to send to fake terminal
                    const oldLog = console.log;
                    console.log = function(...args) {
                        window.parent.postMessage({ type: 'console', msg: args.join(' ') }, '*');
                        oldLog.apply(console, args);
                    };
                    window.onerror = function(msg, url, line) {
                        window.parent.postMessage({ type: 'error', msg: msg + ' (Line: ' + line + ')' }, '*');
                        return false;
                    };
                <\/script>
            </head>
            <body>
                ${html}
                <script>${js}<\/script>
            </body>
            </html>
        `;

        iframe.srcdoc = injectedHTML;
    }

    // --- Device Toggles ---
    document.querySelectorAll('.device-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.device-btn').forEach(b => b.classList.remove('active'));
            const target = e.currentTarget;
            target.classList.add('active');
            document.getElementById('live-iframe').style.width = target.getAttribute('data-width');
        });
    });

    // --- File Operations ---
    function saveProject() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(files));
        showSaveStatus("Saved", true);
    }

    function showSaveStatus(text, success) {
        document.getElementById("save-status-text").innerText = text;
        const icon = document.getElementById("save-status-icon");
        icon.className = success ? "ph-fill ph-check-circle" : "ph-fill ph-arrows-clockwise ph-spin";
        icon.style.color = success ? "var(--success-color)" : "var(--text-muted)";
    }

    function showToast(message) {
        const container = document.getElementById("toast-container");
        const toast = document.createElement("div");
        toast.className = "toast";
        toast.innerHTML = `<i class="ph-fill ph-info"></i> ${message}`;
        container.appendChild(toast);
        setTimeout(() => toast.remove(), 3000);
    }

    // --- Event Listeners ---
    document.getElementById("run-btn").addEventListener("click", () => {
        updateLivePreview();
        showToast("Code Execution Refreshed");
    });

    document.getElementById("btn-new-project").addEventListener("click", () => {
        if(confirm("Are you sure? This will wipe your current workspace.")) {
            files = JSON.parse(JSON.stringify(defaultFiles));
            currentFile = "index.html";
            saveProject();
            switchFile(currentFile);
            updateLivePreview();
            document.getElementById('console-output').innerHTML = '<div class="log system">Workspace reset.</div>';
        }
    });

    // File Upload Handler
    document.getElementById("file-upload").addEventListener("change", (e) => {
        const uploadedFiles = e.target.files;
        for (let i = 0; i < uploadedFiles.length; i++) {
            const file = uploadedFiles[i];
            const reader = new FileReader();
            
            reader.onload = (event) => {
                const ext = file.name.split('.').pop();
                let type = "plaintext";
                if(ext === 'js') type = 'javascript';
                if(ext === 'css') type = 'css';
                if(ext === 'html') type = 'html';
                if(ext === 'json') type = 'json';
                
                files[file.name] = {
                    content: event.target.result,
                    type: type
                };
                
                saveProject();
                renderFileTree();
                renderTabs();
                showToast(`${file.name} uploaded`);
            };
            reader.readAsText(file);
        }
    });

    // ZIP Export Handler (Uses JSZip)
    document.getElementById("btn-export").addEventListener("click", () => {
        const zip = new JSZip();
        
        Object.keys(files).forEach(filename => {
            zip.file(filename, files[filename].content);
        });
        
        zip.generateAsync({type:"blob"}).then(function(content) {
            saveAs(content, "webstudio-project.zip");
            showToast("Project downloaded as ZIP!");
        });
    });

    // Theme Toggle
    document.getElementById("theme-toggle").addEventListener("click", () => {
        const html = document.documentElement;
        const currentTheme = html.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        
        html.setAttribute('data-theme', newTheme);
        const icon = document.querySelector('#theme-toggle i');
        icon.className = newTheme === 'dark' ? 'ph ph-sun' : 'ph ph-moon';
        
        if (editorInstance) {
            monaco.editor.setTheme(newTheme === 'dark' ? 'vs-dark' : 'vs');
        }
    });

    // Console Message Listener from iframe
    window.addEventListener('message', (event) => {
        const consoleOutput = document.getElementById('console-output');
        const msgDiv = document.createElement('div');
        
        if (event.data.type === 'console') {
            msgDiv.className = 'log';
            msgDiv.innerText = `> ${event.data.msg}`;
        } else if (event.data.type === 'error') {
            msgDiv.className = 'log error';
            msgDiv.innerText = `❌ ${event.data.msg}`;
            // Update error badge
            const errBadge = document.getElementById('error-count');
            errBadge.innerText = parseInt(errBadge.innerText) + 1;
        }
        
        if(msgDiv.innerText) {
            consoleOutput.appendChild(msgDiv);
            consoleOutput.scrollTop = consoleOutput.scrollHeight;
        }
    });

    document.getElementById("clear-console").addEventListener("click", () => {
        document.getElementById("console-output").innerHTML = "";
        document.getElementById('error-count').innerText = "0";
    });
});
