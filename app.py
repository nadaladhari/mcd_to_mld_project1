from flask import Flask, request, jsonify
from flask_cors import CORS
import re

app = Flask(__name__)
CORS(app)

def mcd_to_mld(text):
    lines = text.split("\n")
    result = []
    current_entity = ""
    
    for line in lines:
        stripped = line.strip()
        
        if not stripped:
            if current_entity:
                result.append("")
            continue
        
        if (stripped.isupper() or 
            (stripped == stripped.upper() and ' ' not in stripped and not stripped.startswith('#'))):
            current_entity = stripped
            result.append(f"TABLE {current_entity}")
        
        elif current_entity and not line.startswith(" " * 4):
            attribute = stripped
            
            if attribute.startswith("#"):
                attr_name = attribute[1:]
                ref_match = re.match(r'#(\w+)_(\w+)', attribute)
                if ref_match:
                    ref_table = ref_match.group(1).upper()
                    result.append(f"  - {attr_name} INTEGER FOREIGN KEY REFERENCES {ref_table}(id_{ref_table.lower()})")
                else:
                    result.append(f"  - {attr_name} INTEGER FOREIGN KEY")
            
            elif attribute.startswith("id_") or attribute.endswith("_id"):
                result.append(f"  - {attribute} INTEGER PRIMARY KEY AUTO_INCREMENT")
            
            else:
                if '(' in attribute:
                    result.append(f"  - {attribute}")
                else:
                    if any(keyword in attribute.lower() for keyword in ['nom', 'name', 'prenom', 'email', 'adresse', 'ville']):
                        result.append(f"  - {attribute} VARCHAR(100)")
                    elif 'date' in attribute.lower():
                        result.append(f"  - {attribute} DATE")
                    elif 'montant' in attribute.lower() or 'prix' in attribute.lower() or 'cout' in attribute.lower():
                        result.append(f"  - {attribute} DECIMAL(10,2)")
                    else:
                        result.append(f"  - {attribute} VARCHAR(255)")
    
    return "\n".join(result)

def mld_to_mcd(text):
    lines = text.split("\n")
    result = []
    in_table = False
    current_table = ""
    
    for line in lines:
        stripped = line.strip()
        
        if not stripped:
            if in_table:
                result.append("")
                in_table = False
            continue
        
        if stripped.upper().startswith("TABLE "):
            table_name = stripped[6:].strip()
            result.append(table_name)
            current_table = table_name
            in_table = True
        
        elif in_table and (stripped.startswith("-") or stripped.startswith("*")):
            column_def = re.sub(r'^[-*]\s*', '', stripped)
            
            column_name = re.split(r'\s+', column_def)[0]
            
            if "FOREIGN KEY" in column_def.upper() or column_def.startswith("#"):
                if not column_name.startswith("#"):
                    column_name = f"#{column_name}"
            
            elif "PRIMARY KEY" in column_def.upper():
                pass
            
            result.append(f"  {column_name}")
    
    return "\n".join(result)

@app.route('/convert', methods=['POST'])
def convert():
    try:
        data = request.json
        text = data.get("text", "")
        mode = data.get("mode", "mcd_to_mld")
        
        if not text:
            return jsonify({"result": "No input provided"})
        
        if mode == "mcd_to_mld":
            output = mcd_to_mld(text)
        else:
            output = mld_to_mcd(text)
        
        return jsonify({"result": output})
    
    except Exception as e:
        return jsonify({"error": str(e), "result": "Conversion failed"}), 400

@app.route('/health', methods=['GET'])
def health():
    return jsonify({"status": "ok", "service": "MCD-MLD Converter"})

if __name__ == '__main__':
    app.run(debug=True, port=5000)