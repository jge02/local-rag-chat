import io
from functools import cache
from PIL import Image
from langchain_core.documents import Document


class Problem(Exception):
    pass


@cache
def engine():
    from paddleocr import PaddleOCR
    return PaddleOCR(lang="ch", use_doc_orientation_classify=False,
                     use_doc_unwarping=False, use_textline_orientation=False)


def ocr(image):
    try:
        import numpy as np
        results = engine().predict(np.array(image.convert("RGB"))[:, :, ::-1].copy())
        return "\n".join(line for result in results for line in result["rec_texts"])
    except Exception as exc:
        raise Problem("OCR 失败，请检查 PaddleOCR 安装及首次模型下载") from exc


def pages(path):
    if path.suffix == ".txt":
        raw = path.read_bytes()
        if b"\0" in raw:
            raise Problem("请使用 UTF-8 或 GB18030 文本")
        try:
            yield None, raw.decode("utf-8-sig")
        except UnicodeDecodeError:
            yield None, raw.decode("gb18030")
    elif path.suffix == ".docx":
        from docx import Document as Word
        from docx.table import Table
        for block in Word(path).iter_inner_content():
            if isinstance(block, Table):
                yield None, "\n".join(" | ".join(c.text for c in r.cells) for r in block.rows)
            else:
                yield None, block.text
    elif path.suffix == ".pdf":
        from pypdf import PdfReader
        import pypdfium2 as pdfium
        with pdfium.PdfDocument(str(path)) as pdf:
            for i, page in enumerate(PdfReader(path).pages):
                text = page.extract_text().strip()
                if not text:
                    bitmap = pdf[i].render(scale=2)
                    text = ocr(bitmap.to_pil())
                yield i + 1, text
    else:
        with Image.open(path) as img:
            if img.format != ("PNG" if path.suffix == ".png" else "JPEG"):
                raise Problem("图片格式与扩展名不符")
            yield None, ocr(img)


def parse(path, name, fid):
    parts = list(pages(path))
    if path.suffix == ".docx":
        parts = [(None, "\n".join(t for _, t in parts))]
    docs = [Document(page_content=t.strip(), metadata=dict(source=name, fid=fid, page=p or 0))
            for p, t in parts if t.strip()]
    if not docs:
        raise Problem("未提取到文字，请检查文件内容")
    return docs
