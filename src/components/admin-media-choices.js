"use client";

import { useState } from "react";
import Image from "next/image";
import AdminForm from "./admin-form";

export default function AdminMediaChoices({ target, keys }) {
  const [open, setOpen] = useState(false);
  return <details className="admin-details" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>انتخاب از کتابخانهٔ تصاویر</summary>
    {open && <AdminForm media fixed={{ ...target, action: "select" }} label="انتخاب تصویر">
      <fieldset className="media-library-options"><legend>تصویر</legend>
        {keys.map((key) => <label key={key}>
          <input type="radio" name="key" value={key} required aria-label={"تصویر " + key.slice(0, 8)} />
          <Image src={"/api/media/" + key} alt="" width={100} height={72} />
        </label>)}
      </fieldset>
      {!target.campaign && <label>متن جایگزین<input name="alt" maxLength={240} /></label>}
    </AdminForm>}
  </details>;
}
