import os
import fitz  # PyMuPDF
import docx
from PIL import Image
import pytesseract

def extract_text_from_file(file_path, file_extension):
    ext = file_extension.lower()
    
    if ext in ['.txt', '.md']:
        with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
            return f.read()
            
    elif ext == '.pdf':
        text = ""
        with fitz.open(file_path) as doc:
            for page in doc:
                text += page.get_text()
        return text
        
    elif ext in ['.docx']:
        doc = docx.Document(file_path)
        text = []
        for para in doc.paragraphs:
            text.append(para.text)
        return "\n".join(text)
        
    elif ext in ['.png', '.jpg', '.jpeg', '.bmp', '.tiff', '.webp']:
        try:
            image = Image.open(file_path)
            # Safe execution: if pytesseract fails due to missing executable, catch it
            text = pytesseract.image_to_string(image)
            return text
        except Exception as e:
            return f"[OCR Error: Tesseract OCR is not configured correctly on this machine. Details: {str(e)}]"
            
    else:
        raise ValueError(f"Unsupported file format: {ext}")
