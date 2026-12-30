import { checkPackageDraft, personaKind, skillKind } from "@numen/catalog";
import { expect, it } from "vitest";
import { uploadedFiles } from "./package-upload";

const body = new TextEncoder().encode("\uFEFF---\r\nname: 正文\r\n---\r\n 你好 \r\n");

async function multipart(name: string, path: string | File) {
  const form = new FormData();
  form.append("files", new File([body], name));
  form.append("paths", path);
  return new Request("https://numen.example/api/publishing/packages", { method: "POST", body: form }).formData();
}

it.each(["小溪.md", "团子 夏日 (Lily's 100%).md", "原名%22%0a%0D%2F.md"])("表单上传保留原名和字节 %s", async (name) => {
  const files = await uploadedFiles(await multipart(name, name), personaKind);
  expect(files).toEqual([{ path: name, bytes: body }]);
  const draft = checkPackageDraft(personaKind, { input: { name: "river-guide", summary: "测试" }, files });
  expect(draft.meta?.readmePath).toBe(name);
  expect(new TextEncoder().encode(draft.files[0]?.text)).toEqual(body);
});

it("单文件拒绝伪造或非字符串路径，技能保留子目录", async () => {
  for (const path of ["other.md", "./a.md", new File([], "a.md")]) {
    await expect(uploadedFiles(await multipart("a.md", path), personaKind)).rejects.toMatchObject({
      code: "request.invalid",
    });
  }
  expect(await uploadedFiles(await multipart("a.md", "refs/a.md"), skillKind)).toEqual([
    { path: "refs/a.md", bytes: body },
  ]);
});
