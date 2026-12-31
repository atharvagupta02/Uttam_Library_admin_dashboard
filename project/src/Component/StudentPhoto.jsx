import { useEffect, useState } from "react";
import { api } from "../services/api.js";

// Crops to a square and shrinks, so phone photos stay small in the database.
async function square(file, size) {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  canvas
    .getContext("2d")
    .drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
  return canvas.toDataURL("image/jpeg", 0.8);
}

export function useStudentPhoto(id) {
  const [photo, setPhoto] = useState(null);
  useEffect(() => {
    setPhoto(null);
    if (!id) return;
    let live = true;
    api(`/students/${id}/photo`)
      .then((r) => live && setPhoto(r.photo))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [id]);
  return photo;
}

// value: undefined = unchanged, null = removed, {photo, thumb} = new
export function PhotoField({ studentId, value, onChange }) {
  const saved = useStudentPhoto(studentId);
  const [error, setError] = useState("");
  const shown = value === undefined ? saved : value?.photo;

  const pick = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    try {
      onChange({ photo: await square(file, 400), thumb: await square(file, 72) });
    } catch {
      setError("This image could not be read. Choose a JPG or PNG photo.");
    }
  };

  return (
    <div className="text-[13px] text-[#7d6a50]">
      <span className="font-medium">Student photo (optional)</span>
      <div className="mt-1 flex items-center gap-3">
        {shown ? (
          <img src={shown} alt="Student" className="h-20 w-20 rounded-xl object-cover" />
        ) : (
          <div className="grid h-20 w-20 place-items-center rounded-xl bg-[#fbf0cf] text-xs">No photo</div>
        )}
        <label className="cursor-pointer rounded-lg border border-[#eadfc6] px-4 py-2 font-medium hover:bg-[#fbf0cf]">
          {shown ? "Change photo" : "Add photo"}
          <input type="file" accept="image/*" className="sr-only" onChange={pick} />
        </label>
        {shown && (
          <button type="button" className="font-semibold underline" onClick={() => onChange(null)}>
            Remove
          </button>
        )}
      </div>
      {error && <p className="mt-1 text-red-600">{error}</p>}
    </div>
  );
}

export function ViewPhoto({ id, children }) {
  const photo = useStudentPhoto(id);
  return photo ? <img src={photo} alt="Student" className="h-14 w-14 rounded-full object-cover" /> : children;
}
