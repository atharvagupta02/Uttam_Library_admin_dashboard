import { useRef, useState } from "react";
import { FileUp, CheckCircle2, AlertTriangle } from "lucide-react";
import { api } from "../services/api.js";

const selectCls =
  "w-full rounded-lg border border-[#eadfc6] bg-white px-3 py-2 text-sm outline-none focus:border-[#9a6a08] focus:ring-2 focus:ring-[#e8c35a]/50";

const Stat = ({ label, value, tone = "" }) => (
  <div className="rounded-xl border border-[#eadfc6] bg-white p-3">
    <p className="text-xs text-[#7d6a50]">{label}</p>
    <p className={`mt-0.5 text-xl font-bold ${tone}`}>{value}</p>
  </div>
);

export default function ImportStudents({ onClose, onDone }) {
  const fileRef = useRef(null);
  const [fileName, setFileName] = useState("");
  const [csv, setCsv] = useState("");
  const [planMap, setPlanMap] = useState({});
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const runPreview = async (text, map) => {
    setBusy(true);
    setError("");
    try {
      setPreview(
        await api("/students/import/preview", {
          method: "POST",
          body: JSON.stringify({ csv: text, planMap: map }),
        }),
      );
    } catch (e) {
      setPreview(null);
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const chooseFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setResult(null);
    setPlanMap({});
    setFileName(file.name);
    const text = await file.text();
    setCsv(text);
    runPreview(text, {});
  };

  const setPlan = (label, value) => {
    const next = { ...planMap, [label]: value };
    setPlanMap(next);
    runPreview(csv, next);
  };

  const confirmImport = async () => {
    setBusy(true);
    setError("");
    try {
      setResult(
        await api("/students/import", {
          method: "POST",
          body: JSON.stringify({ csv, planMap }),
        }),
      );
      onDone?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const ready =
    preview && preview.willImport > 0 && preview.waitingForPlanMapping === 0;

  if (result)
    return (
      <div>
        <div className="flex items-start gap-3 rounded-xl bg-[#e6efc9] p-4 text-[#3f5a10]">
          <CheckCircle2 className="mt-0.5 shrink-0" size={20} />
          <div>
            <p className="font-bold">{result.message}</p>
            <p className="mt-1 text-sm">
              {result.activeStudents} active, {result.inactiveStudents} inactive
              · {result.withMembership} with a membership
              {result.skippedCount
                ? ` · ${result.skippedCount} skipped (already registered or invalid)`
                : ""}
            </p>
          </div>
        </div>
        <div className="mt-5 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-xl bg-[#9a6a08] px-5 py-2.5 font-semibold text-white hover:bg-[#845a06]"
          >
            Done
          </button>
        </div>
      </div>
    );

  return (
    <div className="text-sm">
      <p className="text-[#7d6a50]">
        Upload your student roster (.csv). Nothing is saved until you review
        the summary and confirm. Students whose mobile number is already
        registered are skipped, never overwritten.
      </p>

      <input
        ref={fileRef}
        type="file"
        accept=".csv,text/csv"
        onChange={chooseFile}
        className="hidden"
      />
      <button
        onClick={() => fileRef.current?.click()}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#d9b440] bg-[#faf5e8] px-4 py-5 font-semibold text-[#704713] hover:bg-[#f7efd8]"
      >
        <FileUp size={18} />
        {fileName || "Choose CSV file"}
      </button>

      {busy && !preview && (
        <p className="mt-4 text-[#7d6a50]">Reading file…</p>
      )}
      {error && (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-red-700">{error}</p>
      )}

      {preview && (
        <>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Rows in file" value={preview.totalRows} />
            <Stat
              label="Will be imported"
              value={preview.willImport}
              tone="text-[#4a6a14]"
            />
            <Stat
              label="Active / Inactive"
              value={`${preview.activeStudents} / ${preview.inactiveStudents}`}
            />
            <Stat
              label="Skipped"
              value={preview.skippedCount}
              tone={preview.skippedCount ? "text-[#b3541a]" : ""}
            />
          </div>

          {preview.plans.length > 0 && (
            <div className="mt-4 rounded-xl border border-[#eadfc6] bg-[#faf5e8] p-4">
              <p className="font-semibold">Match plans from the file</p>
              <p className="mt-0.5 text-xs text-[#7d6a50]">
                The file uses plan names that differ from the library plans.
                Choose what each one should become.
              </p>
              <div className="mt-3 space-y-2">
                {preview.plans.map((p) => (
                  <div
                    key={p.label}
                    className="grid items-center gap-2 sm:grid-cols-[1fr_190px]"
                  >
                    <span>
                      <b>{p.label.trim()}</b>{" "}
                      <span className="text-[#7d6a50]">
                        ({p.rows} student{p.rows > 1 ? "s" : ""})
                      </span>
                    </span>
                    <select
                      className={selectCls}
                      value={planMap[p.label] ?? "__unset"}
                      onChange={(e) => setPlan(p.label, e.target.value)}
                    >
                      <option value="__unset">Choose…</option>
                      {preview.systemPlans.map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                      <option value="__none">No membership</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {preview.warnings.length > 0 && (
            <div className="mt-4 rounded-xl bg-[#fde6c8] p-3 text-[#8a4210]">
              <p className="flex items-center gap-2 font-semibold">
                <AlertTriangle size={16} /> Notes ({preview.warnings.length})
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs">
                {preview.warnings.slice(0, 6).map((w) => (
                  <li key={w.line}>
                    Row {w.line} ({w.name}): {w.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {preview.guardianDetailsNotImported > 0 && (
            <p className="mt-3 text-xs text-[#7d6a50]">
              {preview.guardianDetailsNotImported} row(s) have guardian details.
              The library database has no guardian fields yet, so those are not
              imported.
            </p>
          )}

          {preview.skippedCount > 0 && (
            <details className="mt-3 rounded-xl border border-[#eadfc6] bg-white p-3">
              <summary className="cursor-pointer font-semibold">
                Skipped rows ({preview.skippedCount})
              </summary>
              <div className="mt-2 max-h-44 overflow-auto text-xs">
                <table className="w-full text-left">
                  <thead className="bg-[#f7efd8] text-[#7d6a50]">
                    <tr>
                      <th className="p-2">Row</th>
                      <th className="p-2">Name</th>
                      <th className="p-2">Phone</th>
                      <th className="p-2">Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.skipped.map((s) => (
                      <tr key={s.line} className="border-b border-[#eadfc6]">
                        <td className="p-2">{s.line}</td>
                        <td className="p-2">{s.name || "—"}</td>
                        <td className="p-2">{s.phone || "—"}</td>
                        <td className="p-2">{s.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
        </>
      )}

      <div className="mt-5 flex justify-end gap-2">
        <button
          onClick={onClose}
          className="rounded-xl border border-[#eadfc6] bg-white px-4 py-2.5 font-semibold"
        >
          Cancel
        </button>
        <button
          disabled={!ready || busy}
          onClick={confirmImport}
          className="rounded-xl bg-[#9a6a08] px-5 py-2.5 font-semibold text-white hover:bg-[#845a06] disabled:opacity-50"
        >
          {busy && preview
            ? "Please wait…"
            : preview?.waitingForPlanMapping
              ? "Match the plans first"
              : `Import ${preview?.willImport ?? 0} students`}
        </button>
      </div>
    </div>
  );
}
