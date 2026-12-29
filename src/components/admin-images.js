"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

export default function AdminImages({ label, gallery = false, limit = 100, required = false }) {
  const input = useRef(null);
  const [files, setFiles] = useState([]);
  useEffect(() => {
    const form = input.current.form;
    const clear = () => setFiles([]);
    form.addEventListener("reset", clear);
    return () => form.removeEventListener("reset", clear);
  }, []);
  useEffect(() => () => files.forEach(({ url }) => URL.revokeObjectURL(url)), [files]);

  function select(event) {
    const selected = Array.from(event.target.files);
    const error = selected.length > limit ? "تعداد عکس‌ها بیشتر از ظرفیت گالری است." :
      selected.some(file => !file.size || file.size > 10485760) ? "حجم هر تصویر باید بین یک بایت و ۱۰ مگابایت باشد." : "";
    event.target.setCustomValidity(error);
    if (error) event.target.reportValidity();
    setFiles(error ? [] : selected.map(file => ({ url: URL.createObjectURL(file), name: file.name })));
  }

  return <fieldset className="account-form">
    <legend>{label}</legend>
    <label>{gallery ? "انتخاب یک یا چند عکس" : "انتخاب عکس"}
      <input ref={input} name={gallery ? "gallery_files" : "initial_image"} type="file" multiple={gallery}
        required={required} accept="image/png,image/jpeg,image/webp" onChange={select} />
      <small>PNG، JPEG یا WebP تا ۱۰ مگابایت برای هر عکس{gallery && ` · ظرفیت باقی‌مانده: ${limit.toLocaleString("fa-IR")}`}</small>
    </label>
    {gallery && !required && <small>اولین عکس، تصویر اصلی محصول می‌شود. بعد از ذخیره می‌توانید ترتیب را تغییر دهید.</small>}
    {files.map(({ url, name }, index) => <label key={url}>
      <Image src={url} alt={name} width={110} height={85} unoptimized style={{objectFit:"contain"}} />
      متن جایگزین {gallery && (index+1).toLocaleString("fa-IR")}
      <input name={gallery ? "gallery_alt" : "initial_image_alt"} maxLength={240} />
    </label>)}
  </fieldset>;
}
