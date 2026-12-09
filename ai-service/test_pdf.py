
from document_processing.pdf_reader import extract_text_from_pdf

pdf_path = "data/sample_policy.pdf"

pages = extract_text_from_pdf(pdf_path)

print(f"Total pages extracted: {len(pages)}")

for page in pages:
    print(f"\n--- Page {page['page_number']} ---")
    print(page["text"])
