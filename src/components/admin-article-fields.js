import MarkdownEditor from "./markdown-editor";
import { InitialImageFields } from "./admin-catalog-fields";

export default function ArticleFields({ article }) {
  return <>
    <label>عنوان<input name="title" defaultValue={article?.title} maxLength={180} required /></label>
    <label>شناسهٔ نشانی<input name="slug" dir="ltr" defaultValue={article?.slug} maxLength={120} required /></label>
    <label>دسته<input name="category" defaultValue={article?.category} maxLength={80} required /></label>
    <label>خلاصه<textarea name="summary" defaultValue={article?.summary} maxLength={320} rows={3} required /></label>
    <MarkdownEditor name="body" initial={article?.body} maxLength={12000} articleTools required />
    {!article && <InitialImageFields />}
    <fieldset className="account-form">
      <legend>سئو</legend>
      <label>عنوان سئو<input name="seo_title" defaultValue={article?.seo_title} maxLength={70} /></label>
      <label>توضیحات سئو<textarea name="seo_description" defaultValue={article?.seo_description} maxLength={180} rows={2} /></label>
    </fieldset>
    <label className="admin-check"><input name="active" type="checkbox" defaultChecked={Boolean(article?.published_at)} /> انتشار مقاله</label>
  </>;
}
