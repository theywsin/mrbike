"use client";

import { useRef, useState } from "react";
import MarkdownContent from "./markdown-content";

export default function MarkdownEditor({ name, initial = "", maxLength = 2500, required = false, articleTools = false }) {
  const [source, setSource] = useState(initial);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const editor = useRef(null);

  function update(value) {
    if (value.length > maxLength) throw new Error(`حداکثر طول متن ${maxLength} نویسه است.`);
    editor.current.value = value;
    setSource(value);
  }

  async function loadMarkdown(event) {
    const field = event.currentTarget;
    const file = field.files[0];
    if (!file) return;
    try {
      if (!/\.(md|markdown)$/i.test(file.name) || file.size > maxLength * 4 + 3) throw new Error("فایل Markdown معتبر انتخاب کنید.");
      if (editor.current.value.trim() && !window.confirm("متن فعلی با محتوای فایل جایگزین شود؟")) return;
      update((await file.text()).replace(/^\uFEFF/, ""));
      setStatus("متن فایل وارد شد.");
    } catch (error) { setStatus(error.message); }
    finally { field.value = ""; }
  }

  async function insertImage(event) {
    const field = event.currentTarget;
    const file = field.files[0];
    if (!file) return;
    setBusy(true);
    editor.current.setCustomValidity("تا پایان بارگذاری تصویر صبر کنید.");
    setStatus("در حال بارگذاری تصویر…");
    try {
      const response = await fetch("/api/admin/media?library=1&action=upload", { method: "POST", body: file });
      const image = await response.json();
      if (!response.ok) throw new Error(image.code === "IMAGE_TOO_LARGE" ? "حداکثر حجم تصویر ۱۰ مگابایت است." : "بارگذاری تصویر انجام نشد. PNG، JPEG یا WebP انتخاب کنید.");
      const textarea = editor.current;
      const { selectionStart, selectionEnd, value } = textarea;
      const alt = file.name.replace(/\.[^.]+$/, "").replace(/[\r\n\[\]\\]/g, " ").slice(0, 100);
      const markup = `\n\n![${alt}](/api/media/${image.key})\n\n`;
      update(value.slice(0, selectionStart) + markup + value.slice(selectionEnd));
      textarea.focus();
      textarea.setSelectionRange(selectionStart + markup.length, selectionStart + markup.length);
      setStatus("تصویر به متن اضافه شد.");
    } catch (error) { setStatus(error.message); }
    finally { editor.current?.setCustomValidity(""); setBusy(false); field.value = ""; }
  }
  return <div className="markdown-editor">
    {articleTools && <div className="account-actions">
      <label>بارگذاری فایل Markdown<input type="file" accept=".md,.markdown,text/markdown" onChange={loadMarkdown} disabled={busy} /></label>
      <label>افزودن تصویر به متن<input type="file" accept="image/png,image/jpeg,image/webp" onChange={insertImage} disabled={busy} /></label>
    </div>}
    {status && <p role="status">{status}</p>}
    <label>متن (Markdown)
      <textarea ref={editor} name={name} rows={9} maxLength={maxLength} defaultValue={initial} required={required}
        onChange={(event) => setSource(event.target.value)} onBlur={(event) => setSource(event.target.value)} />
    </label>
    <section aria-label="پیش‌نمایش متن">
      <h3>پیش‌نمایش</h3>
      {source.trim() ? <MarkdownContent source={source} /> : <p>با نوشتن متن، پیش‌نمایش اینجا ظاهر می‌شود.</p>}
    </section>
  </div>;
}
