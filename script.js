let conversionHistory = JSON.parse(localStorage.getItem('mcdMldHistory')) || [];

function updateArrow() {
    const mode = document.getElementById("mode").value;
    const arrow = document.getElementById("directionArrow");
    arrow.textContent = mode === "mcd_to_mld" ? "→" : "←";
}

document.getElementById("mode").addEventListener("change", updateArrow);
updateArrow();

function updateLineCount(textareaId) {
    const textarea = document.getElementById(textareaId);
    const lines = textarea.value.split('\n').length;
    const counter = document.getElementById(textareaId === 'input' ? 'inputLines' : 'outputLines');
    
    if (counter) {
        counter.textContent = `${lines} line${lines !== 1 ? 's' : ''}`;
    }
}

function clearText(textareaId) {
    document.getElementById(textareaId).value = "";
    updateLineCount(textareaId);
    if (textareaId === "input") {
        document.getElementById("output").value = "";
        updateLineCount('output');
        updateStatus("Cleared", "info");
    }
}

async function pasteText(textareaId) {
    try {
        const text = await navigator.clipboard.readText();
        document.getElementById(textareaId).value = text;
        updateLineCount(textareaId);
        updateStatus("Pasted from clipboard", "success");
    } catch (err) {
        updateStatus("Failed to paste from clipboard", "error");
    }
}

function copyText() {
    const output = document.getElementById("output");
    if (output.value.trim()) {
        output.select();
        navigator.clipboard.writeText(output.value).then(() => {
            updateStatus("Copied to clipboard!", "success");
        }).catch(() => {
            updateStatus("Failed to copy", "error");
        });
    }
}

function downloadText() {
    const output = document.getElementById("output");
    if (!output.value.trim()) {
        updateStatus("Nothing to download", "error");
        return;
    }
    
    const blob = new Blob([output.value], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    
    const mode = document.getElementById("mode").value;
    const filename = mode === "mcd_to_mld" ? "converted_mld.txt" : "converted_mcd.txt";
    
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    updateStatus("File downloaded successfully!", "success");
}

function updateStatus(message, type) {
    const status = document.getElementById("status");
    status.textContent = message;
    status.className = "status";
    if (type === "success") {
        status.style.color = "#059669";
        status.style.fontWeight = "600";
    } else if (type === "error") {
        status.style.color = "#dc2626";
        status.style.fontWeight = "600";
    } else {
        status.style.color = "#64748b";
        status.style.fontWeight = "normal";
    }
}

function saveToHistory(input, output, mode) {
    const timestamp = new Date().toLocaleString();
    const entry = {
        input: input.substring(0, 200) + (input.length > 200 ? '...' : ''),
        output: output.substring(0, 200) + (output.length > 200 ? '...' : ''),
        mode: mode,
        timestamp: timestamp
    };
    
    conversionHistory.unshift(entry);
    if (conversionHistory.length > 10) {
        conversionHistory = conversionHistory.slice(0, 10);
    }
    
    localStorage.setItem('mcdMldHistory', JSON.stringify(conversionHistory));
}

function loadExample(type) {
    let example = "";
    
    if (type === "mcd") {
        example = `CLIENT
  id_client
  nom
  prenom
  email
  telephone
  date_naissance

COMMANDE
  id_commande
  date_commande
  montant_total
  statut
  #id_client

PRODUIT
  id_produit
  nom
  description
  prix
  stock

CATEGORIE
  id_categorie
  nom_categorie
  description

APPARTIENT_A
  #id_produit
  #id_categorie`;
        
        document.getElementById("mode").value = "mcd_to_mld";
    } else {
        example = `TABLE CLIENT
  - id_client INTEGER PRIMARY KEY AUTO_INCREMENT
  - nom VARCHAR(100) NOT NULL
  - prenom VARCHAR(100) NOT NULL
  - email VARCHAR(255) UNIQUE
  - telephone VARCHAR(20)
  - date_naissance DATE

TABLE COMMANDE
  - id_commande INTEGER PRIMARY KEY AUTO_INCREMENT
  - date_commande DATE NOT NULL
  - montant_total DECIMAL(10,2)
  - statut VARCHAR(50) DEFAULT 'en cours'
  - #id_client INTEGER NOT NULL

TABLE PRODUIT
  - id_produit INTEGER PRIMARY KEY AUTO_INCREMENT
  - nom VARCHAR(200) NOT NULL
  - description TEXT
  - prix DECIMAL(10,2) NOT NULL
  - stock INTEGER DEFAULT 0

TABLE CATEGORIE
  - id_categorie INTEGER PRIMARY KEY AUTO_INCREMENT
  - nom_categorie VARCHAR(100) NOT NULL
  - description TEXT

TABLE APPARTIENT_A
  - #id_produit INTEGER
  - #id_categorie INTEGER
  - PRIMARY KEY (#id_produit, #id_categorie)`;
        
        document.getElementById("mode").value = "mld_to_mcd";
    }
    
    document.getElementById("input").value = example;
    document.getElementById("output").value = "";
    updateLineCount('input');
    updateLineCount('output');
    updateArrow();
    updateStatus(`Loaded ${type.toUpperCase()} example`, "success");
}

function validateInput(text, mode) {
    const lines = text.split('\n').filter(line => line.trim());
    
    if (lines.length === 0) {
        return "Input is empty";
    }
    
    if (mode === 'mcd_to_mld') {
        const hasEntity = lines.some(line => isEntityName(line.trim()));
        if (!hasEntity) {
            return "No valid entity found. Entities should be in uppercase or camel case";
        }
    } else {
        const hasTable = lines.some(line => line.trim().toUpperCase().startsWith('TABLE'));
        if (!hasTable) {
            return "No valid table found. Tables should start with 'TABLE' keyword";
        }
    }
    
    return null;
}

function convert() {
    const input = document.getElementById("input").value.trim();
    const mode = document.getElementById("mode").value;
    
    if (!input) {
        updateStatus("Please enter some text to convert", "error");
        return;
    }
    
    const error = validateInput(input, mode);
    if (error) {
        updateStatus(`✗ ${error}`, "error");
        return;
    }
    
    updateStatus("Converting...", "info");
    
    setTimeout(() => {
        try {
            let result;
            if (mode === "mcd_to_mld") {
                result = convertMCDtoMLD(input);
            } else {
                result = convertMLDtoMCD(input);
            }
            
            document.getElementById("output").value = result;
            updateLineCount('output');
            
            const lines = result.split('\n').filter(line => line.trim());
            let count = 0;
            
            if (mode === "mcd_to_mld") {
                count = lines.filter(line => line.startsWith("TABLE")).length;
                updateStatus(`✓ Successfully converted ${count} table(s) to MLD`, "success");
            } else {
                count = lines.filter(line => !line.startsWith(" ") && line.trim()).length;
                updateStatus(`✓ Successfully converted ${count} entity/ies to MCD`, "success");
            }
            
            saveToHistory(input, result, mode);
            
        } catch (error) {
            console.error("Conversion error:", error);
            updateStatus("✗ Conversion failed. Please check your input format.", "error");
        }
    }, 50);
}

function convertMCDtoMLD(text) {
    const lines = text.split("\n");
    let result = [];
    let currentEntity = "";
    let inEntity = false;
    let entities = [];
    let attributes = {};
    let foreignKeys = {};
    
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmedLine = line.trim();
        
        if (!trimmedLine) {
            if (inEntity) {
                result.push("");
                inEntity = false;
            }
            continue;
        }
        
        if (isEntityName(trimmedLine)) {
            if (currentEntity && result.length > 0) {
                result.push("");
            }
            currentEntity = trimmedLine;
            entities.push(currentEntity);
            attributes[currentEntity] = [];
            foreignKeys[currentEntity] = [];
            result.push(`TABLE ${currentEntity}`);
            inEntity = true;
        }
        else if (inEntity || line.includes("  ") || line.startsWith("\t")) {
            let attribute = trimmedLine;
            
            if (attribute.includes("(")) {
                attribute = attribute.split("(")[0].trim();
            }
            
            if (currentEntity) {
                attributes[currentEntity].push(attribute);
                
                if (attribute.startsWith("#")) {
                    foreignKeys[currentEntity].push(attribute.substring(1));
                }
            }
            
            if (attribute.startsWith("#")) {
                const attrName = attribute.substring(1);
                const refTable = guessReferencedTable(attrName, entities);
                if (refTable) {
                    result.push(`  - ${attrName} INTEGER FOREIGN KEY REFERENCES ${refTable}(id_${refTable.toLowerCase()})`);
                } else {
                    result.push(`  - ${attrName} INTEGER`);
                }
            }
            else if (attribute.startsWith("id_") || 
                     attribute.endsWith("_id") || 
                     attribute === "id") {
                if (attribute === `id_${currentEntity.toLowerCase()}` || 
                    attribute === `${currentEntity.toLowerCase()}_id`) {
                    result.push(`  - ${attribute} INTEGER PRIMARY KEY AUTO_INCREMENT`);
                } else {
                    const dataType = guessDataType(attribute);
                    result.push(`  - ${attribute} ${dataType}`);
                }
            }
            else {
                const dataType = guessDataType(attribute);
                result.push(`  - ${attribute} ${dataType}`);
            }
        }
    }
    
    for (const entity in foreignKeys) {
        if (foreignKeys[entity].length >= 2) {
            const fkLines = result.filter(line => line.includes(`TABLE ${entity}`));
            if (fkLines.length > 0) {
                const tableIndex = result.indexOf(fkLines[0]);
                const primaryKeyLine = result.findIndex((line, idx) => 
                    idx > tableIndex && line.includes("PRIMARY KEY"));
                
                if (primaryKeyLine === -1) {
                    const lastAttributeIndex = result.findIndex((line, idx) => 
                        idx > tableIndex && !line.startsWith("  -"));
                    
                    const insertIndex = lastAttributeIndex > -1 ? lastAttributeIndex : result.length;
                    
                    const pkColumns = foreignKeys[entity].map(fk => `#${fk}`).join(", ");
                    result.splice(insertIndex, 0, `  - PRIMARY KEY (${pkColumns})`);
                }
            }
        }
    }
    
    return result.join("\n");
}

function convertMLDtoMCD(text) {
    const lines = text.split("\n");
    let result = [];
    let inTable = false;
    let currentTable = "";
    
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmedLine = line.trim();
        
        if (!trimmedLine) {
            if (inTable) {
                result.push("");
                inTable = false;
            }
            continue;
        }
        
        if (trimmedLine.toUpperCase().startsWith("TABLE ")) {
            const tableName = trimmedLine.substring(6).trim();
            const cleanTableName = extractTableName(tableName);
            result.push(cleanTableName);
            currentTable = cleanTableName;
            inTable = true;
        }
        else if (inTable && (trimmedLine.startsWith("-") || trimmedLine.startsWith("*"))) {
            let columnDef = trimmedLine.substring(1).trim();
            
            columnDef = columnDef.split("--")[0].split("/*")[0].trim();
            
            const columnName = extractColumnName(columnDef);
            const cleanedName = columnName.replace(/,$/, "").trim();
            
            const isForeignKey = columnDef.toUpperCase().includes("FOREIGN") || 
                                columnDef.toUpperCase().includes("REFERENCES") ||
                                cleanedName.startsWith("#");
            
            const isPrimaryKey = columnDef.toUpperCase().includes("PRIMARY KEY");
            
            if (isPrimaryKey && isCompositeKey(columnDef)) {
                const compositeKeys = extractCompositeKeys(columnDef);
                compositeKeys.forEach(key => {
                    if (key.startsWith("#")) {
                        result.push(`  ${key}`);
                    } else if (key.startsWith("id_")) {
                        result.push(`  ${key}`);
                    }
                });
            }
            else if (isForeignKey && !cleanedName.startsWith("#")) {
                result.push(`  #${cleanedName}`);
            } 
            else if (isPrimaryKey && (cleanedName.startsWith("id_") || cleanedName === "id")) {
                result.push(`  ${cleanedName}`);
            }
            else {
                result.push(`  ${cleanedName}`);
            }
        }
    }
    
    return result.join("\n");
}

function extractTableName(tableLine) {
    let tableName = tableLine;
    
    if (tableName.toUpperCase().startsWith("TABLE ")) {
        tableName = tableName.substring(6);
    }
    
    tableName = tableName.split("(")[0].trim();
    tableName = tableName.split("--")[0].split("/*")[0].trim();
    
    return tableName;
}

function extractColumnName(columnDef) {
    let columnName = columnDef;
    
    const spaceIndex = columnDef.indexOf(" ");
    const parenIndex = columnDef.indexOf("(");
    
    if (spaceIndex !== -1) {
        columnName = columnDef.substring(0, spaceIndex);
    } else if (parenIndex !== -1) {
        columnName = columnDef.substring(0, parenIndex);
    }
    
    return columnName.trim();
}

function extractCompositeKeys(columnDef) {
    const match = columnDef.match(/PRIMARY KEY\s*\(([^)]+)\)/i);
    if (match) {
        return match[1].split(",").map(key => key.trim().replace(/^#/, ""));
    }
    return [];
}

function isCompositeKey(columnDef) {
    return columnDef.toUpperCase().includes("PRIMARY KEY") && 
           columnDef.includes("(") && 
           columnDef.includes(")") &&
           columnDef.includes(",");
}

function isEntityName(line) {
    if (!line || line.length < 2) return false;
    
    const sqlKeywords = ['TABLE', 'CREATE', 'ALTER', 'DROP', 'INSERT', 'UPDATE', 'DELETE', 
                         'SELECT', 'FROM', 'WHERE', 'PRIMARY', 'FOREIGN', 'KEY', 'REFERENCES', 
                         'INTEGER', 'VARCHAR', 'CHAR', 'DATE', 'DATETIME', 'TIMESTAMP', 
                         'DECIMAL', 'NUMERIC', 'FLOAT', 'DOUBLE', 'TEXT', 'BOOLEAN', 'BOOL',
                         'NOT', 'NULL', 'DEFAULT', 'AUTO_INCREMENT', 'UNIQUE', 'INDEX'];
    
    if (sqlKeywords.includes(line.toUpperCase())) return false;
    
    if (/[(),;=`'"]/.test(line)) return false;
    
    if (line.startsWith("#") || /^id_/.test(line) || line.endsWith("_id")) return false;
    
    if (line.includes("(") || line.includes(")") || line.includes("`")) return false;
    
    const hasSpaces = line.includes(" ");
    
    const isUpperCase = line === line.toUpperCase();
    const isCamelCase = /^[A-Z][a-z]+([A-Z][a-z]+)*$/.test(line);
    const hasUnderscore = line.includes("_");
    
    return !hasSpaces && (isUpperCase || isCamelCase || hasUnderscore);
}

function guessDataType(attributeName) {
    const attrLower = attributeName.toLowerCase();
    
    if (attrLower.includes("date") || 
        attrLower.includes("time") ||
        attrLower.includes("naissance") || 
        attrLower.includes("debut") || 
        attrLower.includes("fin") ||
        attrLower.includes("heure")) {
        return "DATE";
    }
    
    if (attrLower.includes("datetime") || attrLower.includes("timestamp")) {
        return "DATETIME";
    }
    
    if (attrLower.includes("prix") || 
        attrLower.includes("montant") || 
        attrLower.includes("cout") || 
        attrLower.includes("tarif") ||
        attrLower.includes("salaire") ||
        attrLower.includes("solde") ||
        attrLower.includes("total")) {
        return "DECIMAL(10,2)";
    }
    
    if (attrLower.includes("quantite") || 
        attrLower.includes("stock") || 
        attrLower.includes("nombre") || 
        attrLower.includes("age") ||
        attrLower.includes("annee") ||
        attrLower.includes("jour") ||
        attrLower.includes("mois") ||
        attrLower.includes("heure") ||
        attrLower.includes("minute") ||
        attrLower.includes("seconde") ||
        attrLower.match(/^\d+$/)) {
        return "INTEGER";
    }
    
    if (attrLower.includes("description") || 
        attrLower.includes("commentaire") || 
        attrLower.includes("note") ||
        attrLower.includes("contenu") ||
        attrLower.includes("message") ||
        attrLower.includes("texte")) {
        return "TEXT";
    }
    
    if (attrLower.includes("est_") || 
        attrLower.includes("is_") || 
        attrLower.includes("actif") ||
        attrLower.includes("disponible") ||
        attrLower.includes("valide") ||
        attrLower.includes("verifie")) {
        return "BOOLEAN";
    }
    
    if (attrLower.includes("email") || attrLower.includes("mail") || attrLower.includes("courriel")) {
        return "VARCHAR(255)";
    }
    
    if (attrLower.includes("telephone") || 
        attrLower.includes("tel") || 
        attrLower.includes("phone") ||
        attrLower.includes("mobile") ||
        attrLower.includes("portable")) {
        return "VARCHAR(20)";
    }
    
    if (attrLower.includes("nom") || 
        attrLower.includes("prenom") || 
        attrLower.includes("ville") ||
        attrLower.includes("pays") ||
        attrLower.includes("adresse") ||
        attrLower.includes("rue") ||
        attrLower.includes("code_postal")) {
        return "VARCHAR(100)";
    }
    
    if (attrLower.includes("password") || 
        attrLower.includes("motdepasse") || 
        attrLower.includes("mdp") ||
        attrLower.includes("hash")) {
        return "VARCHAR(255)";
    }
    
    if (attrLower.includes("url") || 
        attrLower.includes("lien") || 
        attrLower.includes("site") ||
        attrLower.includes("web")) {
        return "VARCHAR(500)";
    }
    
    if (attrLower.length <= 50) {
        return "VARCHAR(100)";
    }
    
    return "VARCHAR(255)";
}

function guessReferencedTable(foreignKey, entities) {
    const fkLower = foreignKey.toLowerCase();
    
    if (fkLower.startsWith("id_")) {
        const potentialTable = fkLower.substring(3).toUpperCase();
        if (entities.includes(potentialTable)) {
            return potentialTable;
        }
        
        const singularTable = potentialTable.replace(/S$/, '');
        if (entities.includes(singularTable)) {
            return singularTable;
        }
    }
    
    if (fkLower.endsWith("_id")) {
        const potentialTable = fkLower.substring(0, fkLower.length - 3).toUpperCase();
        if (entities.includes(potentialTable)) {
            return potentialTable;
        }
        
        const singularTable = potentialTable.replace(/S$/, '');
        if (entities.includes(singularTable)) {
            return singularTable;
        }
    }
    
    for (const entity of entities) {
        const entityLower = entity.toLowerCase();
        if (fkLower.includes(entityLower) || entityLower.includes(fkLower)) {
            return entity;
        }
    }
    
    return null;
}

document.addEventListener('DOMContentLoaded', function() {
    setTimeout(() => {
        updateStatus("Ready to convert! Paste your MCD or MLD and click Convert.", "info");
        updateLineCount('input');
        updateLineCount('output');
    }, 500);
}); 