import json
import re
import os

def create_semantic_chunks(source_file_path: str, output_file_path: str):
    """
    Reads a markdown file, splits it into semantic chunks based on H2 headers,
    and saves it as a structured JSON file for a RAG system.
    """
    try:
        with open(source_file_path, 'r', encoding='utf-8') as f:
            content = f.read()
    except FileNotFoundError:
        print(f"Error: Source file not found at {source_file_path}")
        return

    # Split by H2 headers (##). The regex keeps the header with the following content.
    # It looks for "## " at the beginning of a line.
    chunks_raw = re.split(r'(?m)^## ', content)

    documents = []
    doc_id_counter = 1
    
    # The first element after split might be empty or content before the first H2
    if chunks_raw[0].strip():
        documents.append({
            "id": f"doc_{doc_id_counter}",
            "content": chunks_raw[0].strip(),
            "metadata": {
                "source": os.path.basename(source_file_path),
                "section": "Wprowadzenie" 
            }
        })
        doc_id_counter += 1

    # Process the rest of the chunks, which start with a header
    for chunk in chunks_raw[1:]:
        if not chunk.strip():
            continue
        
        # The first line is the header
        header_end_index = chunk.find('\n')
        header = chunk[:header_end_index].strip()
        body = chunk[header_end_index:].strip()

        documents.append({
            "id": f"doc_{doc_id_counter}",
            "content": f"## {header}\n\n{body}", # Re-add the "## " for context
            "metadata": {
                "source": os.path.basename(source_file_path),
                "section": header
            }
        })
        doc_id_counter += 1

    # Save to JSON file
    try:
        with open(output_file_path, 'w', encoding='utf-8') as f:
            json.dump(documents, f, indent=2, ensure_ascii=False)
        print(f"Successfully created {len(documents)} documents in {output_file_path}")
    except IOError as e:
        print(f"Error writing to file {output_file_path}: {e}")


if __name__ == '__main__':
    # Assuming the script is in the same directory as the source file
    current_dir = os.path.dirname(os.path.abspath(__file__))
    source_file = os.path.join(current_dir, 'rag_knowledge_base.md')
    output_file = os.path.join(current_dir, 'rag_data.json')
    
    create_semantic_chunks(source_file, output_file)
