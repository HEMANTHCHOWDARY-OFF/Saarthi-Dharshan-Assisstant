import { useState } from 'react';
import { CheckCircle2, FlaskConical, RotateCcw, ShieldAlert } from 'lucide-react';
import { Badge, BrandLogo, Button, Card } from '../components/ui';
import { ID_PROOF_TYPES } from '../shared/constants';

interface RowState {
  name: string;
  age: string;
  gender: string;
  idProofType: string;
  idProofNumber: string;
}

const makeEmptyRows = (count = 4): RowState[] =>
  Array.from({ length: count }, () => ({
    name: '',
    age: '',
    gender: '',
    idProofType: '',
    idProofNumber: '',
  }));

export default function App() {
  const [rows, setRows] = useState<RowState[]>(() => makeEmptyRows(4));
  const [submitted, setSubmitted] = useState(false);

  const updateRow = (idx: number, field: keyof RowState, value: string) => {
    setRows((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r))
    );
    setSubmitted(false);
  };

  const resetAll = () => {
    setRows(makeEmptyRows(rows.length));
    setSubmitted(false);
  };

  const setTicketCount = (count: number) => {
    setRows((prev) => {
      if (count <= prev.length) return prev.slice(0, count);
      return [...prev, ...makeEmptyRows(count - prev.length)];
    });
  };

  const filledCount = rows.filter(
    (r) => r.name || r.age || r.gender || r.idProofType || r.idProofNumber
  ).length;

  return (
    <div className="min-h-screen bg-ivory-100 py-8 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Banner */}
        <Card className="p-5 bg-gradient-to-r from-saffron-50 via-white to-ivory-50 border-saffron-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <BrandLogo size={40} />
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-bold text-sandal-900">
                    TTD Special Entry Darshan — Autofill Test Sandbox
                  </h1>
                  <Badge variant="saffron">
                    <FlaskConical className="w-3 h-3" /> Demo Form
                  </Badge>
                </div>
                <p className="text-xs text-sandal-600 mt-1">
                  Safe practice page mirroring the 5 pilgrim fields on TTD booking forms. Open the extension popup (or Smart Autofill tab) and click <strong>Autofill</strong> to verify everything live.
                </p>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={resetAll}>
              <RotateCcw className="w-3.5 h-3.5" />
              Clear Form
            </Button>
          </div>
        </Card>

        {/* Simulated Booking Form */}
        <Card className="p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-ivory-200">
            <div>
              <h2 className="text-base font-bold text-sandal-900">
                Pilgrim Details (Sri PAT / Special Entry Darshan)
              </h2>
              <p className="text-xs text-sandal-500 mt-0.5">
                {filledCount} of {rows.length} row{rows.length === 1 ? '' : 's'} currently have data.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-sandal-600">Tickets:</span>
              {[1, 2, 4, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setTicketCount(n)}
                  className={`w-7 h-7 rounded-lg font-bold border transition ${
                    rows.length === n
                      ? 'bg-maroon-700 text-white border-maroon-700'
                      : 'bg-white text-sandal-600 border-ivory-300 hover:bg-ivory-200'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSubmitted(true);
            }}
            className="space-y-4"
          >
            {rows.map((row, idx) => (
              <div
                key={idx}
                data-pilgrim-row={idx + 1}
                className="pilgrim-row rounded-2xl border border-ivory-300 bg-ivory-50/70 p-4 space-y-3"
              >
                <div className="text-xs font-bold text-maroon-800 uppercase tracking-wider">
                  Pilgrim {idx + 1}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-4">
                    <label
                      htmlFor={`p-${idx}-name`}
                      className="block text-[11px] font-semibold text-sandal-700 mb-1"
                    >
                      Pilgrim Name *
                    </label>
                    <input
                      id={`p-${idx}-name`}
                      name={`pilgrim_${idx}_name`}
                      type="text"
                      placeholder="Full Name as on ID"
                      value={row.name}
                      onChange={(e) => updateRow(idx, 'name', e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-ivory-300 bg-white text-sm text-sandal-900"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor={`p-${idx}-age`}
                      className="block text-[11px] font-semibold text-sandal-700 mb-1"
                    >
                      Age *
                    </label>
                    <input
                      id={`p-${idx}-age`}
                      name={`pilgrim_${idx}_age`}
                      type="number"
                      min={1}
                      max={120}
                      placeholder="Age"
                      value={row.age}
                      onChange={(e) => updateRow(idx, 'age', e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-ivory-300 bg-white text-sm text-sandal-900"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor={`p-${idx}-gender`}
                      className="block text-[11px] font-semibold text-sandal-700 mb-1"
                    >
                      Gender *
                    </label>
                    <select
                      id={`p-${idx}-gender`}
                      name={`pilgrim_${idx}_gender`}
                      value={row.gender}
                      onChange={(e) => updateRow(idx, 'gender', e.target.value)}
                      className="w-full h-9 px-2 rounded-lg border border-ivory-300 bg-white text-sm text-sandal-900"
                    >
                      <option value="">Select</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Transgender">Transgender</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor={`p-${idx}-idtype`}
                      className="block text-[11px] font-semibold text-sandal-700 mb-1"
                    >
                      Photo ID Proof *
                    </label>
                    <select
                      id={`p-${idx}-idtype`}
                      name={`pilgrim_${idx}_id_type`}
                      value={row.idProofType}
                      onChange={(e) =>
                        updateRow(idx, 'idProofType', e.target.value)
                      }
                      className="w-full h-9 px-2 rounded-lg border border-ivory-300 bg-white text-sm text-sandal-900"
                    >
                      <option value="">Select ID</option>
                      {ID_PROOF_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor={`p-${idx}-idnum`}
                      className="block text-[11px] font-semibold text-sandal-700 mb-1"
                    >
                      Photo ID Number *
                    </label>
                    <input
                      id={`p-${idx}-idnum`}
                      name={`pilgrim_${idx}_id_number`}
                      type="text"
                      placeholder="ID Number"
                      value={row.idProofNumber}
                      onChange={(e) =>
                        updateRow(idx, 'idProofNumber', e.target.value)
                      }
                      className="w-full h-9 px-3 rounded-lg border border-ivory-300 bg-white text-sm font-mono text-sandal-900"
                    />
                  </div>
                </div>
              </div>
            ))}

            {/* Simulated CAPTCHA notice — intentionally untouched by extension */}
            <div className="rounded-xl border border-dashed border-ivory-400 bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-sandal-600">
                <ShieldAlert className="w-4 h-4 text-saffron-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-sandal-900">Manual Verification Step (CAPTCHA):</strong>{' '}
                  The extension always skips CAPTCHA and payment inputs so you remain fully in control.
                </div>
              </div>
              <input
                type="text"
                aria-label="Enter captcha code"
                placeholder="CAPTCHA (Manual)"
                className="h-9 px-3 rounded-lg border border-ivory-300 bg-ivory-50 text-xs w-44"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              {submitted ? (
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" />
                  Demo preview submitted! (No real booking performed.)
                </div>
              ) : (
                <span className="text-xs text-sandal-500">
                  Local test page — nothing leaves your browser.
                </span>
              )}
              <Button type="submit">Preview Booking</Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
