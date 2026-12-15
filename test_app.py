from unittest.mock import Mock, patch
from tempfile import TemporaryDirectory
from pathlib import Path
from io import BytesIO
import unittest
from fastapi.testclient import TestClient
from docx import Document
from PIL import Image
from backend import main as m


class Workflow(unittest.TestCase):
    def test_import_chat_delete(self):
        store = Mock()
        store.query.return_value = dict(documents=[["项目预算三万元"]], metadatas=[[dict(source="预算.txt",page=0)]])
        model = Mock()
        model.stream.return_value = [Mock(content="三万元 [1]")]
        model.invoke.return_value.content = "项目预算多少"
        with TemporaryDirectory() as tmp, patch.object(m,"root",Path(tmp)), \
             patch.object(m,"collection",return_value=store), patch.object(m,"embed",return_value=[[1.0]]), \
             patch.object(m,"chat",{"model":"test"}), patch.object(m,"emb",{"model":"test"}), \
             patch.object(m,"ChatOpenAI",return_value=model), TestClient(m.app,headers={"x-local-chat":"1"}) as c:
            def upload(name, data):
                r = c.post("/api/files", files={"file":(name,data)})
                m.pool.submit(lambda:None).result()
                return r
            fid = upload("预算.txt","项目预算三万元".encode()).json()["id"]
            self.assertEqual(upload("重复.txt","项目预算三万元".encode()).status_code,409)
            buf = BytesIO()
            word = Document()
            word.add_table(rows=1,cols=1).cell(0,0).text = "表格"
            word.save(buf)
            upload("表.docx",buf.getvalue())
            self.assertEqual(store.upsert.call_args.kwargs["documents"],["表格"])
            cid = c.post("/api/chats").json()["id"]
            url = "/api/chats/"+cid
            def ask():
                return c.post(url,json={"question":"多少钱","ids":[fid]}).text
            self.assertIn("三万元",ask())
            self.assertIn("done",ask())
            model.invoke.assert_called_once()
            self.assertEqual(store.query.call_args.kwargs["where"],{"fid":{"$in":[fid]}})
            self.assertEqual(len(c.get(url).json()),2)
            c.delete("/api/files/"+fid)
            self.assertIn("error",ask())
            store.delete.assert_called()
            with patch.object(m,"emb",{"api_key":""}):
                bad = upload("失败.txt",b"ok").json()["id"]
                self.assertEqual(m.file_row(bad)["state"],"失败")
            c.post("/api/files/"+bad)
            m.pool.submit(lambda:None).result()
            self.assertEqual(m.file_row(bad)["state"],"完成")
            img = Image.new("RGB",(100,100),"white")
            with patch("backend.parse.ocr",return_value="扫描文字"):
                for fmt in ("PNG","PDF"):
                    buf = BytesIO()
                    img.save(buf,fmt)
                    item = upload("图片."+fmt.lower(),buf.getvalue()).json()["id"]
                    self.assertEqual(m.file_row(item)["state"],"完成")
                    self.assertEqual(store.upsert.call_args.kwargs["documents"],["扫描文字"])
            m.stage(bad,"解析")
            with TestClient(m.app):
                self.assertEqual(m.file_row(bad)["state"],"失败")
                self.assertEqual(len(m.history(cid)),2)


if __name__ == "__main__":
    unittest.main()
