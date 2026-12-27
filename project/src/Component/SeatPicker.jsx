import { useEffect, useState } from "react";
import { api } from "../services/api.js";

// Seat map for one plan and period. Locked seats cannot be picked.
export default function SeatPicker({ plan, start, end, studentId, value, onChange }) {
  const [seats, setSeats] = useState([]);
  const [error, setError] = useState("");
  const ready = Boolean(plan && start && end && end >= start);

  useEffect(() => {
    setSeats([]);
    setError("");
    if (!ready) return;
    let live = true;
    const params = new URLSearchParams({
      plan,
      startDate: start,
      endDate: end,
      studentId: studentId || 0,
    });
    api(`/seats/availability?${params}`)
      .then((rows) => live && setSeats(rows))
      .catch((e) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [ready, plan, start, end, studentId]);

  const selected = seats.find((s) => Number(s.id) === Number(value));
  const free = seats.filter((s) => Number(s.available)).length;
  const labs = [...new Set(seats.map((s) => s.lab_name))];

  return (
    <div className="text-[13px] text-[#7d6a50]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">
          Seat: {selected ? selected.seat_number : "none"}
          {seats.length > 0 && ` (${free} of ${seats.length} free)`}
        </span>
        {value ? (
          <button type="button" className="font-semibold underline" onClick={() => onChange(null)}>
            Remove seat
          </button>
        ) : null}
      </div>
      {!ready && <p className="mt-1">Choose the plan and both dates to see free seats.</p>}
      {error && <p className="mt-1 text-red-600">{error}</p>}
      {selected && !Number(selected.available) && (
        <p className="mt-1 text-red-600">
          Seat {selected.seat_number} is locked for these dates. Pick another seat.
        </p>
      )}
      {seats.length > 0 && (
        <div className="mt-1 max-h-48 overflow-y-auto rounded-lg border border-[#eadfc6] bg-white p-2">
          {labs.map((lab) => (
            <div key={lab} className="mb-2 last:mb-0">
              <p className="mb-1 font-semibold">{lab}</p>
              <div className="flex flex-wrap gap-1.5">
                {seats
                  .filter((s) => s.lab_name === lab)
                  .map((s) => {
                    const open = Boolean(Number(s.available));
                    const picked = Number(s.id) === Number(value);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        disabled={!open}
                        aria-pressed={picked}
                        title={open ? "Available" : "Locked"}
                        onClick={() => onChange(Number(s.id))}
                        className={`w-12 rounded-md border py-1 text-xs font-semibold ${
                          picked
                            ? "border-[#9a6a08] bg-[#9a6a08] text-white"
                            : open
                              ? "border-[#b9cf7e] bg-[#e6efc9] text-[#2e1c0a]"
                              : "cursor-not-allowed border-[#eadfc6] bg-[#ece6d8] text-[#a2937a] line-through"
                        }`}
                      >
                        {s.seat_number}
                      </button>
                    );
                  })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
