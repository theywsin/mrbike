import { mediaLibrary } from "@/server/admin/media-library";
import AdminMediaChoices from "./admin-media-choices";

export default async function AdminMediaPicker({ target, keys }) {
  const items = keys ?? await mediaLibrary();
  if (!items.length) return null;
  return <AdminMediaChoices target={target} keys={items} />;
}
