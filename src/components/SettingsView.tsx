import { useState } from 'react';
import { ExternalLink, Check, Plus, RefreshCw } from 'lucide-react';
import {
  ColumnMapping,
  MappingFieldKey,
  SpreadsheetMetadata,
  VendorProfile,
} from '../types';
import {
  extractSpreadsheetInfo,
  MAPPING_FIELDS,
} from '../lib/sheetMapper';
import { columnIndexToLetter } from '../lib/sheetsApi';

interface SettingsViewProps {
  metadata: SpreadsheetMetadata | null;
  spreadsheetId: string;
  enabledSheets: string[];
  tabRowCounts: Record<string, number>;
  sheetName: string;
  headerRowIndex: number;
  rawRows: string[][];
  mapping: ColumnMapping;
  logSheetExists: boolean;
  logSheetName: string;
  companyName: string;
  warehouseLocation: string;
  defaultStaffSentul: string;
  detectedVendors: string[];
  vendorProfiles: Record<string, VendorProfile>;
  onChangeSpreadsheet: (newId: string, gid?: number) => void;
  onToggleEnabledSheet: (tabName: string) => void;
  onSelectSheetTab: (tabName: string) => void;
  onChangeHeaderRow: (rowIndex: number) => void;
  onChangeMapping: (next: ColumnMapping) => void;
  onAutoDetectMapping: () => void;
  onSetupTrackingColumns: () => void;
  onCreateLogSheet: () => void;
  onSaveGeneralSettings: (companyName: string, warehouseLocation: string, staffSentul: string) => void;
  onSaveVendorProfile: (profile: VendorProfile) => void;
}

export function SettingsView({
  metadata,
  spreadsheetId,
  enabledSheets,
  tabRowCounts,
  sheetName,
  headerRowIndex,
  rawRows,
  mapping,
  logSheetExists,
  logSheetName,
  companyName,
  warehouseLocation,
  defaultStaffSentul,
  detectedVendors,
  vendorProfiles,
  onChangeSpreadsheet,
  onToggleEnabledSheet,
  onSelectSheetTab,
  onChangeHeaderRow,
  onChangeMapping,
  onAutoDetectMapping,
  onSetupTrackingColumns,
  onCreateLogSheet,
  onSaveGeneralSettings,
  onSaveVendorProfile,
}: SettingsViewProps) {
  const [sheetInput, setSheetInput] = useState(
    `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`
  );
  const [compInput, setCompInput] = useState(companyName);
  const [locInput, setLocInput] = useState(warehouseLocation);
  const [staffInput, setStaffInput] = useState(defaultStaffSentul);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const headerRow = rawRows[headerRowIndex] ?? [];
  const sampleRows = rawRows.slice(headerRowIndex + 1, headerRowIndex + 4);

  const missingTrackingFields = (
    ['tanggal', 'qtyReturned', 'status', 'suratJalanNo', 'returnedDate'] as MappingFieldKey[]
  ).filter((k) => mapping[k] === undefined);

  const handleLoadSpreadsheet = (e: React.FormEvent) => {
    e.preventDefault();
    const { spreadsheetId: parsedId, gid } = extractSpreadsheetInfo(sheetInput);
    if (!parsedId) return;
    onChangeSpreadsheet(parsedId, gid);
  };

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveGeneralSettings(compInput.trim(), locInput.trim(), staffInput.trim());
    setSavedBanner('Pengaturan surat jalan tersimpan.');
    setTimeout(() => setSavedBanner(null), 2500);
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {savedBanner && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg px-4 py-2.5 text-xs font-medium flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>{savedBanner}</span>
        </div>
      )}

      {/* Spreadsheet Connection */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Sumber Google Spreadsheet
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {metadata?.title
                ? `Terhubung ke "${metadata.title}"`
                : 'Tempel tautan atau ID Google Spreadsheet retur blister Anda.'}
            </p>
          </div>
          <a
            href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
          >
            <span>Buka di Google Sheets</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <form onSubmit={handleLoadSpreadsheet} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={sheetInput}
            onChange={(e) => setSheetInput(e.target.value)}
            placeholder="https://docs.google.com/spreadsheets/d/..."
            className="flex-1 px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            Hubungkan Ulang
          </button>
        </form>

        {metadata && (
          <div className="space-y-4 pt-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700">
                  Tab Data yang Dibaca Bersama (Multi-Vendor)
                </span>
                <span className="text-[11px] text-slate-500">
                  Tab pivot otomatis diabaikan
                </span>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {metadata.sheets
                  .filter(
                    (tab) =>
                      tab.title !== logSheetName &&
                      !tab.title.toLowerCase().includes('pivot')
                  )
                  .map((tab) => {
                    const checked = enabledSheets.includes(tab.title);
                    const count = tabRowCounts[tab.title];
                    return (
                      <label
                        key={tab.sheetId}
                        className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                          checked
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => onToggleEnabledSheet(tab.title)}
                            className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span className="truncate font-medium">{tab.title}</span>
                        </span>
                        {checked && count !== undefined && (
                          <span className="font-mono text-[11px] text-slate-300 shrink-0 tabular-nums">
                            {count} baris
                          </span>
                        )}
                      </label>
                    );
                  })}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700">
                  Atur Pemetaan Kolom untuk Tab
                </span>
                <select
                  value={sheetName}
                  onChange={(e) => onSelectSheetTab(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  {enabledSheets.map((title) => (
                    <option key={title} value={title}>
                      {title}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700">
                  Baris Judul Kolom (Header)
                </span>
                <select
                  value={headerRowIndex}
                  onChange={(e) => onChangeHeaderRow(parseInt(e.target.value, 10))}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  {Array.from({ length: Math.min(rawRows.length, 10) }).map((_, i) => (
                    <option key={i} value={i}>
                      Baris {i + 1}: {(rawRows[i] ?? []).filter(Boolean).slice(0, 4).join(', ')}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        )}

        {/* Helpers for Tracking Columns & Log Tab */}
        <div className="pt-4 border-t border-slate-100 grid sm:grid-cols-2 gap-3">
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex flex-col justify-between gap-3">
            <div>
              <h3 className="text-xs font-semibold text-slate-900">
                Kolom Tanggal &amp; Pelacakan Retur
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {missingTrackingFields.length === 0
                  ? 'Semua kolom (Tanggal, Qty Sudah Retur, Status, No. SJ, Tgl Retur) sudah terhubung.'
                  : `Tambahkan ${missingTrackingFields.length} kolom (${missingTrackingFields
                      .map((k) =>
                        k === 'tanggal'
                          ? 'Tanggal'
                          : k === 'qtyReturned'
                          ? 'Qty Sudah Retur'
                          : k === 'status'
                          ? 'Status Retur'
                          : k === 'suratJalanNo'
                          ? 'No. Surat Jalan'
                          : 'Tanggal Retur'
                      )
                      .join(', ')}) langsung ke tab "${sheetName}".`}
              </p>
            </div>
            {missingTrackingFields.length > 0 && (
              <button
                type="button"
                onClick={onSetupTrackingColumns}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white border border-slate-300 text-xs font-medium text-slate-800 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambahkan Kolom ke Sheet</span>
              </button>
            )}
          </div>

          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex flex-col justify-between gap-3">
            <div>
              <h3 className="text-xs font-semibold text-slate-900">
                Tab Riwayat ({logSheetName})
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {logSheetExists
                  ? `Tab "${logSheetName}" sudah tersedia. Setiap surat jalan baru akan tercatat otomatis di tab ini.`
                  : `Buat tab "${logSheetName}" di spreadsheet agar semua riwayat surat jalan bisa dibuka ulang dari perangkat mana saja.`}
              </p>
            </div>
            {!logSheetExists && (
              <button
                type="button"
                onClick={onCreateLogSheet}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white border border-slate-300 text-xs font-medium text-slate-800 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Buat Tab {logSheetName}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Column Mapping */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Pemetaan Kolom</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pastikan setiap data terhubung ke kolom yang tepat pada tab{' '}
              <strong className="text-slate-700">{sheetName}</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={onAutoDetectMapping}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Deteksi Otomatis</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="py-2.5 px-4 text-left w-52">Field Aplikasi</th>
                <th className="py-2.5 px-4 text-left w-64">Kolom Spreadsheet</th>
                <th className="py-2.5 px-4 text-left">Contoh Isi Baris</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {MAPPING_FIELDS.map((field) => {
                const currentIdx = mapping[field.key];
                const samples =
                  currentIdx !== undefined
                    ? sampleRows
                        .map((r) => String(r[currentIdx] ?? '').trim())
                        .filter(Boolean)
                        .slice(0, 3)
                    : [];

                return (
                  <tr key={field.key}>
                    <td className="py-2.5 px-4 font-medium text-slate-800">
                      {field.label}
                      {field.required && <span className="text-red-600 ml-0.5">*</span>}
                    </td>
                    <td className="py-2.5 px-4">
                      <select
                        value={currentIdx === undefined ? '' : String(currentIdx)}
                        onChange={(e) => {
                          const val = e.target.value;
                          const next: ColumnMapping = { ...mapping };
                          if (val === '') {
                            delete next[field.key];
                          } else {
                            next[field.key] = parseInt(val, 10);
                          }
                          onChangeMapping(next);
                        }}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                      >
                        <option value="">— Tidak digunakan —</option>
                        {headerRow.map((h, colIdx) => (
                          <option key={colIdx} value={colIdx}>
                            Kolom {columnIndexToLetter(colIdx)} — {h || `(Tanpa Judul)`}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-4 text-slate-500 font-mono truncate max-w-xs">
                      {samples.length > 0 ? samples.join(' · ') : '-'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* General Print Metadata */}
      <form
        onSubmit={handleSaveGeneral}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <h2 className="text-base font-semibold text-slate-900">
          Header Surat Jalan & Gudang
        </h2>
        <div className="grid sm:grid-cols-3 gap-4">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-700">Nama Perusahaan / Divisi</span>
            <input
              type="text"
              value={compInput}
              onChange={(e) => setCompInput(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-700">Lokasi Gudang Retur</span>
            <input
              type="text"
              value={locInput}
              onChange={(e) => setLocInput(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-700">Default Staff Retur</span>
            <input
              type="text"
              value={staffInput}
              onChange={(e) => setStaffInput(e.target.value)}
              placeholder="Nama staff gudang Sentul"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            />
          </label>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800"
          >
            Simpan Pengaturan
          </button>
        </div>
      </form>

      {/* Vendor Address Profiles for Print */}
      {detectedVendors.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Profil Alamat Vendor (Untuk Cetak Surat Jalan)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Opsional: isi alamat dan PIC vendor agar otomatis tampil di bagian penerima
              pada surat jalan.
            </p>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            {detectedVendors.map((vName) => (
              <VendorProfileCard
                key={vName}
                profile={
                  vendorProfiles[vName] ?? {
                    name: vName,
                    address: '',
                    picName: '',
                    phone: '',
                  }
                }
                onSave={(profile) => {
                  onSaveVendorProfile(profile);
                  setSavedBanner(`Profil vendor "${profile.name}" tersimpan.`);
                  setTimeout(() => setSavedBanner(null), 2500);
                }}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function VendorProfileCard({
  profile,
  onSave,
}: {
  profile: VendorProfile;
  onSave: (p: VendorProfile) => void;
}) {
  const [address, setAddress] = useState(profile.address);
  const [picName, setPicName] = useState(profile.picName);
  const [phone, setPhone] = useState(profile.phone);

  return (
    <div className="p-4 border border-slate-200 rounded-lg space-y-3 bg-slate-50/50">
      <h3 className="text-sm font-semibold text-slate-900">{profile.name}</h3>
      <input
        type="text"
        value={address}
        onChange={(e) => setAddress(e.target.value)}
        placeholder="Alamat vendor"
        className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
      />
      <div className="grid grid-cols-2 gap-2">
        <input
          type="text"
          value={picName}
          onChange={(e) => setPicName(e.target.value)}
          placeholder="Nama PIC"
          className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
        />
        <input
          type="text"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="No. Telepon"
          className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
        />
      </div>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => onSave({ name: profile.name, address, picName, phone })}
          className="text-xs font-medium text-blue-700 hover:text-blue-800"
        >
          Simpan Profil
        </button>
      </div>
    </div>
  );
}
